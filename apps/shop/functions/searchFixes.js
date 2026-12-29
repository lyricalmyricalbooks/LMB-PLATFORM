// Did new Google words bring more people? (Marketing › Search, the one Search page, 29 December 2026.)
//
// Words are changed in two places. The Helper's changes are kept in `helperChanges` already; the ones the owner writes
// themselves (Search, a product's own page) are noted here by day. Four weeks after a page's words changed, what it
// brought from Google is set beside the four weeks before. Those two windows never move again, so each answer is kept and
// Google is asked once. Kept in `helperSearch/fixes`, which has no rule in firestore.rules: only the server reads or writes it.
//
//   createSearchFixes({ db, look, now }) -> { note(pages) , results() }
//   look -> createSearchLook(...)
"use strict";
const { shopDate } = require("./shared/preorder");
const { addDays } = require("./shopLookups");
const { EACH_SIDE, GOOGLE_LAG } = require("./searchLook");

const KINDS = /^(product|page|post|home|service|collection):[^/\s]{1,128}$/;
const MOST_KEPT = 200, MOST_AT_ONCE = 60;
/** How far back the page looks, and how many days' figures one visit may ask Google for. */
const BACK_DAYS = 120, MOST_ASKED = 4, MOST_SHOWN = 12;
const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function createSearchFixes({ db, look, now = () => new Date() }) {
  const doc = () => db.collection("helperSearch").doc("fixes");

  /** The owner changed what Google shows for these pages: `[{ key: "product:abc", name }]`. A page counts once a day. */
  async function note(pages) {
    const day = shopDate(now());
    const add = (Array.isArray(pages) ? pages : []).slice(0, MOST_AT_ONCE)
      .map((p) => ({ key: text(p?.key, 140), name: text(p?.name, 200), day })).filter((p) => KINDS.test(p.key) && p.name);
    if (!add.length) return { noted: 0 };
    const mine = new Set(add.map((p) => p.key));
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(doc());
      const kept = (snap.exists && snap.data().pages) || [];
      tx.set(doc(), { pages: [...kept.filter((p) => !(p.day === day && mine.has(p.key))), ...new Map(add.map((p) => [p.key, p])).values()].slice(-MOST_KEPT) }, { merge: true });
    });
    return { noted: mine.size };
  }

  /**
   * The pages changed lately, the newest change of each: `{ key, name, day, ready, before, after }`. `ready` is the day
   * there is something to compare; `before` and `after` are null until then, or while Google can't answer.
   */
  async function results() {
    const snap = await doc().get(), kept = snap.exists ? snap.data() : {};
    const today = shopDate(now()), since = addDays(today, -BACK_DAYS), answers = kept.answers || {};
    const newest = new Map();
    for (const p of [...(kept.pages || []), ...await look.changed(BACK_DAYS)]) {
      if (p.day >= since && (!newest.has(p.key) || newest.get(p.key).day < p.day)) newest.set(p.key, p);
    }
    const pages = [...newest.values()].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, MOST_SHOWN)
      .map((p) => ({ key: p.key, name: p.name, day: p.day, ready: addDays(p.day, EACH_SIDE + GOOGLE_LAG) }));
    const id = (p) => `${p.day}|${p.key}`;
    const due = [...new Set(pages.filter((p) => p.ready <= today && !answers[id(p)]).map((p) => p.day))].slice(0, MOST_ASKED);
    if (due.length) {
      const things = await look.shop();
      const found = Object.fromEntries((await Promise.all(due.map(async (day) => {
        const opened = await look.openedAround(day, things);
        return opened ? pages.filter((p) => p.day === day).map((p) => [id(p), { before: opened.before.get(p.key) || 0, after: opened.after.get(p.key) || 0 }]) : [];
      }))).flat());
      if (Object.keys(found).length) {
        const live = new Set(pages.map(id));
        // Answers for pages no longer shown go, so the record never grows.
const next = Object.fromEntries(Object.entries({ ...answers, ...found }).filter(([key]) => live.has(key)));
        await (snap.exists ? doc().update({ answers: next }) : doc().set({ answers: next }));
        Object.assign(answers, found);
      }
    }
    return { pages: pages.map((p) => ({ ...p, before: answers[id(p)]?.before ?? null, after: answers[id(p)]?.after ?? null })) };
  }

  return { note, results };
}

module.exports = { createSearchFixes };
