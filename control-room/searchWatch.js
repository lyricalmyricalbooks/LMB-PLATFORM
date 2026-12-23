// Can Google find each shop's website? (control room Starter websites and Search plan, step 3, 8 December 2026.) Once a
// night the platform reads what Google reads on every live shop's website, with no sign-in and nothing written to the
// shop: the robots file, the sitemap, the home page's head and three product pages from the sitemap. Websites › Search
// lists what it found, the shops Google can't reach first. Free: plain page reads, no Google account needed.
//
// The checks (Julian's pick, choice E: home page, robots, sitemap and 3 product pages):
//   error    the home page doesn't open; it tells Google to leave it out (noindex); the robots file turns Google away from
//            the whole website; there is no sitemap, or it lists no pages; the home page has no title; a product page
//            from the sitemap doesn't open.
//   warning  no robots file; the home page has no description of its own (missing, or the neutral starting one);
//            product pages that show Google only the shop's name until they load (no title of their own and no product
//            details for Google in the page as sent); the home page still says what every new shop's says (stage 4 of the
//            platform search plan, 23 December 2026); a third fewer visits from Google than in the 28 days before.
//
// Step 4 adds, per website (choices C and D):
//   searchConsole  whether Connect Google put the shop on Google search (the registry row's `google.searchConsole`), and
//                  then its clicks and times shown on Google over 28 days, read with the shop's own Google grant
//                  (webmasters scope, google/endpoints.js). Read only; a grant Google ended reads as "reconnect".
//   speed          real visitors' speed from Google's Chrome UX Report (free, with a Google key): the three Core Web Vitals
//                  at the 75th percentile, and a word for them. Only where Google has enough visitors; most small shops
//                  won't at first, and the page says so plainly.
// and one more row: Colophon's own site (`own: true`), read the same way, so the platform's own search health sits with
// the shops'.
//
// The result is one platform record (`searchWatch`): { at, shops: [{ shopId, pressName, testShop, own, site, at,
// problems: [{ key, level, words, since }], pages, products: { checked, open, ready }, searchConsole, speed }] }. A
// problem keeps the night it was first seen (`since`) while it lasts, so the page can say how long a shop has been hidden.
//
// Clients passed in:
//   registry       listShops(), getProfile(shopId) (siteUrl), updateShop(shopId, fields): a shop Google can't see
//                  gets `searchHidden` { words, since } on its row (only when it changed), so Today can say so
//   settingsStore  the platform's small records: get(name); set(name, value)
//   fetch          for the shops' pages, Search Console and the Chrome UX Report
//   googleTokens   optional: fresh(shopId) -> { token, scopes } | null (google/tokens.js), for Search Console
//   env            PLATFORM_URL (Colophon's own site); CRUX_API_KEY or PAGESPEED_API_KEY (a Google key for real-visitor
//                  speed; without one that column says it isn't switched on)
import { ControlError, adminOf, eachInTurn } from "./controlRoom.js";
import { PLANS } from "../setup/steps.js";

export const WATCH_RECORD = "searchWatch";
const AT_ONCE = 4;
const PRODUCT_PAGES = 3;
const WAIT_MS = 15_000;
const MAX_PAGE = 2_000_000;
const AGENT = "ColophonSearchCheck/1.0 (+site check, read only)";
const SEARCH_CONSOLE = "https://www.googleapis.com/webmasters/v3";
const CRUX = "https://chromeuxreport.googleapis.com/v1/records:queryRecord";
const DAY = 86_400_000;
/** Search Console's figures settle about three days late, so the 28 days end three days ago. */
const CONSOLE_LAG_DAYS = 3;
export const OWN_SITE = "colophon";

/** Google's Core Web Vitals lines (web.dev/articles/vitals): good up to the first, poor past the second. */
export const VITALS = Object.freeze({ lcp: [2500, 4000], inp: [200, 500], cls: [0.1, 0.25] });

/** Real visitors' speed from a Chrome UX Report answer: the three vitals at p75 and one word for them. */
export function speedOf(answer) {
  const metrics = answer?.record?.metrics;
  if (!metrics) return null;
  const p75 = (name) => { const v = Number(metrics[name]?.percentiles?.p75); return Number.isFinite(v) ? v : null; };
  const values = { lcp: p75("largest_contentful_paint"), inp: p75("interaction_to_next_paint"), cls: p75("cumulative_layout_shift") };
  const known = Object.entries(values).filter(([, v]) => v != null);
  if (!known.length) return null;
  const rating = known.some(([k, v]) => v > VITALS[k][1]) ? "slow" : known.every(([k, v]) => v <= VITALS[k][0]) ? "fast" : "fair";
  return { rating, ...values };
}

/** The 28 days Search Console reads, as Google's dates; `back` 28 for the 28 days before those. */
export function consoleDays(nowMs, back = 0) {
  const end = new Date(nowMs - (CONSOLE_LAG_DAYS + back) * DAY);
  const start = new Date(end.getTime() - 27 * DAY);
  return { startDate: start.toISOString().slice(0, 10), endDate: end.toISOString().slice(0, 10) };
}

/** Whether a robots file turns every crawler, or Google's, away from the whole website (`Disallow: /` with no Allow). */
export function robotsBlocksAll(text) {
  const groups = [];
  let group = null;
  let lastWasAgent = false;
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const match = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!match) continue;
    const field = match[1].toLowerCase();
    const value = match[2].trim();
    if (field === "user-agent") {
      if (!lastWasAgent) groups.push((group = { agents: [], rules: [] }));
      group.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (group && (field === "disallow" || field === "allow")) group.rules.push({ field, value });
    }
  }
  // Google follows its own group when there is one, else the `*` group.
  const google = groups.filter((g) => g.agents.includes("googlebot"));
  const used = google.length ? google : groups.filter((g) => g.agents.includes("*"));
  return used.some((g) => g.rules.some((r) => r.field === "disallow" && r.value === "/") && !g.rules.some((r) => r.field === "allow" && r.value === "/"));
}

/** The page addresses in a sitemap (`<loc>`), and whether it is an index of other sitemaps. */
export function sitemapLocs(xml) {
  const text = String(xml ?? "");
  const locs = [...text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&"));
  return { index: /<sitemapindex[\s>]/i.test(text), locs };
}

const attr = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag)?.slice(2).find((v) => v != null) ?? null;
const decode = (s) => String(s ?? "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

/** What a page's head tells Google: title, description, robots, canonical and the kinds of structured data. */
export function headOf(html) {
  const text = String(html ?? "");
  const metas = [...text.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const meta = (name) => decode(attr(metas.find((tag) => (attr(tag, "name") ?? "").toLowerCase() === name) ?? "", "content"));
  const canonical = [...text.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).find((tag) => (attr(tag, "rel") ?? "").toLowerCase() === "canonical");
  const types = new Set();
  const collect = (node) => {
    if (Array.isArray(node)) return node.forEach(collect);
    if (!node || typeof node !== "object") return;
    for (const t of [].concat(node["@type"] ?? [])) types.add(String(t));
    if (node["@graph"]) collect(node["@graph"]);
  };
  for (const m of text.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { collect(JSON.parse(m[1])); } catch { /* a broken block tells Google nothing */ }
  }
  return {
    title: decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(text)?.[1] ?? ""),
    description: meta("description"),
    noindex: /\bnoindex\b/i.test(meta("robots")) || /\bnoindex\b/i.test(meta("googlebot")),
    canonical: canonical ? decode(attr(canonical, "href")) : null,
    types: [...types],
  };
}

/** Up to three product pages from the sitemap (the shop's own language, not its French copies). */
export function productPages(locs, limit = PRODUCT_PAGES) {
  return locs.filter((loc) => {
    try { return /^\/(books|products)\/[^/]+\/?$/.test(new URL(loc).pathname); } catch { return false; }
  }).slice(0, limit);
}

/** The neutral home description every shop starts with (apps/shop index.html), which says nothing of the shop. */
const startingDescription = (description, pressName) => !description || description === `Shop online at ${pressName}.`;

/** What new shops' home pages are called before their owner writes a title: the shop's own copy keeps the same words
 *  (apps/shop/src/shared/firstWords.ts; searchWatch.test.js checks the two agree). */
const FIRST_TITLES = /^(independent publishing house|independent shop|book online|maison d'édition indépendante|(books|zines|comics|art and prints|books, zines and comics|books and more|clothing|shoes|jewell?e?ry|music|hair and beauty|health and wellness|lessons|fitness classes|studio|shop)( in .{1,40})?|book online in .{1,40}|(livres|zines|studio|bandes dessinées|art et estampes|livres, zines et bandes dessinées|livres et plus|vêtements|chaussures|bijoux|musique|coiffure et beauté|santé et bien-être|cours|cours de mise en forme|réservation en ligne|boutique)( à .{1,40})?)$/i;
export function onFirstWords(title, pressName) {
  const [name, rest] = String(title ?? "").split(/ — (.*)/s);
  return rest !== undefined && name.trim().toLowerCase() === String(pressName ?? "").trim().toLowerCase() && FIRST_TITLES.test(rest.trim());
}

/** A third fewer visits than in the 28 days before, from enough of them to mean something. */
const FEW_VISITS = 20;
export const losingVisits = (sc) => sc?.clicks != null && sc.clicksBefore >= FEW_VISITS && sc.clicks <= sc.clicksBefore * (2 / 3);

/**
 * What one night's reads found, as problems. `reads` holds each read: { status, text, noindexHeader }; a read that failed
 * has status 0.
 */
export function problemsOf({ pressName, home, robots, sitemap, products }) {
  const problems = [];
  const add = (key, level, words) => problems.push({ key, level, words });
  const ok = (read) => read && read.status >= 200 && read.status < 300;
  const head = ok(home) ? headOf(home.text) : null;
  if (!ok(home)) add("down", "error", home?.status ? `The home page doesn't open (the website answers ${home.status}).` : "The home page doesn't open: the website didn't answer.");
  if (head && (head.noindex || home.noindexHeader)) add("noindex", "error", "The home page tells Google to leave it out.");
  if (ok(robots) && robotsBlocksAll(robots.text)) add("robots", "error", "The robots file turns Google away from the whole website.");
  if (!ok(robots)) add("robots-missing", "warning", "There is no robots file, so Google isn't pointed to the sitemap.");
  const pages = ok(sitemap) ? sitemap.locs.length : 0;
  if (!pages) add("sitemap", "error", ok(sitemap) ? "The sitemap lists no pages." : "There is no sitemap, so Google has no list of the website's pages.");
  if (head && !head.title) add("title", "error", "The home page has no title.");
  if (head && startingDescription(head.description, pressName)) add("description", "warning", "The home page has no description of its own, so Google writes its own.");
  if (head && onFirstWords(head.title, pressName)) add("first-words", "warning", "The home page still has its starting words on Google.");
  const checked = products.length;
  const open = products.filter(ok);
  const ready = open.filter((p) => {
    const h = headOf(p.text);
    return h.types.some((t) => t === "Product" || t === "Book") || (h.title && h.title !== head?.title);
  });
  if (open.length < checked) add("products-down", "error", `${checked - open.length} of ${checked} product pages from the sitemap don't open.`);
  if (open.length && ready.length < open.length) add("products-thin", "warning", `${open.length - ready.length} of ${open.length} product pages show Google only the shop's name until they load.`);
  return { problems, pages, products: { checked, open: open.length, ready: ready.length } };
}

const RANK = { error: 0, warning: 1 };
const worst = (shop) => Math.min(...shop.problems.map((p) => RANK[p.level] ?? 2), 2);

/** The page's totals: shops checked, fine, with something stopping Google, with something to improve, not reached. */
export function totalsOf(all) {
  const shops = all.filter((s) => s.own !== true);
  return {
    shops: shops.length,
    fine: shops.filter((s) => !s.problems.length).length,
    errors: shops.filter((s) => s.problems.some((p) => p.level === "error")).length,
    warnings: shops.filter((s) => s.problems.length && !s.problems.some((p) => p.level === "error")).length,
    unreachable: shops.filter((s) => s.problems.some((p) => p.key === "down")).length,
    // Connect Google put these on Google search, and their clicks from Google over 28 days where read.
    onConsole: shops.filter((s) => s.searchConsole?.connected).length,
    notConnected: shops.filter((s) => !s.searchConsole?.connected).length,
    firstWords: shops.filter((s) => s.problems.some((p) => p.key === "first-words")).length,
    losing: shops.filter((s) => s.problems.some((p) => p.key === "visits")).length,
    clicks: shops.reduce((n, s) => n + (s.searchConsole?.clicks ?? 0), 0),
  };
}

/** A live shop with a website (not closing, not a stockroom-only plan). */
const watched = (row) => row && row.status === "live" && !row.closure && row.closing?.stage !== "deleted" && (PLANS[row.plan] ?? { shop: true }).shop;

export function createSearchWatch({ admins, registry, settingsStore, fetch = globalThis.fetch, googleTokens = null, env = {}, now = () => new Date() }) {
  const platformSite = String(env.PLATFORM_URL || "https://lmb-platform-prod.web.app").replace(/\/+$/, "");
  const cruxKey = env.CRUX_API_KEY || env.PAGESPEED_API_KEY || "";

  /** Real visitors' speed for a website: null when no key is set; `{ few: true }` when Google hasn't enough visitors. */
  async function visitorSpeed(site) {
    if (!cruxKey) return null;
    try {
      const answer = await fetch(`${CRUX}?key=${encodeURIComponent(cruxKey)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ origin: new URL(site).origin }) });
      if (answer.status === 404) return { few: true };
      const body = await answer.json().catch(() => null);
      return speedOf(body) ?? (answer.ok ? { few: true } : { error: String(body?.error?.message ?? `Google answered ${answer.status}`).slice(0, 200) });
    } catch (failure) {
      return { error: String(failure?.message ?? failure).slice(0, 200) };
    }
  }

  /** Whether Connect Google put the shop on Google search, and its last 28 days there. */
  async function searchConsoleOf(row) {
    const site = row.google?.searchConsole?.chosen ?? null;
    if (!site) return { connected: false };
    if (!googleTokens?.fresh) return { connected: true, site };
    try {
      const grant = await googleTokens.fresh(row.shopId);
      if (!grant?.token) return { connected: true, site, reconnect: true };
      const days = (back) => fetch(`${SEARCH_CONSOLE}/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
        method: "POST",
        headers: { authorization: `Bearer ${grant.token}`, "content-type": "application/json" },
        body: JSON.stringify({ ...consoleDays(now().getTime(), back), dataState: "final" }),
      });
      const answer = await days(0);
      const body = await answer.json().catch(() => null);
      if (!answer.ok) return { connected: true, site, error: String(body?.error?.message ?? `Google answered ${answer.status}`).slice(0, 200) };
      const total = body?.rows?.[0] ?? {};
      // The 28 days before, only to say when visits fall: without them the figures still stand.
      const earlier = await days(28).then(async (a) => (a.ok ? Math.round(Number((await a.json())?.rows?.[0]?.clicks) || 0) : null)).catch(() => null);
      return { connected: true, site, ...(earlier === null ? {} : { clicksBefore: earlier }), clicks: Math.round(Number(total.clicks) || 0), shown: Math.round(Number(total.impressions) || 0) };
    } catch (failure) {
      return { connected: true, site, error: String(failure?.message ?? failure).slice(0, 200) };
    }
  }

  async function read(url) {
    try {
      const signal = typeof AbortSignal?.timeout === "function" ? AbortSignal.timeout(WAIT_MS) : undefined;
      const answer = await fetch(url, { headers: { "user-agent": AGENT, accept: "text/html,application/xml,text/plain;q=0.9" }, redirect: "follow", signal });
      const text = String(await answer.text().catch(() => "")).slice(0, MAX_PAGE);
      return { status: answer.status, text, noindexHeader: /\bnoindex\b/i.test(answer.headers?.get?.("x-robots-tag") ?? "") };
    } catch {
      return { status: 0, text: "" };
    }
  }

  async function sitemapOf(site) {
    const top = await read(`${site}/sitemap.xml`);
    if (top.status < 200 || top.status >= 300) return { status: top.status, locs: [] };
    const first = sitemapLocs(top.text);
    if (!first.index) return { status: top.status, locs: first.locs };
    // An index: the pages of its first two sitemaps are enough to count and to pick product pages from.
    const locs = [];
    for (const child of first.locs.slice(0, 2)) locs.push(...sitemapLocs((await read(child)).text).locs);
    return { status: top.status, locs };
  }

  async function checkOne(row, previous, at) {
    const own = row.shopId === OWN_SITE && row.own === true;
    const profile = own ? null : await registry.getProfile(row.shopId).catch(() => null);
    const site = own ? platformSite : String(profile?.siteUrl ?? `https://${row.shopId}.web.app`).replace(/\/+$/, "");
    const [home, robots, sitemap] = await Promise.all([read(`${site}/`), read(`${site}/robots.txt`), sitemapOf(site)]);
    const products = [];
    for (const url of productPages(sitemap.locs)) products.push(await read(url));
    const found = problemsOf({ pressName: row.pressName ?? row.shopId, home, robots, sitemap, products });
    const [searchConsole, speed] = await Promise.all([own ? null : searchConsoleOf(row), visitorSpeed(site)]);
    if (losingVisits(searchConsole)) found.problems.push({ key: "visits", level: "warning", words: `Google brought ${searchConsole.clicks} visits in 28 days, ${searchConsole.clicksBefore} in the 28 before.` });
    const before = new Map((previous?.problems ?? []).map((p) => [p.key, p.since]));
    return {
      shopId: row.shopId,
      pressName: row.pressName ?? row.shopId,
      testShop: row.testShop === true,
      own,
      site,
      at,
      pages: found.pages,
      products: found.products,
      problems: found.problems.map((p) => ({ ...p, since: before.get(p.key) ?? at })),
      searchConsole,
      speed,
    };
  }

  // Today's line (control-room/today.js): the first thing stopping Google, kept on the row only when it changed.
  async function markRow(row, shop) {
    const first = shop.problems.find((p) => p.level === "error");
    const mark = first ? { words: first.words, since: first.since } : null;
    if (JSON.stringify(mark) !== JSON.stringify(row.searchHidden ?? null) && registry.updateShop) await registry.updateShop(row.shopId, { searchHidden: mark });
  }

  // Colophon's own site last, after the shops; the shops worst first.
  const ordered = (shops) => [...shops].sort((a, b) => Number(a.own === true) - Number(b.own === true) || worst(a) - worst(b) || String(a.pressName).localeCompare(String(b.pressName)));
  const ownRow = { shopId: OWN_SITE, own: true, pressName: "Colophon", status: "live", plan: "shop" };

  return {
    /** Nightly: every live shop with a website. Safe to run twice: the newest run replaces the record. */
    async run() {
      const at = now().toISOString();
      const record = await settingsStore.get(WATCH_RECORD);
      const previous = new Map((record?.shops ?? []).map((s) => [s.shopId, s]));
      const rows = [...(await registry.listShops()).filter(watched), ownRow];
      const shops = [];
      const failed = [];
      await eachInTurn(rows, AT_ONCE, async (row) => {
        try {
          const shop = await checkOne(row, previous.get(row.shopId), at);
          shops.push(shop);
          if (!shop.own) await markRow(row, shop);
        } catch (failure) {
          failed.push({ shopId: row.shopId, error: String(failure?.message ?? failure) });
        }
      });
      await settingsStore.set(WATCH_RECORD, { at, shops: ordered(shops) });
      return { ...totalsOf(shops), failed };
    },

    /** The last night's findings, the shops Google can't reach first, for Websites › Search. */
    async list(claims) {
      adminOf(claims, admins, now().getTime());
      const record = await settingsStore.get(WATCH_RECORD);
      const shops = ordered(record?.shops ?? []);
      return { at: record?.at ?? null, shops, totals: totalsOf(shops) };
    },

    /** Check one shop again now (after a fix), and keep the answer with the rest. */
    async checkNow(claims, { shopId } = {}) {
      adminOf(claims, admins, now().getTime());
      const row = shopId === OWN_SITE ? ownRow : (await registry.listShops()).find((r) => r.shopId === shopId);
      if (!row || !watched(row)) throw new ControlError(404, "That shop has no live website to check.");
      const record = (await settingsStore.get(WATCH_RECORD)) ?? { at: null, shops: [] };
      const previous = record.shops.find((s) => s.shopId === shopId);
      const shop = await checkOne(row, previous, now().toISOString());
      if (!shop.own) await markRow(row, shop);
      await settingsStore.set(WATCH_RECORD, { at: record.at ?? shop.at, shops: ordered([...record.shops.filter((s) => s.shopId !== shopId), shop]) });
      return shop;
    },
  };
}

//   GET  /api/control/search-watch         the last nightly check of every live shop's website
//   POST /api/control/search-watch/check   { shopId }: check that shop's website again now
export function searchWatchRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/search-watch": (claims) => desk.list(claims),
    "POST /api/control/search-watch/check": (claims, request) => desk.checkNow(claims, body(request)),
  };
}
