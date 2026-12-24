// Ads on Pinterest (pinterest.js) through the real client against a pretend Pinterest: what is asked for, one budget
// whatever goes wrong, a refusal hidden in a 200, addresses that keep a product's choice, the figures, and what stops a shop.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPinterestClient } from "../social/networks.js";
import { fakePinterestAds, fakeSocialFor } from "./fakes.js";
import { createPinterestAds } from "./pinterest.js";

const NOW = Date.parse("2026-12-26T15:00:00Z");
const ROW = { shopId: "moth-press", pressName: "Moth Press" };
const CONN = { places: [], catalog: { catalogId: null, feedId: "43" } };
const AD = {
  adId: "giftsunder40", name: "Gifts under 40", words: "", audience: "new", country: "CA", currency: "CAD", timeZone: "America/Halifax", total: 139.5,
  start: "2026-12-24", end: "2027-01-06", products: [{ id: "mug", itemIds: ["mug"] }, { id: "shirt", itemIds: ["shirt_s", "shirt_m"] }], remote: {},
};

function setup({ ad: more = {}, conn = CONN } = {}) {
  const pins = fakePinterestAds();
  const driver = createPinterestAds({ social: fakeSocialFor(createPinterestClient({ fetch: pins.fetch, app: { id: "1", secret: "s" } }), conn), now: () => NOW });
  const ad = { ...structuredClone(AD), ...more };
  const start = (again = false) => driver.start(ROW, ad, { have: { ...ad.remote }, keep: async (part) => Object.assign(ad.remote, part), again });
  return { pins, driver, ad, start };
}

test("ready: an account the owner may use, a card and the product list; otherwise what is missing", async () => {
  assert.deepEqual(await setup().driver.ready(ROW), { state: "ready", currency: "CAD", timeZone: "America/Halifax", accountName: "Moth Press" });
  const without = async (change, conn) => { const t = setup({ conn }); change(t.pins); return (await t.driver.ready(ROW)).state; };
  assert.equal(await without((p) => { p.accounts = []; }), "account");
  assert.equal(await without((p) => { p.accounts[0].permissions = ["ANALYST"]; }), "account");
  assert.equal(await without((p) => { p.cards = [{ status: "INVALID" }]; }), "card");
  assert.equal(await without(() => {}, { ...CONN, catalog: null }), "products");
  assert.equal(await without((p) => { p.refuse = { edge: "ad_accounts", status: 403 }; }), "connect", "connected before ads were asked for");
  const lost = setup();
  lost.pins.refuse = { edge: "ad_accounts", status: 401 };
  await assert.rejects(lost.driver.ready(ROW), (err) => err.lost === true);
});

test("starting: a campaign switched off, one total for the whole ad with its last second, never Pinterest's own budget", async () => {
  const t = setup();
  await t.start();
  const [campaign] = t.pins.of("campaigns");
  assert.deepEqual([campaign.status, campaign.is_campaign_budget_optimization, campaign.intended_promotion_type], ["PAUSED", false, "CATALOG"]);
  const [group] = t.pins.of("ad_groups");
  assert.deepEqual([group.budget_type, group.budget_in_micro_currency, group.end_time], ["LIFETIME", 139_500_000, Date.parse("2027-01-07T03:59:59Z") / 1000]);
  assert.deepEqual(group.targeting_spec, { LOCATION: ["CA"] });
  await t.driver.setRunning(ROW, t.ad, true);
  assert.equal(t.pins.of("campaigns")[0].status, "ACTIVE");
});

test("a product's choice keeps its own address: its link already has a question mark, a plain one doesn't", async () => {
  const t = setup();
  await t.start();
  const groups = new Map(t.pins.of("product_groups").map((g) => [g.id, g.filters.any_of[0].ITEM_ID.values]));
  assert.deepEqual(t.pins.of("product_group_promotions").map((p) => [groups.get(p.catalog_product_group_id), p.tracking_url]), [
    [["mug"], "{unescapedlpurl}?utm_source=pinterest&utm_medium=cpc&utm_campaign=ad-giftsunder40"],
    [["shirt_s", "shirt_m"], "{unescapedlpurl}&utm_source=pinterest&utm_medium=cpc&utm_campaign=ad-giftsunder40"],
  ]);
});

test("whichever answer is lost, the next try finds what was made: never a second budget", async () => {
  const kinds = { product_groups: 2, campaigns: 1, ad_groups: 1, product_group_promotions: 2 };
  for (const edge of Object.keys(kinds)) {
    const t = setup();
    t.pins.loseAnswer = edge;
    await assert.rejects(t.start(), (err) => err.status === 503, edge);
    await t.start(true);
    for (const [kind, n] of Object.entries(kinds)) assert.equal(t.pins.of(kind).length, n, `${edge}: ${kind}`);
  }
});

test("a refusal Pinterest answers with a 200 is still a refusal, for a switch and a change too", async () => {
  const t = setup();
  t.pins.refuse = { edge: "ad_groups" };
  await assert.rejects(t.start(), (err) => err.status === 422);
  t.pins.refuse = null;
  await t.start(true);
  for (const [edge, job] of [["campaigns", () => t.driver.setRunning(ROW, t.ad, false)], ["ad_groups", () => t.driver.change(ROW, t.ad, { end: "2026-12-30", total: 41.5 })]]) {
    t.pins.refuse = { edge };
    await assert.rejects(job(), (err) => err.status === 422, edge);
  }
});

test("products Pinterest hasn't read yet stop it before a campaign is made", async () => {
  const t = setup();
  t.pins.counted = 0;
  await assert.rejects(t.start(), (err) => err.code === "products");
  assert.equal(t.pins.of("campaigns").length, 0);
});

test("changing the last day and the total, and the figures by day", async () => {
  const t = setup();
  await t.start();
  await t.driver.setRunning(ROW, t.ad, true);
  await t.driver.change(ROW, t.ad, { end: "2026-12-30", total: 41.5 });
  assert.equal(t.pins.of("ad_groups")[0].budget_in_micro_currency, 41_500_000);
  t.pins.days = [{ DATE: "2026-12-24", CAMPAIGN_ID: "1", SPEND_IN_MICRO_DOLLAR: 9_500_000, TOTAL_CLICKTHROUGH: 20, TOTAL_IMPRESSION: 900 }];
  const read = () => t.driver.figures(ROW, t.ad);
  assert.deepEqual(await read(), { days: { "2026-12-24": { spent: 9.5, clicks: 20, shown: 900 } }, state: null });
  const { query } = t.pins.requests.findLast((r) => r.path.endsWith("/analytics"));
  assert.deepEqual([query.start_date, query.end_date, query.reporting_timezone], ["2026-12-24", "2026-12-26", "AD_ACCOUNT_TIME_ZONE"]);
  t.pins.review = "PENDING"; assert.equal((await read()).state, "review");
  t.pins.review = "REJECTED"; assert.equal((await read()).state, "refused");
  await t.driver.setRunning(ROW, t.ad, false); assert.equal((await read()).state, "paused");
  t.pins.of("campaigns")[0].status = "ARCHIVED"; assert.equal((await read()).state, "gone");
});
