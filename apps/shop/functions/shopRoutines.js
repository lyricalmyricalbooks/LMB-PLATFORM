// The helper while the owner is away (shop helper plan, step 8). Two small, undoable jobs the morning rules notice
// (shopNotices.js), each at a level the owner picks: only tell me, ask me first (the default), or do it and tell me,
// offered once they have said yes ten times running. Once a day it makes what it may and emails the owner.
//
//   createShopRoutines({ db, actions, notices, writers, now }) -> { list(), set({ levels?, email? }), show(items), run(send, links) }
// `writers`: { routine: async () => a change to make, or null }, for a job whose change has to be written first. It is
// asked once for each item it is noticed by, so a week's look is acted on once.
"use strict";
const { shopDate } = require("./shared/preorder");

const ROUTINES = { "search-look": "Write better words for Google, once a week", "search-words": "Fill in missing search words", "slow-stock": "Put products that aren't selling on sale" };
const LEVELS = ["tell", "ask", "do"];
const EARNED_AFTER = 10;
const MAX_CHANGES_A_DAY = 20;
const AGAIN_AFTER_DAYS = 7;
const BY = "Shop helper, on its own";

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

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
    const [saved, count] = await Promise.all([read(), yeses()]);
    return {
      email: saved.email === true,
      jobs: Object.entries(ROUTINES).map(([id, title]) => {
        const level = LEVELS.includes(saved.levels?.[id]) ? saved.levels[id] : "ask";
        return { id, title, level, yeses: count[id] || 0, needed: EARNED_AFTER, mayDo: level === "do" || (count[id] || 0) >= EARNED_AFTER };
      }),
    };
  }

  async function set({ levels, email } = {}) {
    const state = await list();
    const patch = {};
    if (typeof email === "boolean") patch.email = email;
    for (const [id, level] of Object.entries(levels || {})) {
      const job = state.jobs.find((j) => j.id === id);
      if (!job || !LEVELS.includes(level) || (level === "do" && !job.mayDo)) continue;
      patch.levels = { ...patch.levels, [id]: level };
    }
    await doc().set(patch, { merge: true });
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
      return { ...told, tab: "catalog" };
    });
  }

  /** Once a day. `send({ subject, html })` mails the owner; `link` opens the Helper tab. */
  async function run(send, { link, shopName = "your shop" } = {}) {
    const at = now();
    const today = shopDate(at);
    const saved = await read();
    if (saved.ranOn === today) return;
    // Marked first: a fault part way is not repeated every 15 minutes.
    await doc().set({ ranOn: today }, { merge: true });
    const items = await notices();
    const told = { ...saved.told };
    const done = [], waiting = [], news = [];
    let room = MAX_CHANGES_A_DAY;
    for (const item of items) {
      if (item.routine && saved.levels?.[item.routine] === "do") {
        const writes = !item.prepare && writers[item.routine];
        if (writes && saved.wrote?.[item.routine] === item.id) continue;
        try {
          if (writes) await doc().set({ wrote: { [item.routine]: item.id } }, { merge: true });
          const request = item.prepare || await writes();
          if (!request) continue;
          const size = (await actions.preview(request)).changes.length;
          if (size <= room) {
            const change = await actions.propose(request, BY, { routine: item.routine });
            await actions.apply(change.id, BY);
            room -= size;
            done.push(change.summary);
            continue;
          }
          if (writes) continue;
        } catch (error) {
          if (error.constructor.name !== "Refused") console.error("shopRoutines failed", error);
        }
      }
      // The same thing waiting isn't mailed again for a week.
      if (saved.email === true && !(at.getTime() - Date.parse(told[item.id] || "") < AGAIN_AFTER_DAYS * 86400000)) {
        (item.done ? news : waiting).push(`${item.title}. ${item.why}`);
        told[item.id] = at.toISOString();
      }
    }
    if (!done.length && !waiting.length && !news.length) return;
    const list_ = (title, lines) => (lines.length ? `<h3 style="margin:24px 0 8px;">${title}</h3><ul style="padding-left:18px;">${lines.map((l) => `<li style="margin:6px 0;">${escape(l)}</li>`).join("")}</ul>` : "");
    await send({
      subject: done.length ? `Your shop helper made ${done.length} change${done.length === 1 ? "" : "s"}` : !waiting.length ? `How it’s going in ${shopName}` : `${waiting.length} thing${waiting.length === 1 ? "" : "s"} waiting for you in ${shopName}`,
      html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;"><h2 style="margin-top:0;">From your shop helper</h2>${list_("Done for you", done)}${done.length ? "<p>Activity in the Helper tab has an Undo for each.</p>" : ""}${list_("Waiting for your yes", waiting)}${list_("How it’s going", news)}<p><a href="${escape(link)}">Open the Helper &rarr;</a></p></div>`,
    });
    await doc().set({ told }, { merge: true });
  }

  return { list, set, show, run };
}

module.exports = { createShopRoutines, ROUTINES };
