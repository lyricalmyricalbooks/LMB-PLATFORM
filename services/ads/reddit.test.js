// Ads on Reddit (reddit.js) through the real client against a pretend Reddit: what is asked for, one budget whatever goes
// wrong, the shop's own code deciding what it aims for, the figures, and what stops a shop.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRedditClient } from "../social/networks.js";
import { fakeRedditAds, fakeSocialFor } from "./fakes.js";
import { createRedditAds } from "./reddit.js";

const NOW = Date.parse("2026-12-26T15:00:00Z");
const ROW = { shopId: "moth-press", pressName: "Moth Press" };
const CONN = { places: [{ id: "red:biz", kind: "business" }], catalog: { catalogId: "cat", feedId: "f" } };
const AD = {
  adId: "giftsunder40", name: "Gifts under 40", words: "Small gifts, made by hand.", audience: "new", pixel: null, country: "CA", currency: "CAD", timeZone: "America/Halifax", total: 139.5,
  start: "2026-12-24", end: "2027-01-06", products: [{ id: "mug", itemIds: ["mug"] }, { id: "shirt", itemIds: ["shirt_s", "shirt_m"] }], remote: {},
};
function setup({ ad: more = {}, conn = CONN } = {}) {
  const reddit = fakeRedditAds();
  const driver = createRedditAds({ social: fakeSocialFor(createRedditClient({ fetch: reddit.fetch, app: { id: "1", secret: "s" } }), conn), now: () => NOW });
  const ad = { ...structuredClone(AD), ...more };
  const start = (again = false) => driver.start(ROW, ad, { have: { ...ad.remote }, keep: async (part) => Object.assign(ad.remote, part), again });
  return { reddit, driver, ad, start };
}

test("ready: an account, products, a profile, a code and a card; otherwise what is missing", async () => {
  assert.deepEqual(await setup().driver.ready(ROW), { state: "ready", currency: "CAD", timeZone: "America/Halifax", accountName: "Moth Press" });
  const without = async (change, conn) => { const t = setup({ conn }); change(t.reddit); return (await t.driver.ready(ROW)).state; };
  assert.equal(await without((r) => { r.accounts = []; }), "account");
  assert.equal(await without((r) => { r.accounts[0].admin_approval = "BANNED"; }), "account");
  assert.equal(await without(() => {}, { ...CONN, catalog: null }), "products");
  assert.equal(await without((r) => { r.profiles = []; }), "page");
  assert.equal(await without((r) => { r.pixels = []; }), "code");
  assert.equal(await without((r) => { r.cards = [{ id: "f1", is_servable: false }]; }), "card");
  assert.equal(await without((r) => { r.refuse = { edge: "ad_accounts", status: 403 }; }), "connect");
  const lost = setup();
  lost.reddit.refuse = { edge: "ad_accounts", status: 401 };
  await assert.rejects(lost.driver.ready(ROW), (err) => err.lost === true);
});

test("starting: a campaign switched off, one total with its last second, the owner's words, then on", async () => {
  const t = setup();
  await t.start();
  const [campaign] = t.reddit.of("campaigns");
  assert.deepEqual([campaign.configured_status, campaign.is_campaign_budget_optimization, campaign.goal_value], ["PAUSED", false, undefined]);
  const [group] = t.reddit.of("ad_groups");
  assert.deepEqual([group.goal_type, group.goal_value, group.end_time], ["LIFETIME_SPEND", 139_500_000, "2027-01-07T03:59:59.000Z"]);
  assert.deepEqual([group.targeting, group.shopping_targeting, group.optimization_goal], [{ geolocations: ["CA"] }, { targeting_type: "PROSPECTING" }, "CLICKS"]);
  assert.deepEqual(JSON.parse(t.reddit.of("product_sets")[0].filter), { id: { is_any: ["mug", "shirt_s", "shirt_m"] } });
  const [made] = t.reddit.of("ads");
  assert.deepEqual([made.shopping_creative.headline, made.shopping_creative.allow_comments, made.click_url_query_parameters.at(-1)], ["Small gifts, made by hand.", false, { name: "utm_campaign", value: "ad-giftsunder40" }]);
  await t.driver.setRunning(ROW, t.ad, true);
  assert.equal(t.reddit.of("campaigns")[0].configured_status, "ACTIVE");
});

test("the shop's own code: Reddit aims for sales, and can show an ad to people who visited; without it, it can't", async () => {
  const t = setup({ ad: { audience: "back", pixel: "a2_moth" } });
  await t.start();
  const [group] = t.reddit.of("ad_groups");
  assert.deepEqual([group.optimization_goal, group.shopping_targeting.targeting_type, group.shopping_targeting.excluded_conversion_event_types], ["PURCHASE", "RETARGETING", ["PURCHASE"]]);
  assert.deepEqual(t.reddit.linked, ["a2_moth"]);
  for (const pixel of [null, "a2_other"]) {
    const none = setup({ ad: { audience: "back", pixel } });
    await assert.rejects(none.start(), (err) => err.code === "visits");
    assert.equal(none.reddit.of("campaigns").length, 0);
  }
});

test("whichever answer is lost, the next try finds what was made: never a second budget", async () => {
  const kinds = ["product_sets", "campaigns", "ad_groups", "ads"];
  for (const edge of kinds) {
    const t = setup();
    t.reddit.loseAnswer = edge;
    await assert.rejects(t.start(), (err) => err.status === 503, edge);
    await t.start(true);
    for (const kind of kinds) assert.equal(t.reddit.of(kind).length, 1, `${edge}: ${kind}`);
  }
});

test("products Reddit hasn't read yet, or another currency, stop it before a campaign is made", async () => {
  const t = setup();
  t.reddit.products = [];
  await assert.rejects(t.start(), (err) => err.code === "products");
  const other = setup({ ad: { currency: "USD" } });
  await assert.rejects(other.start(), (err) => err.status === 409);
  assert.equal(t.reddit.of("campaigns").length + other.reddit.of("campaigns").length, 0);
});

test("changing the last day and the total, and the figures by day", async () => {
  const t = setup();
  await t.start();
  await t.driver.setRunning(ROW, t.ad, true);
  await t.driver.change(ROW, t.ad, { end: "2026-12-30", total: 41.5 });
  const [group] = t.reddit.of("ad_groups");
  assert.deepEqual([group.goal_value, group.end_time], [41_500_000, "2026-12-31T03:59:59.000Z"]);
  t.reddit.days = [{ date: "2026-12-24", spend: 9_500_000, clicks: 20, impressions: 900 }];
  const read = () => t.driver.figures(ROW, t.ad);
  assert.deepEqual(await read(), { days: { "2026-12-24": { spent: 9.5, clicks: 20, shown: 900 } }, state: null });
  const { json } = t.reddit.requests.findLast((r) => r.edge === "reports");
  assert.deepEqual([json.data.starts_at, json.data.ends_at], ["2026-12-24T04:00:00Z", "2026-12-27T04:00:00Z"]);
  t.reddit.review = "PENDING_APPROVAL"; assert.equal((await read()).state, "review");
  t.reddit.review = "REJECTED"; assert.equal((await read()).state, "refused");
  await t.driver.setRunning(ROW, t.ad, false); assert.equal((await read()).state, "paused");
  t.reddit.of("campaigns")[0].configured_status = "ARCHIVED"; assert.equal((await read()).state, "gone");
});
