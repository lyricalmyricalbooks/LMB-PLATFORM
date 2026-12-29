// The Helper keeps watch on Google (platform search plan, stage 2, 23 December 2026). Once a week, with the daily round,
// it looks at the shop's pages and Google's own figures and keeps up to five things worth doing (shared/searchWeek.ts:
// rules, no AI). Four weeks after new Google words went in, it sets what each page brought beside the four weeks before.
// Kept in `helperSearch/main`, which has no rule in firestore.rules: only the server reads or writes it.
//
//   createSearchLook({ db, figures, write, now }) -> { look() at most once a week, notices(), all() for the chat,
//                                                      words() what "Do it and tell me" changes, or null }
//   figures(body) -> Google's figures (adminReports.js searchFigures)      write(body) -> the AI's words (aiWriting)
"use strict";
const { shopDate } = require("./shared/preorder");
const { addDays } = require("./shopLookups");
const { searchWeek } = require("./shared/searchWeek");
const { searchedPlace, searchedRange } = require("./shared/searchedPages");
const { seoItem, seoKey, seoPlan } = require("./shared/seoPlan");
const { productAiFacts } = require("./shared/productAiFacts");
const { liveSectionPages } = require("./shared/sectionPages");
const { findServicePage, savedServicePages, servicePages, serviceSlug } = require("./shared/servicePages");
const { missedList } = require("./missedPagesStore");

const slugOf = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function attributedKey(url, things) {
  const { place } = searchedPlace(url, things) || {};
  if (place?.kind === "product") return `product:${place.id}`;
  if (place?.kind === "home") return "home:home";
  if (place?.kind === "page") {
    const page = (things.pages || []).find((p) => p.slug === place.slug);
    return page ? `${page.kind === "post" ? "post" : "page"}:${page.id}` : "";
  }
  let parts;
  try { parts = new URL(url).pathname.split("/").filter(Boolean).map((p) => decodeURIComponent(p)); }
  catch { return ""; }
  const [kind, slug] = parts;
  if (!slug) return "";
  const want = slug.toLowerCase();
  if (kind === "book" || kind === "services") {
    const allPages = servicePages(things.places?.services || [], things.settings?.servicePages);
    const hit = findServicePage(allPages, slug) || findServicePage(savedServicePages(things.settings?.servicePages), slug);
    if (hit?.page?.id) return `service:${hit.page.id}`;
    const svc = (things.places?.services || []).find((s) => String(s.id).toLowerCase() === want || String(s.slug || "").toLowerCase() === want || serviceSlug(s.name) === want);
    return svc ? `service:${svc.id}` : "";
  }
  if (kind === "collections") {
    const col = (things.places?.collections || things.settings?.collections || []).find((c) => c && (slugOf(c.slug || c.name) === want || String(c.id || "").toLowerCase() === want));
    return col?.id ? `collection:${col.id}` : "";
  }
  return "";
}

const DAY = 86400000;
/** Four weeks each side of the day the words changed. Google counts two to three days behind. */
const EACH_SIDE = 28, GOOGLE_LAG = 3;
/** How long a finished result is offered. */
const SHOWN_DAYS = 21;
/** Fewer opens than this, both sides together, say little either way. */
const FEW = 10;
/** Pages whose words were changed, undone or turned down this lately are left alone. */
const REST_DAYS = 90;
const MAX_CHECKED = 6;
const WORSE = 0.7;

const times = (n) => (n === 1 ? "once" : `${n.toLocaleString("en-CA")} times`);
const pageOf = (line) => String(line.key || "").replace(/:(?:title|description)$/, "");

function mondayOf(at) {
  const noon = Date.parse(`${shopDate(at)}T12:00:00Z`);
  return new Date(noon - ((new Date(noon).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
}

function createSearchLook({ db, figures = async () => ({ body: {} }), write = null, now = () => new Date() }) {
  const doc = () => db.collection("helperSearch").doc("main");
  const read = async () => { const snap = await doc().get(); return snap.exists ? snap.data() : {}; };
  const rows = async (query) => (await query.get()).docs.map((d) => ({ id: d.id, ...d.data() }));

  async function shop() {
    const site = await db.collection("settings").doc("website").get();
    const settings = site.exists ? site.data() : {};
    const live = liveSectionPages(settings, now().getTime());
    const [books, pages, services, events] = await Promise.all([
      rows(db.collection("books").limit(1000)), rows(db.collection("pages").limit(500)),
      live.includes("book") ? rows(db.collection("bookingServices").limit(200)) : [],
      live.includes("events") ? rows(db.collection("events").limit(200)) : [],
    ]);
    return { settings, books, pages, places: { collections: settings.shopKind === "services" ? [] : settings.collections || [], services, events } };
  }

  /** Google's figures for a range, or null when it isn't connected or can't answer: the rest of the look still stands. */
  async function google(range) {
    try {
      const { body } = await figures({ op: "report", range });
      return body?.connected && body.report ? body.report : null;
    } catch (error) { console.error("searchLook: Google's figures could not be read", error?.message || error); return null; }
  }

  const changes = async (days) => rows(db.collection("helperChanges").where("createdAt", ">=", new Date(now().getTime() - days * DAY).toISOString()).orderBy("createdAt", "desc").limit(300));

  /** How often each page was opened from Google in the four weeks before and after a day, by key. Null when Google can't say. */
  async function openedAround(day, things) {
    const report = await google({ startDate: addDays(day, 1), endDate: addDays(day, EACH_SIDE), prevStartDate: addDays(day, -EACH_SIDE), prevEndDate: addDays(day, -1) });
    if (!report) return null;
    const opened = (list) => {
      const by = new Map();
      for (const row of list || []) {
        const key = attributedKey(row.key, things);
        if (key) by.set(key, (by.get(key) || 0) + row.clicks);
      }
      return by;
    };
    return { after: opened(report.pages), before: opened(report.pagesBefore) };
  }

  /** The pages whose Google words the Helper changed lately (searchFixes.js): `[{ key, name, day }]`. */
  async function changed(days) {
    return (await changes(days)).filter((c) => ["search.words", "search.back"].includes(c.action) && ["done", "partly"].includes(c.status) && c.appliedAt)
      .flatMap((c) => c.lines.filter((l, i) => !l.twin && l.key && (!c.applied || c.applied.includes(i))).map((l) => ({ key: pageOf(l), name: String(l.product || ""), day: shopDate(new Date(c.appliedAt)) })));
  }

  /** Each change of Google words that has had its four weeks: opened from Google, page by page, before and after. */
  async function measured(things) {
    const today = shopDate(now());
    const due = (await changes(EACH_SIDE + GOOGLE_LAG + SHOWN_DAYS + 7)).filter((c) => {
      if (c.action !== "search.words" || !["done", "partly"].includes(c.status) || !c.appliedAt) return false;
      const over = addDays(shopDate(new Date(c.appliedAt)), EACH_SIDE + GOOGLE_LAG);
      return over <= today && addDays(over, SHOWN_DAYS) > today;
    }).slice(0, MAX_CHECKED);
    let lookup = things;
    const needsServices = due.some((c) => (c.lines || []).some((l) => String(l.key || "").startsWith("service:")));
    if (needsServices && !(things.places?.services || []).length) {
      const services = await rows(db.collection("bookingServices").limit(200));
      lookup = { ...things, places: { ...things.places, services } };
    }
    const out = [];
    for (const change of due) {
      const day = shopDate(new Date(change.appliedAt));
      const opened = await openedAround(day, lookup);
      if (!opened) continue;
      const { after, before } = opened;
      const lines = change.lines.filter((l, i) => !l.twin && (!change.applied || change.applied.includes(i)));
      const pages = [...new Map(lines.filter((l) => /^(product|page|post|home|service|collection):/.test(l.key || "")).map((l) => [pageOf(l), l.product])).entries()]
        .map(([key, name]) => ({ key, name, after: after.get(key) || 0, before: before.get(key) || 0 }));
      if (pages.length) out.push({ id: change.id, day, pages });
    }
    return out;
  }

  /** What the owner reads about one change, or null when it is too little to say. */
  function said({ id, pages }) {
    const after = pages.reduce((n, p) => n + p.after, 0), before = pages.reduce((n, p) => n + p.before, 0);
    if (after + before < FEW) return null;
    const what = pages.length === 1 ? `New Google words for ${pages[0].name}` : `New Google words on ${pages.length} pages`;
    const worse = pages.filter((p) => p.before >= FEW && p.after < p.before * WORSE);
    const title = `${what}: opened ${times(after)}, against ${before.toLocaleString("en-CA")} before`;
    if (!worse.length) return { id: `search-result-${id}`, title, why: `Four weeks each side, from Google.${after > before ? " The new words are staying." : ""}`, done: true };
    const names = worse.slice(0, 2).map((p) => p.name).join(" and ") + (worse.length > 2 ? ` and ${worse.length - 2} more` : "");
    return {
      id: `search-result-${id}`, title, why: `Four weeks each side, from Google. ${pages.length === 1 ? "It did better with the old words, though the season can play a part." : `${names} did better with the old words.`}`,
      prepare: { action: "search.back", changeId: id, pages: worse.map((p) => p.key) }, prepareLabel: "Put the old words back",
    };
  }

  /** Once a week, or straight away with `again`. Marked first: a fault part way is not repeated every 15 minutes. */
  async function look() {
    const at = now(), week = mondayOf(at);
    if ((await read()).week === week) return;
    await doc().set({ week }, { merge: true });
    const things = await shop();
    const report = await google(searchedRange(EACH_SIDE, at.getTime()));
    const missed = await missedList({ db, now }).catch((error) => { console.error("searchLook: the missing pages could not be read", error?.message || error); return []; });
    const { things: found } = searchWeek(things, report, at.toISOString(), missed);
    const results = await measured(things);
    await doc().set({ week, lookedAt: at.toISOString(), things: found, results, google: report ? { opened: report.totals.current.clicks, before: report.totals.previous.clicks } : null });
  }

  /** The morning list's lines: this week's look until it is read, and what new words did. */
  async function notices() {
    const kept = await read(), at = now();
    const week = mondayOf(at), found = kept.week === week ? kept.things || [] : [];
    const results = kept.lookedAt && at.getTime() - Date.parse(kept.lookedAt) < 14 * DAY ? (kept.results || []).map(said).filter(Boolean).slice(0, 2) : [];
    return [
      ...results,
      ...(found.length ? [{ id: `search-${week}`, routine: "search-look", title: found.length === 1 ? "One thing to do for Google" : `${found.length} things to do for Google`, why: `${found[0].title}.`, report: "search", prepareLabel: "See them" }] : []),
    ];
  }

  /** Plain figures for "did my new Google words work?". */
  async function all() {
    const kept = await read();
    return (kept.results || []).map(({ day, pages }) => ({ what: "new words on Google", from: day, daysCounted: EACH_SIDE, pages: pages.slice(0, 10).map((p) => ({ page: p.name, openedFromGoogle: p.after, openedBefore: p.before })) }));
  }

  /** The AI's words for the pages that need them most, as a change to propose. Null when there is nothing to write. */
  async function words() {
    if (!write) return null;
    const things = await shop();
    const report = await google(searchedRange(EACH_SIDE, now().getTime()));
    const orders = await rows(db.collection("orders").orderBy("createdAt", "desc").limit(500));
    const lately = new Set((await changes(REST_DAYS)).filter((c) => ["search.words", "search.back"].includes(c.action) && !["proposed", "replaced"].includes(c.status)).flatMap((c) => c.lines.map(pageOf)));
    const plan = seoPlan({ ...things, orders, searched: report?.pages || null }, lately, now().toISOString());
    const items = [];
    for (const pick of plan.picks) {
      const facts = pick.book ? productAiFacts(pick.book) : { what: pick.kind, title: pick.kind === "home" ? plan.siteName : pick.name, text: pick.text };
      const { status, body } = await write({ task: pick.book ? "bookSeo" : "pageSeo", input: facts, siteName: plan.siteName, ...(pick.book ? {} : { titleSuffix: pick.kind === "home" ? 0 : plan.siteName.length + 3 }) });
      if (status !== 200) { if (status === 412 || status === 429) break; continue; }
      const out = body.result || {};
      const item = seoItem(pick, { title: out.metaTitle ?? out.seoTitle, description: out.metaDescription }, facts, plan.siteName);
      if (item && !lately.has(seoKey(item))) items.push(item);
    }
    return items.length ? { action: "search.words", items } : null;
  }

  return { look, notices, all, words, shop, changed, openedAround };
}

module.exports = { createSearchLook, mondayOf, EACH_SIDE, GOOGLE_LAG };
