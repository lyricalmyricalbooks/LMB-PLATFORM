// Addresses people asked a shop for that lead nowhere (platform search plan, stage 3, 23 December 2026). The front door
// counts each "not found" it answers for a product, page or service address; the Helper lists them with the page each could
// lead to (shared/missedPages.js). Kept in the shop's `helperSearch/missed`, which only the server reads or writes. Of the
// visitor nothing is kept but the name of the website whose link they followed.
//
//   missedCounter({ db, increment }) -> note({ shop, path, referrer, host })     at the database root, never throws
//   missedList({ db, now })          -> [{ path, times, last, from? }]            in the shop's own folder; tidies as it reads
"use strict";
const { createHash } = require("node:crypto");
const { redirectMap, normalizePath } = require("./frontDoorRoutes");

const HOUR = 3600000, DAY = 24 * HOUR;
/** One address counts once an hour, and a shop gets at most this many new counts an hour (each is one small write), so a
 *  robot trying made-up addresses costs next to nothing and can't fill the record. */
const PER_HOUR = 12;
const MAX_SHOPS = 2000;
const KEPT_DAYS = 28, MOST_KEPT = 100;
const LONGEST = 200;
/** What robots look for, never a page someone linked to. */
const ROBOT = /\.(?:php|aspx?|env|git|sql|zip|bak|ya?ml|json|xml|txt|js|css|map|png|jpe?g|gif|ico|svg|webp)$|\/(?:wp-|\.)|[<>"'`{}|\\]/i;

const keyOf = (path) => createHash("sha256").update(path).digest("hex").slice(0, 16);

/** The website that sent them, "own" for the shop itself, "" when the browser didn't say. */
function sentBy(referrer, host) {
  try {
    const from = new URL(String(referrer || ""));
    if (!/^https?:$/.test(from.protocol)) return "";
    return from.hostname === host ? "own" : from.hostname.replace(/^www\./, "").slice(0, 80);
  } catch { return ""; }
}

function missedCounter({ db, increment, now = () => Date.now(), log = console }) {
  const seen = new Map();
  return async function note({ shop, path: raw, referrer = "", host = "" }) {
    const path = normalizePath(raw);
    if (!path || path.length > LONGEST || ROBOT.test(path)) return;
    const hour = Math.floor(now() / HOUR);
    let mine = seen.get(shop);
    if (!mine || mine.hour !== hour) {
      if (seen.size >= MAX_SHOPS) seen.clear();
      mine = { hour, paths: new Set() }; seen.set(shop, mine);
    }
    if (mine.paths.has(path) || mine.paths.size >= PER_HOUR) return;
    mine.paths.add(path);
    const from = sentBy(referrer, host);
    try {
      await db().collection("shops").doc(shop).collection("helperSearch").doc("missed")
        .set({ pages: { [keyOf(path)]: { path, times: increment(1), last: new Date(now()).toISOString(), ...(from ? { from } : {}) } } }, { merge: true });
    } catch (error) { log.error?.(`shop ${shop}: a missing page wasn't counted: ${error?.message || error}`); }
  };
}

/** The addresses that still lead nowhere, most asked for first. Old ones and any past the limit are dropped for good when `tidy` is true. */
async function missedList({ db, now = () => new Date(), tidy = true }) {
  const ref = db.collection("helperSearch").doc("missed");
  const snap = await ref.get();
  const all = Object.entries(snap.exists ? snap.data().pages || {} : {});
  if (!all.length) return [];
  const since = new Date(now().getTime() - KEPT_DAYS * DAY).toISOString();
  const kept = all.filter(([, m]) => m?.path && m.last >= since).sort(([, a], [, b]) => b.times - a.times || b.last.localeCompare(a.last)).slice(0, MOST_KEPT);
  if (tidy && kept.length < all.length) await ref.set({ pages: Object.fromEntries(kept) });
  const [pages, legacy] = await Promise.all([db.collection("redirects").get(), db.collection("settings").doc("redirects").get()]);
  const sent = redirectMap({ pages: pages.docs.map((d) => ({ id: d.id, items: d.data()?.items })), legacy: legacy.exists ? legacy.data() : null });
  return kept.map(([, m]) => ({ path: m.path, times: Number(m.times) || 1, last: m.last, ...(m.from ? { from: m.from } : {}) })).filter((m) => !sent.has(m.path));
}

module.exports = { missedCounter, missedList, KEPT_DAYS };
