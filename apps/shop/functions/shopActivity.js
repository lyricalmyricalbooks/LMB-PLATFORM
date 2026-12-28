// Everything the helper was asked to change, newest first: the owner's words, what was proposed, who said yes, which
// model answered, and what became of it. Read from the records shopActions and shopJobs keep; nothing is written here.
//
//   createShopActivity({ db, now }) -> { list({ before, filter, search }), waiting() }
//     list -> { activity, items, more }  (`more`: pass it as `before` for older);  waiting -> how many still wait for a yes
"use strict";
const { shownMake } = require("./shopActions");
const { kindsOf, metricsOf, metricsOfJob } = require("./shopApprovals");
const shopDo = require("./shopDo");

const PAGE = 30;
const SCAN_BATCH = 60;
const MAX_SCAN_ROUNDS = 10;
const FILTERS = ["all", "waiting", "done", "outside", "routine", "job"];
/** A job makes its steps as changes of its own: they show inside the job. */
const JOB = "Shop helper job";

const scrubContact = (s) => String(s || "")
  .replace(/[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+/g, " ")
  .replace(/\+?\(?\d{1,4}\)?(?:[ .-]\(?\d{2,4}\)?){1,4}[ .-]\d{2,4}(?!\d)/g, " ")
  .replace(/\d{3}[ .-]\d{4}(?!\d)/g, " ");

function matchesFilter(item, filter) {
  if (filter === "all") return true;
  if (filter === "waiting") return item.status === "proposed" || item.status === "needs-you";
  if (filter === "done") return item.status === "done" || item.status === "partly";
  if (filter === "outside") return item.outside === true;
  if (filter === "routine") return item.type === "change" && Boolean(item.routine);
  if (filter === "job") return item.type === "job";
  return true;
}

function matchesSearch(record, item, needle) {
  if (!needle) return true;
  let haystack;
  if (item.type === "job") {
    haystack = [
      record.title,
      record.outside === true ? record.by : "",
      scrubContact(record.asked),
      ...(record.steps || []).flatMap((s) => [
        s.summary,
        ...(s.shown?.changes || []).filter((l) => !l.private).map((l) => l.product),
        s.shown?.make?.data?.title,
        s.shown?.make?.data?.code,
      ]),
    ];
  } else {
    const isPrivate = Boolean(shopDo.actions[record.action]?.inside)
      || Boolean(shopDo.opens[record.action]?.inside)
      || Boolean(record.finish)
      || (record.lines || []).some((l) => l.private === true);
    haystack = [
      record.summary,
      record.action,
      record.routine,
      record.outside === true ? record.by : "",
      ...(isPrivate ? [] : [
        scrubContact(record.asked),
        ...(record.lines || []).filter((l) => !l.private).map((l) => l.product),
        record.make?.data?.title,
        record.make?.data?.code,
        record.make?.data?.name,
      ]),
    ];
  }
  return haystack.filter(Boolean).join("\n").toLowerCase().includes(needle);
}

function createShopActivity({ db, now = () => new Date() }) {
  async function page(name, before, size) {
    let query = db.collection(name);
    if (before) query = query.where("createdAt", "<", before);
    const snap = await query.orderBy("createdAt", "desc").limit(size).get();
    return snap.docs.map((d) => ({ id: d.id, record: d.data() }));
  }
  const at = () => now().getTime();
  const shared = (id, r) => ({
    id, asked: r.asked || "", by: r.by || "", approvedBy: r.appliedBy || "", undoneBy: r.undoneBy || "",
    model: r.model || "", outside: r.outside === true, secondOpinion: r.secondOpinion === true,
    createdAt: r.createdAt, approvedAt: r.appliedAt || "", undoneAt: r.undoneAt || "",
    status: r.status === "proposed" && at() > Date.parse(r.expiresAt || "") ? "expired" : r.status,
  });

  const toChangeItem = ({ id, record: r }) => ({
    record: r,
    item: {
      type: "change", hidden: r.by === JOB, ...shared(id, r), summary: r.summary,
      ...(r.routine ? { routine: r.routine } : {}),
      changes: (r.lines || []).map(({ guards, ...line }) => line),
      make: shownMake(r.make), skipped: r.skipped || [],
      kinds: kindsOf(r), metrics: metricsOf(r),
      ...(r.finish ? { final: true } : {}),
    },
  });

  const toJobItem = ({ id, record: r }) => ({
    record: r,
    item: {
      type: "job", hidden: false, ...shared(id, r), summary: r.title,
      kinds: (r.steps || []).flatMap((s) => kindsOf({ action: s.request?.action, changes: s.shown?.changes })),
      metrics: metricsOfJob(r),
      steps: (r.steps || []).map((s) => ({ on: s.on, summary: s.summary, status: s.status, note: s.note || "", changes: s.shown?.changes || [], make: s.shown?.make || null })),
    },
  });

  async function fetchMerged(cursor, activeFilter, size) {
    const needChanges = activeFilter !== "job";
    const needJobs = activeFilter !== "routine";
    const [changes, jobs] = await Promise.all([
      needChanges ? page("helperChanges", cursor, size) : Promise.resolve([]),
      needJobs ? page("helperJobs", cursor, size) : Promise.resolve([]),
    ]);
    return [
      ...changes.map(toChangeItem),
      ...jobs.map(toJobItem),
    ].sort((a, b) => String(b.item.createdAt || "").localeCompare(String(a.item.createdAt || "")));
  }

  async function list({ before = "", filter = "all", search = "" } = {}) {
    const from = Number.isNaN(Date.parse(before)) ? "" : new Date(before).toISOString();
    const activeFilter = FILTERS.includes(filter) ? filter : "all";
    const needle = String(search || "").trim().toLowerCase().slice(0, 120);

    if (activeFilter === "all" && !needle) {
      const all = await fetchMerged(from, activeFilter, PAGE + 1);
      const shown = all.slice(0, PAGE);
      const activity = shown.filter(({ item }) => !item.hidden).map(({ item: { hidden, ...rest } }) => rest);
      return {
        activity,
        items: activity,
        more: all.length > PAGE ? shown[PAGE - 1].item.createdAt : "",
      };
    }

    const collected = [];
    let cursor = from;
    let more = "";
    for (let round = 0; round < MAX_SCAN_ROUNDS; round += 1) {
      const merged = await fetchMerged(cursor, activeFilter, SCAN_BATCH + 1);
      if (!merged.length) { more = ""; break; }
      const window = merged.slice(0, SCAN_BATCH);
      const hasMoreInDb = merged.length > SCAN_BATCH;
      for (const { record, item } of window) {
        if (item.hidden) continue;
        if (!matchesFilter(item, activeFilter)) continue;
        if (!matchesSearch(record, item, needle)) continue;
        if (collected.length < PAGE) {
          const { hidden, ...rest } = item;
          collected.push(rest);
        } else {
          return { activity: collected, items: collected, more: collected[PAGE - 1].createdAt };
        }
      }
      const nextCursor = window[window.length - 1].item.createdAt;
      if (!hasMoreInDb || !nextCursor || nextCursor === cursor) { more = ""; break; }
      cursor = nextCursor;
      more = cursor;
    }
    return { activity: collected, items: collected, more };
  }

  /** Asked for and not answered yet. A plan older than a week can't be said yes to, so it isn't counted. */
  async function waiting() {
    const open = async (name) => (await db.collection(name).where("status", "==", "proposed").limit(200).get()).docs.map((d) => d.data())
      .filter((r) => r.by !== JOB && at() <= Date.parse(r.expiresAt || "")).length;
    const [changes, jobs] = await Promise.all([open("helperChanges"), open("helperJobs")]);
    return changes + jobs;
  }

  return { list, waiting };
}

module.exports = { createShopActivity };
