// Ads on TikTok (tiktok.js) through the real client against a pretend TikTok: what is asked for, one budget whatever goes
// wrong, the app's own secret staying in the client, which products show, the figures, and what stops a shop.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createTikTokAdsClient } from "../social/networks.js";
import { fakeSocialFor, fakeTikTokAds } from "./fakes.js";
import { createTikTokAds } from "./tiktok.js";

const NOW = Date.parse("2026-12-26T15:00:00Z");
const ROW = { shopId: "moth-press", pressName: "Moth Press" };
const CONN = { places: [{ id: "ttb:1", kind: "business" }], catalog: { catalogId: "cat", feedId: "f" } };
const AD = {
  adId: "giftsunder40", name: "Gifts under 40", words: "Small gifts, made by hand.", audience: "new", pixel: null, country: "CA", currency: "CAD", timeZone: "America/Halifax", total: 279.5,
  start: "2026-12-24", end: "2027-01-06", products: [{ id: "shirt", itemIds: ["shirt_s", "shirt_m"] }, { id: "mug", itemIds: ["mug"] }], link: "https://moth-press.example/", remote: {},
};
function setup({ ad: more = {}, conn = CONN } = {}) {
  const tiktok = fakeTikTokAds();
  const driver = createTikTokAds({ social: fakeSocialFor(createTikTokAdsClient({ fetch: tiktok.fetch, app: { id: "app", secret: "hush" } }), conn), now: () => NOW });
  const ad = { ...structuredClone(AD), ...more };
  const start = (again = false) => driver.start(ROW, ad, { have: { ...ad.remote }, keep: async (part) => Object.assign(ad.remote, part), again });
  return { tiktok, driver, ad, start };
}

test("ready: the business's own ad account, two products TikTok accepted and a TikTok account; otherwise what is missing", async () => {
  const t = setup();
  assert.deepEqual(await t.driver.ready(ROW), { state: "ready", currency: "CAD", timeZone: "America/Halifax", accountName: "Moth Press" });
  assert.deepEqual(t.tiktok.requests.filter((r) => r.query.secret).map((r) => r.path), ["/oauth2/advertiser/get"], "the app's secret goes to one address only");
  const without = async (change, conn) => { const u = setup({ conn }); change(u.tiktok); return (await u.driver.ready(ROW)).state; };
  assert.equal(await without((k) => { k.accounts = []; }), "account");
  assert.equal(await without((k) => { for (const a of k.accounts) a.status = "STATUS_DISABLE"; }), "account");
  assert.equal(await without(() => {}, { ...CONN, catalog: null }), "products");
  assert.equal(await without((k) => { k.products.length = 1; }), "products");
  assert.equal(await without((k) => { k.posters.BC_AUTH_TT = []; }), "page");
  assert.equal(await without((k) => { k.posters = { BC_AUTH_TT: [], TT_USER: [{ identity_id: "mine" }] }; }), "ready");
  assert.equal(await without((k) => { k.refuse = { edge: "info", code: 40001 }; }), "connect");
});

test("starting: a campaign switched off with no budget of its own, one total in UTC, the owner's words, then on", async () => {
  const t = setup();
  await t.start();
  const [campaign] = t.tiktok.of("campaign");
  assert.deepEqual([campaign.operation_status, campaign.budget_optimize_on, campaign.budget_mode, campaign.budget], ["DISABLE", false, "BUDGET_MODE_INFINITE", undefined]);
  const [group] = t.tiktok.of("adgroup");
  assert.deepEqual([group.budget_mode, group.budget, group.schedule_type, group.schedule_end_time], ["BUDGET_MODE_TOTAL", 279.5, "SCHEDULE_START_END", "2027-01-07 03:59:59"]);
  assert.deepEqual([group.targeting_optimization_mode, group.targeting_spec], ["AUTOMATIC", { location_ids: ["loc-CA"] }]);
  const [made] = t.tiktok.of("ad");
  assert.deepEqual(made.ad_configuration.product_ids, ["tt-shirt_s", "tt-mug", "tt-shirt_m"], "one line of each product first");
  assert.deepEqual([made.ad_text_list, made.ad_configuration.identity_id, made.ad_configuration.utm_params.at(-1)], [[{ ad_text: "Small gifts, made by hand." }], "mothpress", { key: "utm_campaign", value: "ad-giftsunder40" }]);
  assert.deepEqual(t.tiktok.of("portfolio")[0].portfolio_content.map((c) => c.asset_content), ["Shop now"]);
  await t.driver.setRunning(ROW, t.ad, true);
  assert.equal(t.tiktok.of("campaign")[0].operation_status, "ENABLE");
});

test("people who visited: the shop's code is linked to the catalog once, and one that isn't there stops it", async () => {
  const t = setup({ ad: { audience: "back", pixel: "CODE123" } });
  await t.start();
  const [group] = t.tiktok.of("adgroup");
  assert.deepEqual([group.targeting_optimization_mode, group.targeting_spec.app_targeting_type, group.targeting_spec.shopping_ads_retargeting_actions_days], ["MANUAL", "RETARGETING", 30]);
  await t.start(true);
  assert.equal(t.tiktok.linked.length, 1);
  const none = setup({ ad: { audience: "back", pixel: "OTHER99" } });
  await assert.rejects(none.start(), (err) => err.code === "visits");
  assert.equal(none.tiktok.of("campaign").length, 0);
});

test("whichever answer is lost, the next try finds what was made: never a second budget", async () => {
  const kinds = ["campaign", "adgroup", "ad"];
  for (const edge of kinds) {
    const t = setup();
    t.tiktok.loseAnswer = edge;
    await assert.rejects(t.start(), (err) => err.status === 503, edge);
    await t.start(true);
    for (const kind of kinds) assert.equal(t.tiktok.of(kind).length, 1, `${edge}: ${kind}`);
  }
});

test("too few products accepted, a country TikTok doesn't show ads in, or no music stop it before a campaign is made", async () => {
  const stopped = async (change, ad) => { const t = setup({ ad }); change(t.tiktok); const err = await t.start().then(() => null, (e) => e); assert.equal(t.tiktok.of("campaign").length, 0); return err; };
  assert.equal((await stopped((k) => { for (const p of k.products) p.ad_creation_eligible = "NOT_AVAILABLE"; })).code, "products");
  assert.equal((await stopped(() => {}, { country: "IS" })).code, "country");
  assert.equal((await stopped((k) => { k.songs = []; })).status, 422);
});

test("changing the last day and the total, and the figures by day, thirty days at a time", async () => {
  const t = setup();
  await t.start();
  await t.driver.setRunning(ROW, t.ad, true);
  await t.driver.change(ROW, t.ad, { end: "2026-12-30", total: 141.5 });
  const [group] = t.tiktok.of("adgroup");
  assert.deepEqual([group.budget, group.schedule_end_time], [141.5, "2026-12-31 03:59:59"]);
  t.tiktok.days = [{ dimensions: { stat_time_day: "2026-12-24 00:00:00" }, metrics: { spend: "9.50", clicks: "20", impressions: "900" } }];
  const read = () => t.driver.figures(ROW, t.ad);
  assert.deepEqual(await read(), { days: { "2026-12-24": { spent: 9.5, clicks: 20, shown: 900 } }, state: null });
  t.ad.start = "2026-11-10";
  const before = t.tiktok.requests.length;
  assert.equal(Object.keys((await read()).days).length, 1);
  assert.deepEqual(t.tiktok.requests.slice(before).filter((r) => r.edge === "integrated").map((r) => [r.query.start_date, r.query.end_date]), [["2026-11-10", "2026-12-09"], ["2026-12-10", "2026-12-26"]]);
  t.tiktok.review = "AD_STATUS_AUDIT"; assert.equal((await read()).state, "review");
  t.tiktok.review = "AD_STATUS_AUDIT_DENY"; assert.equal((await read()).state, "refused");
  await t.driver.setRunning(ROW, t.ad, false); assert.equal((await read()).state, "paused");
});
