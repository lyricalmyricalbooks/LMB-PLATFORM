// Search watch: each night the platform reads what Google reads on every live shop's website (robots, sitemap, home
// head, three product pages), names what stops Google or could be better in plain words, keeps the night each problem
// was first seen, leaves out shops with no live website, can check one shop again now, and only admins read the result.
import { test } from "node:test";
import assert from "node:assert/strict";
import { OWN_SITE, WATCH_RECORD, consoleDays, createSearchWatch, headOf, losingVisits, onFirstWords, problemsOf, productPages, robotsBlocksAll, searchWatchRoutes, sitemapLocs, speedOf, totalsOf } from "./searchWatch.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakePlatformState } from "./fakes.js";
import { createApi } from "../signup/api.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { platformSettings } from "../services/settings.js";

const NOW = Date.parse("2026-12-09T09:50:00Z");
const ADMIN = { uid: "uid-admin", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW / 1000) };
const PRESS = { uid: "uid-owner", email: "owner@example.com", email_verified: true };

const ROBOTS = "User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: https://good.example/sitemap.xml\n";
const sitemap = (site, paths) => `<?xml version="1.0"?><urlset>${paths.map((p) => `<url><loc>${site}${p}</loc></url>`).join("")}</urlset>`;
const page = ({ title, description, extra = "" }) => `<!doctype html><html><head><title>${title}</title>${description ? `<meta name="description" content="${description}">` : ""}${extra}</head><body></body></html>`;
const PRODUCT_LD = '<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Product","name":"Mug"}]}</script>';

test("a robots file turns Google away only with Disallow: / in Google's group or the * group", () => {
  assert.equal(robotsBlocksAll(ROBOTS), false);
  assert.equal(robotsBlocksAll("User-agent: *\nDisallow: /\n"), true);
  assert.equal(robotsBlocksAll("User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n"), false, "an AI crawler turned away is the shop's choice");
  assert.equal(robotsBlocksAll("User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nAllow: /\n"), false, "Google follows its own group");
  assert.equal(robotsBlocksAll("User-agent: Googlebot\nUser-agent: Bingbot\nDisallow: / # all\n"), true);
  assert.equal(robotsBlocksAll(""), false);
});

test("a sitemap gives its page addresses, and says when it is an index", () => {
  assert.deepEqual(sitemapLocs(sitemap("https://a.example", ["/", "/products/mug?x=1&amp;y=2"])), { index: false, locs: ["https://a.example/", "https://a.example/products/mug?x=1&y=2"] });
  assert.equal(sitemapLocs("<sitemapindex><sitemap><loc>https://a.example/s1.xml</loc></sitemap></sitemapindex>").index, true);
});

test("a page's head gives its title, description, noindex, canonical and structured data", () => {
  const head = headOf(page({ title: "Mug &amp; Co", description: "Hand-thrown mugs.", extra: `<meta name="robots" content="noindex, follow"><link rel="canonical" href="https://a.example/">${PRODUCT_LD}<script type="application/ld+json">{broken</script>` }));
  assert.deepEqual(head, { title: "Mug & Co", description: "Hand-thrown mugs.", noindex: true, canonical: "https://a.example/", types: ["Product"] });
});

test("product pages come from the sitemap, in the shop's own language, three at most", () => {
  const locs = ["/", "/fr/products/a", "/products/a", "/books/b", "/collections/all", "/products/c", "/products/d"].map((p) => `https://a.example${p}`);
  assert.deepEqual(productPages(locs), ["https://a.example/products/a", "https://a.example/books/b", "https://a.example/products/c"]);
});

test("problems are named plainly, errors for what stops Google and warnings for what could be better", () => {
  const ok = (text) => ({ status: 200, text });
  const fine = problemsOf({
    pressName: "Good Goods",
    home: ok(page({ title: "Good Goods", description: "Ceramics from Hamilton." })),
    robots: ok(ROBOTS),
    sitemap: { status: 200, locs: ["a", "b"] },
    products: [ok(page({ title: "Mug | Good Goods", extra: PRODUCT_LD }))],
  });
  assert.deepEqual(fine, { problems: [], pages: 2, products: { checked: 1, open: 1, ready: 1 } });

  const poor = problemsOf({
    pressName: "Quiet Press",
    home: { status: 200, text: page({ title: "Quiet Press", description: "Shop online at Quiet Press.", extra: '<meta name="robots" content="noindex">' }) },
    robots: ok("User-agent: *\nDisallow: /"),
    sitemap: { status: 404, locs: [] },
    products: [],
  });
  assert.deepEqual(poor.problems.map((p) => [p.key, p.level]), [["noindex", "error"], ["robots", "error"], ["sitemap", "error"], ["description", "warning"]]);
  assert.match(poor.problems.find((p) => p.key === "sitemap").words, /no list of the website's pages/);

  const down = problemsOf({ pressName: "Gone", home: { status: 0, text: "" }, robots: { status: 0 }, sitemap: { status: 0, locs: [] }, products: [] });
  assert.deepEqual(down.problems.map((p) => p.key), ["down", "robots-missing", "sitemap"]);
  assert.match(down.problems[0].words, /didn't answer/);

  const thin = problemsOf({
    pressName: "Test Press",
    home: ok(page({ title: "Test Press", description: "Small books from Toronto." })),
    robots: ok(ROBOTS),
    sitemap: { status: 200, locs: ["a"] },
    products: [ok(page({ title: "Test Press" })), ok(page({ title: "Test Press" })), { status: 404, text: "" }],
  });
  assert.deepEqual(thin.problems.map((p) => p.words), ["1 of 3 product pages from the sitemap don't open.", "2 of 2 product pages show Google only the shop's name until they load."]);
});

function world(sites, rows, { env = { PLATFORM_URL: "https://colophon.example/" }, googleTokens = null, google = () => null } = {}) {
  const asked = [];
  const settingsStore = fakePlatformState();
  const marks = [];
  const registry = {
    listShops: async () => rows,
    updateShop: async (shopId, fields) => { marks.push([shopId, fields]); const row = rows.find((r) => r.shopId === shopId); Object.assign(row, fields); },
    getProfile: async (shopId) => ({ siteUrl: `https://${shopId}.example/` }),
  };
  const fetch = async (url, options) => {
    const { origin, pathname } = new URL(url);
    if (origin.endsWith("googleapis.com")) {
      asked.push({ url, google: true, options });
      const [status, body] = google(new URL(url), options) ?? [500, {}];
      return { status, ok: status < 300, json: async () => body };
    }
    asked.push({ url, agent: options?.headers?.["user-agent"] });
    const answer = sites[origin]?.[pathname];
    if (answer instanceof Error) throw answer;
    if (answer == null) return { status: 404, text: async () => "", headers: new Map() };
    return { status: 200, text: async () => answer, headers: new Map() };
  };
  let clock = NOW;
  const desk = createSearchWatch({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), registry, settingsStore, fetch, googleTokens, env, now: () => new Date(clock) });
  return { desk, asked, settingsStore, sites, marks, later: (ms) => { clock += ms; } };
}

const GOOD = {
  "/": page({ title: "Good Goods", description: "Ceramics from Hamilton." }),
  "/robots.txt": ROBOTS,
  "/sitemap.xml": sitemap("https://good.example", ["/", "/products/mug", "/products/bowl"]),
  "/products/mug": page({ title: "Mug | Good Goods", extra: PRODUCT_LD }),
  "/products/bowl": page({ title: "Bowl | Good Goods", extra: PRODUCT_LD }),
};
const ROWS = [
  { shopId: "good", pressName: "Good Goods", status: "live", plan: "shop" },
  { shopId: "hidden", pressName: "Hidden Press", status: "live", plan: "both" },
  { shopId: "till", pressName: "Till Only", status: "live", plan: "stockroom" },
  { shopId: "new", pressName: "Not Open", status: "setting-up", plan: "shop" },
  { shopId: "shut", pressName: "Shut", status: "live", plan: "shop", closure: { at: "2026-12-01" } },
];

test("the nightly run reads every live website once, read only, and keeps one record with the worst first", async () => {
  const w = world({ "https://good.example": GOOD, "https://hidden.example": { "/": page({ title: "Hidden Press", extra: '<meta name="robots" content="noindex">' }), "/robots.txt": ROBOTS } }, ROWS);
  const result = await w.desk.run();
  assert.deepEqual({ ...result, failed: result.failed.length }, { shops: 2, fine: 1, errors: 1, warnings: 0, unreachable: 0, onConsole: 0, notConnected: 2, firstWords: 0, losing: 0, clicks: 0, failed: 0 });
  const hosts = new Set(w.asked.map((a) => new URL(a.url).hostname));
  assert.deepEqual([...hosts].sort(), ["colophon.example", "good.example", "hidden.example"], "no stockroom-only, unopened or closing shop; Colophon's own site too");
  assert.ok(w.asked.every((a) => /^ColophonSearchCheck/.test(a.agent)));
  const record = await w.settingsStore.get(WATCH_RECORD);
  assert.deepEqual(record.shops.map((s) => s.shopId), ["hidden", "good", OWN_SITE], "the shops worst first, our own site last");
  assert.equal(record.shops[2].own, true);
  assert.equal(record.shops[1].speed, null, "no Google key, no real-visitor speed");
  assert.deepEqual(record.shops[1].searchConsole, { connected: false });
  assert.deepEqual(record.shops[1].products, { checked: 2, open: 2, ready: 2 });
  assert.equal(record.shops[1].pages, 3);
  assert.equal(record.shops[0].problems[0].since, new Date(NOW).toISOString());
  assert.deepEqual(w.marks, [["hidden", { searchHidden: { words: "The home page tells Google to leave it out.", since: new Date(NOW).toISOString() } }]], "only the hidden shop's row, for Today");
  await w.desk.run();
  assert.equal(w.marks.length, 1, "an unchanged mark isn't written again");
});

test("a problem keeps the night it was first seen, and checking one shop again updates only that shop", async () => {
  const w = world({ "https://good.example": GOOD, "https://hidden.example": { "/": page({ title: "Hidden Press", extra: '<meta name="robots" content="noindex">' }) } }, ROWS);
  await w.desk.run();
  w.later(86_400_000);
  await w.desk.run();
  let hidden = (await w.settingsStore.get(WATCH_RECORD)).shops.find((s) => s.shopId === "hidden");
  assert.equal(hidden.problems.find((p) => p.key === "noindex").since, new Date(NOW).toISOString());
  assert.equal(hidden.at, new Date(NOW + 86_400_000).toISOString());

  w.sites["https://hidden.example"] = GOOD;
  w.later(3_600_000);
  hidden = await w.desk.checkNow({ ...ADMIN, auth_time: Math.floor((NOW + 90_000_000) / 1000) }, { shopId: "hidden" });
  const record = await w.settingsStore.get(WATCH_RECORD);
  assert.equal(record.at, new Date(NOW + 86_400_000).toISOString(), "the night's time stays");
  assert.deepEqual(record.shops.find((s) => s.shopId === "hidden").problems, []);
  assert.equal(totalsOf(record.shops).fine, 2);
  await assert.rejects(w.desk.checkNow({ ...ADMIN, auth_time: Math.floor((NOW + 90_000_000) / 1000) }, { shopId: "till" }), { status: 404 });
});

test("a website that doesn't answer is down, and the rest of the night still runs", async () => {
  const w = world({ "https://good.example": GOOD, "https://hidden.example": { "/": new Error("connect ECONNREFUSED") } }, ROWS);
  const result = await w.desk.run();
  assert.equal(result.unreachable, 1);
  assert.equal(result.fine, 1);
});

test("only platform admins read the findings or check a shop again", async () => {
  const w = world({ "https://good.example": GOOD }, ROWS.slice(0, 1));
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: searchWatchRoutes(w.desk), log: () => {} });
  const call = (method, path, claims, body) => api({ method, path, body, headers: { Authorization: `Bearer ${JSON.stringify(claims)}` } });
  assert.equal((await call("GET", "/api/control/search-watch", PRESS)).status, 403);
  assert.equal((await call("POST", "/api/control/search-watch/check", PRESS, { shopId: "good" })).status, 403);
  const before = await call("GET", "/api/control/search-watch", ADMIN);
  assert.deepEqual({ ...before.body, ok: undefined }, { ok: undefined, at: null, shops: [], totals: { shops: 0, fine: 0, errors: 0, warnings: 0, unreachable: 0, onConsole: 0, notConnected: 0, firstWords: 0, losing: 0, clicks: 0 } });
  assert.equal((await call("POST", "/api/control/search-watch/check", ADMIN, { shopId: "good" })).status, 200);
  assert.equal((await call("GET", "/api/control/search-watch", ADMIN)).body.totals.fine, 1);
});

test("real visitors' speed is the three vitals at p75 and one word for them", () => {
  const record = (lcp, inp, cls) => ({ record: { metrics: { largest_contentful_paint: { percentiles: { p75: lcp } }, interaction_to_next_paint: { percentiles: { p75: inp } }, cumulative_layout_shift: { percentiles: { p75: String(cls) } } } } });
  assert.deepEqual(speedOf(record(2100, 150, 0.05)), { rating: "fast", lcp: 2100, inp: 150, cls: 0.05 });
  assert.equal(speedOf(record(3000, 150, 0.05)).rating, "fair");
  assert.equal(speedOf(record(2100, 650, 0.05)).rating, "slow");
  assert.equal(speedOf({ record: { metrics: {} } }), null);
  assert.equal(speedOf(null), null);
});

test("Search Console's 28 days end three days ago, when its figures have settled", () => {
  assert.deepEqual(consoleDays(NOW), { startDate: "2026-11-09", endDate: "2026-12-06" });
});

test("a shop Connect Google put on Google search shows its 28 days of clicks; real-visitor speed reads with a key", async () => {
  const rows = [{ ...ROWS[0], google: { searchConsole: { chosen: "sc-domain:good.example", sites: {} } } }, { ...ROWS[1], google: { searchConsole: { chosen: "https://hidden.example/" } } }];
  const grants = { good: { token: "tok-good" }, hidden: null };
  const w = world({ "https://good.example": GOOD, "https://hidden.example": GOOD, "https://colophon.example": GOOD }, rows, {
    env: { PLATFORM_URL: "https://colophon.example", CRUX_API_KEY: "key-1" },
    googleTokens: { fresh: async (shopId) => grants[shopId] },
    google: (url, options) => {
      if (url.hostname === "chromeuxreport.googleapis.com") {
        const origin = JSON.parse(options.body).origin;
        return origin === "https://good.example" ? [200, { record: { metrics: { largest_contentful_paint: { percentiles: { p75: 1900 } } } } }] : [404, { error: { message: "chrome ux report data not found" } }];
      }
      assert.equal(options.headers.authorization, "Bearer tok-good");
      assert.equal(decodeURIComponent(url.pathname.split("/sites/")[1].split("/")[0]), "sc-domain:good.example");
      const asked = JSON.parse(options.body);
      if (asked.startDate !== "2026-11-09") { assert.deepEqual(asked, { startDate: "2026-10-12", endDate: "2026-11-08", dataState: "final" }); return [200, { rows: [{ clicks: 90, impressions: 2000 }] }]; }
      assert.deepEqual(asked, { startDate: "2026-11-09", endDate: "2026-12-06", dataState: "final" });
      return [200, { rows: [{ clicks: 41, impressions: 1280.4 }] }];
    },
  });
  const result = await w.desk.run();
  assert.equal(result.onConsole, 2);
  assert.equal(result.clicks, 41);
  const by = Object.fromEntries((await w.settingsStore.get(WATCH_RECORD)).shops.map((s) => [s.shopId, s]));
  assert.deepEqual(by.good.searchConsole, { connected: true, site: "sc-domain:good.example", clicksBefore: 90, clicks: 41, shown: 1280 });
  assert.equal(by.good.problems.find((p) => p.key === "visits").words, "Google brought 41 visits in 28 days, 90 in the 28 before.");
  assert.equal(result.losing, 1);
  assert.deepEqual(by.hidden.searchConsole, { connected: true, site: "https://hidden.example/", reconnect: true }, "a grant Google ended asks for a reconnect");
  assert.equal(by[OWN_SITE].searchConsole, null, "our own site isn't a shop's Google grant");
  assert.deepEqual(by.good.speed, { rating: "fast", lcp: 1900, inp: null, cls: null });
  assert.deepEqual(by.hidden.speed, { few: true });
  assert.ok(w.asked.filter((a) => a.google && a.url.includes("chromeuxreport")).every((a) => a.url.endsWith("key=key-1")));
});

test("a home page still on its starting words is named, in either language, and the owner's own title never is", async () => {
  const { createRequire } = await import("node:module");
  const { firstHomeWords, STARTING_HOME_WORDS } = createRequire(import.meta.url)("../apps/shop/functions/shared/firstWords.js");
  const { SELLS } = createRequire(import.meta.url)("../apps/shop/functions/shared/shopSells.js");
  // The shop's own list and this one say the same, so a new kind of shop can't be missed.
  for (const sells of SELLS) for (const city of ["", "Halifax"]) for (const language of ["en", "fr"]) for (const country of ["CA", "US"]) {
    const words = firstHomeWords({ sells, city, country, language });
    if (words) assert.equal(onFirstWords(words.title.replace("{name}", "Moth"), "Moth"), true, words.title);
  }
  for (const words of STARTING_HOME_WORDS.filter((w) => w.startsWith("{name} — "))) assert.equal(onFirstWords(words.replace("{name}", "Moth"), "Moth"), true, words);
  for (const title of ["Moth — Hand-thrown mugs from Halifax", "Moth", "Hand-cut coats — Clothing", ""]) assert.equal(onFirstWords(title, "Moth"), false, title);
  const read = { status: 200, text: page({ title: "Moth — Clothing in Halifax", description: "Coats." }) };
  assert.deepEqual(problemsOf({ pressName: "Moth", home: read, robots: { status: 200, text: ROBOTS }, sitemap: { status: 200, locs: ["https://a.example/"] }, products: [] }).problems.map((p) => p.key), ["first-words"]);
});

test("visits count as falling only by a third or more, from enough of them", () => {
  assert.equal(losingVisits({ clicks: 60, clicksBefore: 90 }), true);
  assert.equal(losingVisits({ clicks: 70, clicksBefore: 90 }), false);
  assert.equal(losingVisits({ clicks: 1, clicksBefore: 12 }), false);
  assert.equal(losingVisits({ clicks: 5 }), false);
  assert.equal(losingVisits(null), false);
  assert.deepEqual(consoleDays(Date.parse("2026-12-23T00:00:00Z"), 28), { startDate: "2026-10-26", endDate: "2026-11-22" });
});
