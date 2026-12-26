// The helper while the owner is away (shop helper plan, step 8). Two small, undoable jobs the morning rules notice
// (shopNotices.js), each at a level the owner picks: only tell me, ask me first (the default), or do it and tell me,
// offered once they have said yes ten times running. Once a day it makes what it may and emails the owner.
//
//   createShopRoutines({ db, actions, notices, writers, now }) -> { list(), set({ levels?, id?, level?, email?, pausedUntil? }), show(items), run(send, links), preview() }
// `writers`: { routine: async () => a change to make, or null }, for a job whose change has to be written first. It is
// asked once for each item it is noticed by, so a week's look is acted on once.
"use strict";
const { shopDate } = require("./shared/preorder");
const { addDays } = require("./shopLookups");
const { Refused } = require("./shopDo/common");

const ROUTINES = {
  "search-look": "Write better words for Google, once a week",
  "search-words": "Fill in missing search words",
  "slow-stock": "Put products that aren't selling on sale",
  "below-cost": "End sales that price a product below cost",
  "broken-links": "Forward broken links to the right page",
  "expired-codes": "Turn off expired discount codes",
};
const ROUTINE_TABS = { "broken-links": "settings/general", "expired-codes": "discounts" };
const LEVELS = ["tell", "ask", "do"];
const EARNED_AFTER = 10;
const MAX_CHANGES_A_DAY = 20;
const MAX_PAUSE_DAYS = 90;
const AGAIN_AFTER_DAYS = 7;
const BY = "Shop helper, on its own";

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const validDay = (raw) => /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) && new Date(raw).toISOString().slice(0, 10) === raw;
const activePause = (raw, today) => {
  const day = String(raw || "").trim();
  return validDay(day) && today <= day ? day : "";
};

function createShopRoutines({ db, actions, notices, writers = {}, now = () => new Date() }) {
  const doc = () => db.collection("helperRoutines").doc("main");
  const read = async () => { const snap = await doc().get(); return snap.exists ? snap.data() : {}; };

  /** Yeses running for each job: an Undo or a Not now starts the count again. */
  async function yeses() {
    const snap = await db.collection("helperChanges").orderBy("createdAt", "desc").limit(200).get();
    const count = {}, ended = new Set();
    for (const d of snap.docs) {
      const { routine, status, appliedBy, lines = [] } = d.data();
      if (!routine || ended.has(routine) || status === "proposed") continue;
      if (status === "undone" || status === "dismissed") ended.add(routine);
      // A yes to words the owner had to change first says nothing about letting the helper do it alone.
      else if (appliedBy !== BY && !lines.some((l) => l.edited)) count[routine] = (count[routine] || 0) + 1;
    }
    return count;
  }

  async function list() {
    const today = shopDate(now());
    const [saved, count] = await Promise.all([read(), yeses()]);
    return {
      email: saved.email === true,
      pausedUntil: activePause(saved.pausedUntil, today),
      lastRun: saved.lastRun || null,
      jobs: Object.entries(ROUTINES).map(([id, title]) => {
        const level = LEVELS.includes(saved.levels?.[id]) ? saved.levels[id] : "ask";
        const lastRun = saved.lastRuns?.[id] || null;
        return {
          id, title, level,
          yeses: count[id] || 0, needed: EARNED_AFTER,
          mayDo: level === "do" || (count[id] || 0) >= EARNED_AFTER,
          ...(lastRun ? { lastRun } : {}),
        };
      }),
    };
  }

  async function set({ levels, id, level, email, pausedUntil } = {}) {
    const today = shopDate(now());
    const state = await list();
    const patch = {};
    if (typeof email === "boolean") patch.email = email;
    const requested = { ...(levels && typeof levels === "object" ? levels : {}) };
    if (id && level) requested[id] = level;
    for (const [key, val] of Object.entries(requested)) {
      const job = state.jobs.find((j) => j.id === key);
      if (!job || !LEVELS.includes(val) || (val === "do" && !job.mayDo)) continue;
      patch.levels = { ...patch.levels, [key]: val };
    }
    if (pausedUntil !== undefined) {
      if (pausedUntil === null || pausedUntil === "") {
        patch.pausedUntil = "";
      } else {
        const raw = String(pausedUntil).trim();
        const maxDay = addDays(today, MAX_PAUSE_DAYS);
        if (!validDay(raw) || raw < today || raw > maxDay) {
          throw new Refused(`Choose a pause date between today and ${MAX_PAUSE_DAYS} days from now.`);
        }
        patch.pausedUntil = raw;
      }
    }
    if (Object.keys(patch).length) await doc().set(patch, { merge: true });
    return list();
  }

  /** The morning list as these choices show it: "only tell me" offers no button that changes anything. */
  async function show(items) {
    const levels = (await read()).levels || {};
    // The weekly look already counts pages with no words for Google: one line for both.
    const looked = items.some((item) => item.routine === "search-look");
    return items.filter((item) => !(looked && item.routine === "search-words")).map((item) => {
      if (!item.routine || levels[item.routine] !== "tell" || !item.prepare) return item;
      const { prepare, prepareLabel, ...told } = item;
      return { ...told, tab: ROUTINE_TABS[item.routine] || "catalog" };
    });
  }

  /** Dry-run showing what today's sweep would do or ask, with strictly zero writes, zero emails, and zero AI calls. */
  async function preview() {
    const at = now();
    const today = shopDate(at);
    const saved = await read();
    const paused = activePause(saved.pausedUntil, today);
    const items = await notices();
    const wouldDo = [];
    const wouldAsk = [];
    let budgetLeft = MAX_CHANGES_A_DAY;

    for (const item of items) {
      const routineId = item.routine || "";
      const level = routineId && LEVELS.includes(saved.levels?.[routineId]) ? saved.levels[routineId] : "ask";
      if (!item.prepare && routineId && writers[routineId]) {
        if (saved.wrote?.[routineId] === item.id) continue;
        if (!paused && level === "do") {
          wouldDo.push({ id: item.id, routine: routineId, title: item.title, why: item.why, summary: ROUTINES[routineId], changes: 0, needsWriter: true });
        } else {
          wouldAsk.push({ id: item.id, routine: routineId, level: paused && level === "do" ? "paused" : level, title: item.title, why: item.why });
        }
        continue;
      }
      if (!item.prepare) {
        if (!item.done) wouldAsk.push({ id: item.id, ...(routineId ? { routine: routineId } : {}), level, title: item.title, why: item.why });
        continue;
      }
      let summary = "";
      let size = 0;
      try {
        const plan = await actions.preview(item.prepare);
        summary = plan.summary;
        size = plan.changes.length || (plan.make ? 1 : 0);
      } catch (error) {
        if (error?.constructor?.name !== "Refused") console.error("shopRoutines preview failed", error);
        continue;
      }
      if (!paused && routineId && level === "do") {
        if (size <= budgetLeft) {
          budgetLeft -= size;
          wouldDo.push({ id: item.id, routine: routineId, title: item.title, why: item.why, summary, changes: size });
        } else {
          wouldAsk.push({ id: item.id, routine: routineId, level, reason: "over-daily-limit", title: item.title, why: item.why, summary, changes: size });
        }
      } else {
        wouldAsk.push({ id: item.id, ...(routineId ? { routine: routineId } : {}), level: paused && level === "do" ? "paused" : level, title: item.title, why: item.why, summary, changes: size });
      }
    }
    return { pausedUntil: paused, wouldDo, wouldAsk, budgetLeft };
  }

  /** Once a day. `send({ subject, html })` mails the owner; `link` opens the Helper tab. */
  async function run(send, { link, shopName = "your shop" } = {}) {
    const at = now();
    const today = shopDate(at);
    const saved = await read();
    if (saved.ranOn === today) return;
    if (activePause(saved.pausedUntil, today)) return;
    // Marked first: a fault part way is not repeated every 15 minutes.
    await doc().set({ ranOn: today }, { merge: true });
    const items = await notices();
    const told = { ...saved.told };
    const lastRuns = { ...saved.lastRuns };
    const done = [], waiting = [], news = [];
    let room = MAX_CHANGES_A_DAY;
    for (const item of items) {
      if (item.routine && saved.levels?.[item.routine] === "do") {
        const writes = !item.prepare && writers[item.routine];
        if (writes && saved.wrote?.[item.routine] === item.id) {
          lastRuns[item.routine] = { at: at.toISOString(), day: today, status: "skipped", summary: item.title };
          continue;
        }
        try {
          if (writes) await doc().set({ wrote: { [item.routine]: item.id } }, { merge: true });
          const request = item.prepare || await writes();
          if (!request) {
            lastRuns[item.routine] = { at: at.toISOString(), day: today, status: "skipped", summary: item.title };
            continue;
          }
          const plan = await actions.preview(request);
          const size = plan.changes.length || (plan.make ? 1 : 0);
          if (size <= room) {
            const change = await actions.propose(request, BY, { routine: item.routine });
            await actions.apply(change.id, BY);
            room -= size;
            done.push(change.summary);
            lastRuns[item.routine] = { at: at.toISOString(), day: today, status: "done", summary: change.summary, count: size };
            continue;
          }
          lastRuns[item.routine] = { at: at.toISOString(), day: today, status: "budget", summary: item.title, count: size };
          if (writes) continue;
        } catch (error) {
          if (error?.constructor?.name !== "Refused") console.error("shopRoutines failed", error);
          lastRuns[item.routine] = { at: at.toISOString(), day: today, status: "skipped", summary: error?.message || item.title };
        }
      } else if (item.routine) {
        lastRuns[item.routine] = { at: at.toISOString(), day: today, status: saved.levels?.[item.routine] === "tell" ? "told" : "asked", summary: item.title };
      }
      // The same thing waiting isn't mailed again for a week.
      if (saved.email === true && !(at.getTime() - Date.parse(told[item.id] || "") < AGAIN_AFTER_DAYS * 86400000)) {
        (item.done ? news : waiting).push(`${item.title}. ${item.why}`);
        told[item.id] = at.toISOString();
      }
    }
    const emailed = Boolean(done.length || waiting.length || news.length);
    const lastRun = { at: at.toISOString(), day: today, done: done.length, waiting: waiting.length, news: news.length, emailed, summaries: done.slice(0, 10) };
    if (!emailed) {
      await doc().set({ lastRun, lastRuns }, { merge: true });
      return;
    }
    const list_ = (title, lines) => (lines.length ? `<h3 style="margin:24px 0 8px;">${title}</h3><ul style="padding-left:18px;">${lines.map((l) => `<li style="margin:6px 0;">${escape(l)}</li>`).join("")}</ul>` : "");
    await send({
      subject: done.length ? `Your shop helper made ${done.length} change${done.length === 1 ? "" : "s"}` : !waiting.length ? `How it’s going in ${shopName}` : `${waiting.length} thing${waiting.length === 1 ? "" : "s"} waiting for you in ${shopName}`,
      html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;"><h2 style="margin-top:0;">From your shop helper</h2>${list_("Done for you", done)}${done.length ? "<p>Activity in the Helper tab has an Undo for each.</p>" : ""}${list_("Waiting for your yes", waiting)}${list_("How it’s going", news)}<p><a href="${escape(link)}">Open the Helper &rarr;</a></p></div>`,
    });
    await doc().set({ told, lastRun, lastRuns }, { merge: true });
  }

  return { list, set, show, run, preview };
}

module.exports = { createShopRoutines, ROUTINES };
