// Ads on Snapchat (snapchat.js) through the real client against a pretend Snapchat: what is asked for, one budget whatever
// goes wrong, finding the shop's Public Profile, changes that send the whole thing back, the figures, and what stops a shop.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createSnapchatClient } from "../social/networks.js";
import { fakeSnapchatAds, fakeSocialFor } from "./fakes.js";
import { createSnapchatAds } from "./snapchat.js";

const NOW = Date.parse("2026-12-26T15:00:00Z");
const ROW = { shopId: "moth-press", pressName: "Moth Press" };
const CONN = { places: [{ id: "snap:org", kind: "business" }], catalog: { catalogId: "cat", feedId: "f" } };
const AD = {
  adId: "giftsunder40", name: "Gifts under 40", words: "", audience: "new", pixel: null, country: "GB", currency: "CAD", timeZone: "America/Halifax", total: 139.5,
  start: "2026-12-24", end: "2027-01-06", products: [{ id: "mug", itemIds: ["mug"] }, { id: "shirt", itemIds: ["shirt_s", "shirt_m"] }], link: "https://moth-press.example/", remote: {},
};
function setup({ ad: more = {}, conn = CONN } = {}) {
  const snap = fakeSnapchatAds();
  const driver = createSnapchatAds({ social: fakeSocialFor(createSnapchatClient({ fetch: snap.fetch, app: { id: "1", secret: "s" } }), conn), now: () => NOW });
  const ad = { ...structuredClone(AD), ...more };
  const start = (again = false) => driver.start(ROW, ad, { have: { ...ad.remote }, keep: async (part) => Object.assign(ad.remote, part), again });
  return { snap, driver, ad, start };
}

test("ready: an account, products, a Public Profile and a card; otherwise what is missing", async () => {
  assert.deepEqual(await setup().driver.ready(ROW), { state: "ready", currency: "CAD", timeZone: "America/Halifax", accountName: "Moth Press" });
  const without = async (change, conn) => { const t = setup({ conn }); change(t.snap); return (await t.driver.ready(ROW)).state; };
  assert.equal(await without((s) => { s.accounts[0].status = "PENDING"; }), "account");
  assert.equal(await without(() => {}, { ...CONN, catalog: null }), "products");
  assert.equal(await without((s) => { s.shared = []; }), "page");
  assert.equal(await without((s) => { s.cards = [{ id: "card", status: "REJECTED" }]; }), "card");
  assert.equal(await without((s) => { s.refuse = { edge: "adaccounts", status: 403 }; }), "connect");
});

test("a shop whose Public Profile Snapchat won't tell us is found by an ad it made before", async () => {
  const t = setup();
  t.snap.refuse = { edge: "sharing_policies", status: 403 };
  assert.equal((await t.driver.ready(ROW)).state, "page");
  t.snap.make("creatives", { name: "An older one", profile_properties: { profile_id: "from-before" } });
  assert.equal((await t.driver.ready(ROW)).state, "ready");
  await t.start();
  assert.equal(t.snap.of("creatives").at(-1).profile_properties.profile_id, "from-before");
  // Snapchat being down is not "no profile".
  t.snap.refuse = { edge: "sharing_policies", status: 500 };
  await assert.rejects(t.driver.ready(ROW), (err) => err.status === 500);
});

test("starting: a campaign switched off, one total with its last second, under the shop's name, then on", async () => {
  const t = setup();
  await t.start();
  const [campaign] = t.snap.of("campaigns");
  assert.deepEqual([campaign.status, campaign.daily_budget_micro, campaign.lifetime_spend_cap_micro], ["PAUSED", undefined, undefined]);
  const [squad] = t.snap.of("adsquads");
  assert.deepEqual([squad.delivery_constraint, squad.lifetime_budget_micro, squad.end_time], ["LIFETIME_BUDGET", 139_500_000, "2027-01-07T03:59:59.000Z"]);
  assert.deepEqual(squad.targeting, { regulated_content: false, geos: [{ country_code: "uk" }] });
  assert.deepEqual(t.snap.of("product_sets")[0].filter, { ID: { IS_ANY: ["mug", "shirt_s", "shirt_m"] } });
  const [creative] = t.snap.of("creatives");
  assert.deepEqual([creative.headline, creative.url_macro_parameters], ["Moth Press", "utm_source=snapchat&utm_medium=cpc&utm_campaign=ad-giftsunder40"]);
  await t.driver.setRunning(ROW, t.ad, true);
  assert.equal(t.snap.of("campaigns")[0].status, "ACTIVE");
});

test("people who visited: the shop's own code joins the catalog's others, and one that isn't there stops it", async () => {
  const t = setup({ ad: { audience: "back", pixel: "pixel-1" } });
  await t.start();
  assert.deepEqual(t.snap.catalog.event_sources, [{ id: "old", type: "PIXEL" }, { id: "pixel-1", type: "PIXEL" }]);
  const [squad] = t.snap.of("adsquads");
  assert.deepEqual([squad.pixel_id, squad.targeting.product_audiences.map((a) => [a.event_type, a.operation])], ["pixel-1", [["VIEW_CONTENT", "INCLUDE"], ["ADD_CART", "INCLUDE"], ["PURCHASE", "EXCLUDE"]]]);
  const none = setup({ ad: { audience: "back", pixel: "pixel-2" } });
  await assert.rejects(none.start(), (err) => err.code === "visits");
  assert.equal(none.snap.of("campaigns").length, 0);
});

test("whichever answer is lost, the next try finds what was made: never a second budget", async () => {
  const kinds = ["product_sets", "campaigns", "adsquads", "dynamic_templates", "creatives", "ads"];
  for (const edge of kinds) {
    const t = setup();
    t.snap.loseAnswer = edge;
    await assert.rejects(t.start(), (err) => err.status === 503, edge);
    await t.start(true);
    for (const kind of kinds) assert.equal(t.snap.of(kind).length, 1, `${edge}: ${kind}`);
  }
});

test("a change sends the whole thing back with only that changed, without Snapchat's own fields", async () => {
  const t = setup();
  await t.start();
  await t.driver.change(ROW, t.ad, { end: "2026-12-30", total: 41.5 });
  const { json } = t.snap.requests.findLast((r) => r.method === "PUT");
  const [squad] = json.adsquads;
  assert.deepEqual([squad.id, squad.lifetime_budget_micro, squad.end_time, squad.billing_event, squad.targeting.geos.length], [t.ad.remote.adGroup, 41_500_000, "2026-12-31T03:59:59.000Z", "IMPRESSION", 1]);
  assert.ok(!("created_at" in squad) && !("delivery_status" in squad));
});

test("the figures by day, a month at most at a time, and what Snapchat says of the ad", async () => {
  const t = setup();
  await t.start();
  await t.driver.setRunning(ROW, t.ad, true);
  t.snap.days = [{ start_time: "2026-12-24T00:00:00.000-04:00", end_time: "2026-12-25T00:00:00.000-04:00", stats: { impressions: 900, swipes: 20, spend: 9_500_000 } }];
  const read = () => t.driver.figures(ROW, t.ad);
  assert.deepEqual(await read(), { days: { "2026-12-24": { spent: 9.5, clicks: 20, shown: 900 } }, state: null });
  t.ad.start = "2026-10-01";
  await read();
  assert.equal(t.snap.requests.findLast((r) => r.edge === "stats").query.start_time, "2026-11-27T04:00:00.000Z");
  t.snap.review = "PENDING"; assert.equal((await read()).state, "review");
  t.snap.review = "REJECTED"; assert.equal((await read()).state, "refused");
  await t.driver.setRunning(ROW, t.ad, false); assert.equal((await read()).state, "paused");
});
