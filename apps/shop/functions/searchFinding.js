// Can Google find each page? (Marketing › SEO, 29 December 2026.) At night, a few at a time, Google is asked which of the
// shop's own pages it lists: the addresses in the shop's site map, the very list Google reads. A page it leaves out is
// asked about again each night, one it lists once a week. With the addresses people asked for that lead nowhere
// (missedPagesStore.js), that is what the page's three tiles show. Kept in `helperSearch/index`, which has no rule in
// firestore.rules: only the server reads or writes it. Google's checks are free, 2,000 a day for each site.
//
//   createSearchFinding({ db, figures, site, fetchImpl, timeZone, now }) -> { answer() for the page, sweep() every 15 minutes }
//   figures(body) -> Google's answers (adminReports.js searchFigures)        site -> "https://the-shop"
"use strict";
const { shopHas } = require("./featureGate");
const { missedList } = require("./missedPagesStore");

const DAY = 86400000;
/** The hours it asks in, by the shop's own clock; so many at a time, and in one night. */
const FROM = 1, UNTIL = 6, EACH_TIME = 10, A_NIGHT = 60;
/** The first visit doesn't wait for the night. */
const FIRST = 30, AGAIN = 10 * 60000;
const MOST_PAGES = 500, LISTED_AGAIN = 7;
const LONGEST = 500;

const plain = (text) => text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
/** The shop's own pages in a site map, each once: another language's copy of a page is not another page. */
function pagesIn(xml, site) {
  const out = new Set();
  for (const [, raw] of String(xml || "").matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
    const url = plain(raw);
    if (url.length > LONGEST || !url.startsWith(`${site}/`) || /^\/[a-z]{2}(?:\/|$)/.test(url.slice(site.length))) continue;
    out.add(url);
    if (out.size >= MOST_PAGES) break;
  }
  return [...out];
}

/** Which to ask about now: never asked first, then the ones left out, then the ones listed over a week ago. */
function dueNow(urls, kept, at, most) {
  const age = (url) => (kept.get(url) ? at - Date.parse(kept.get(url).at) : Infinity);
  // A little under a day, so a page isn't skipped because tonight's turn comes ten minutes earlier than last night's.
  const wait = (url) => (kept.get(url)?.verdict === "PASS" ? LISTED_AGAIN * DAY : 0.75 * DAY);
  return urls.filter((url) => age(url) >= wait(url)).sort((a, b) => age(b) - age(a)).slice(0, most);
}

function createSearchFinding({ db, figures, site, fetchImpl = fetch, timeZone = () => require("./shared/shopTimeZone").shopTimeZone(), now = () => new Date() }) {
  const doc = () => db.collection("helperSearch").doc("index");
  const read = async () => { const snap = await doc().get(); return snap.exists ? snap.data() : {}; };
  const clock = (at) => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: timeZone(), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(at).map((p) => [p.type, p.value]));
    return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
  };

  async function addresses() {
    const res = await fetchImpl(`${site}/sitemap.xml`, { signal: AbortSignal.timeout(15000), headers: { "Cache-Control": "no-cache" } });
    if (!res.ok) throw new Error(`the site map answered ${res.status}`);
    return pagesIn(await res.text(), site);
  }

  /** Asks Google about up to `most` pages and keeps what it said. `done`: nothing is left to ask tonight. */
  async function check(had, most, day) {
    const urls = await addresses();
    const listed = new Set(urls), kept = new Map((had.pages || []).filter((p) => listed.has(p.url)).map((p) => [p.url, p]));
    const due = dueNow(urls, kept, now().getTime(), most);
    const asked = had.day === day ? had.asked || 0 : 0;
    let refused = false;
    if (due.length) {
      const { status, body } = await figures({ op: "inspect", urls: due });
      const answers = status === 200 && body?.connected === true ? (body.results || []).filter((r) => r && !r.error) : [];
      const at = now().toISOString();
      for (const r of answers) kept.set(r.url, { url: r.url, verdict: r.verdict, state: r.coverageState || "", as: r.googleCanonical || "", at });
      refused = !answers.length;
      if (answers.length) had = { ...had, checkedAt: at };
    }
    const next = { day, asked: asked + due.length, triedAt: now().toISOString(), done: refused || !due.length || asked + due.length >= A_NIGHT, checkedAt: had.checkedAt || "", pages: [...kept.values()] };
    await doc().set(next);
    return next;
  }

  const isOn = () => shopHas(db, "searchcheck", "onesearch", "searchfind");

  /** With the 15-minute round: a few pages each time through the night, then nothing until the next one. */
  async function sweep() {
    const { day, hour } = clock(now());
    if (hour < FROM || hour >= UNTIL) return { asked: 0 };
    const had = await read();
    if (had.day === day && had.done) return { asked: 0 };
    if (!await isOn()) return { asked: 0 };
    // Marked first, so a site map that can't be read is tried again tomorrow and not twenty times tonight.
    await doc().set({ ...had, day, asked: had.day === day ? had.asked || 0 : 0, done: true });
    const next = await check(had, EACH_TIME, day);
    return { asked: next.asked };
  }

  /** What the page shows. The first time, Google is asked then and there. */
  async function answer() {
    if (!await isOn()) return { off: true };
    const missed = await missedList({ db, now }).catch((error) => { console.error("searchFinding: the missing pages could not be read", error?.message || error); return []; });
    let kept = await read();
    // A shop Google answered nothing for isn't asked about at every visit.
    const lately = kept.triedAt && now().getTime() - Date.parse(kept.triedAt) < AGAIN;
    if (!kept.pages?.length && !lately) kept = await check(kept, FIRST, "").catch((error) => { console.error("searchFinding: Google could not be asked", error?.message || error); return kept; });
    return { checkedAt: kept.checkedAt || "", pages: (kept.pages || []).map(({ url, verdict, state, as }) => ({ url, verdict, state, as })), missed };
  }

  return { answer, sweep };
}

module.exports = { createSearchFinding, pagesIn, dueNow };
