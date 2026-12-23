// Everything the helper was asked to change, newest first: the owner's words, what was proposed, who said yes, which
// model answered, and what became of it. Read from the records shopActions and shopJobs keep; nothing is written here.
//
//   createShopActivity({ db, now }) -> { list({ before }), waiting() }
//     list -> { activity, more }  (`more`: pass it as `before` for older);  waiting -> how many still wait for a yes
"use strict";
const { shownMake } = require("./shopActions");
const { kindsOf } = require("./shopApprovals");
const PAGE = 30;
/** A job makes its steps as changes of its own: they show inside the job. */
const JOB = "Shop helper job";

function createShopActivity({ db, now = () => new Date() }) {
  async function page(name, before) {
    let query = db.collection(name);
    if (before) query = query.where("createdAt", "<", before);
    const snap = await query.orderBy("createdAt", "desc").limit(PAGE + 1).get();
    return snap.docs.map((d) => ({ id: d.id, record: d.data() }));
  }
  const at = () => now().getTime();
  const shared = (id, r) => ({
    id, asked: r.asked || "", by: r.by || "", approvedBy: r.appliedBy || "", undoneBy: r.undoneBy || "",
    model: r.model || "", outside: r.outside === true, secondOpinion: r.secondOpinion === true,
    createdAt: r.createdAt, approvedAt: r.appliedAt || "", undoneAt: r.undoneAt || "",
    status: r.status === "proposed" && at() > Date.parse(r.expiresAt || "") ? "expired" : r.status,
  });

  async function list({ before = "" } = {}) {
    const from = Number.isNaN(Date.parse(before)) ? "" : new Date(before).toISOString();
    const [changes, jobs] = await Promise.all([page("helperChanges", from), page("helperJobs", from)]);
    const all = [
      ...changes.map(({ id, record: r }) => ({
        type: "change", hidden: r.by === JOB, ...shared(id, r), summary: r.summary,
        changes: r.lines.map(({ guards, ...line }) => line), make: shownMake(r.make), skipped: r.skipped || [], kinds: kindsOf(r), ...(r.finish ? { final: true } : {}),
      })),
      ...jobs.map(({ id, record: r }) => ({
        type: "job", hidden: false, ...shared(id, r), summary: r.title,
        kinds: r.steps.flatMap((s) => kindsOf({ action: s.request?.action, changes: s.shown.changes })),
        steps: r.steps.map((s) => ({ on: s.on, summary: s.summary, status: s.status, note: s.note || "", changes: s.shown.changes, make: s.shown.make })),
      })),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    // Cut at the page before leaving out a job's own steps, so nothing between two pages is missed.
    const shown = all.slice(0, PAGE);
    return {
      activity: shown.filter((i) => !i.hidden).map(({ hidden, ...item }) => item),
      more: all.length > PAGE ? shown[PAGE - 1].createdAt : "",
    };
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
