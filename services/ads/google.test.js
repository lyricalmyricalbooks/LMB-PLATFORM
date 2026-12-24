// Ads on Google (google.js) against a pretend Google Ads: what is asked for, one campaign whatever goes wrong, the
// figures, and what stops a shop from starting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeGoogle } from "../../google/fakes.js";
import { SCOPES } from "../../google/endpoints.js";
import { createGoogleAds } from "./google.js";
import { fakeGoogleAds } from "./fakes.js";

const NOW = Date.parse("2026-12-24T15:00:00Z");
const ROW = { shopId: "fern-kiln", google: { ads: { customerId: "1234567890", linkName: "x" }, merchantCenter: { account: "accounts/7001", dataSource: "accounts/7001/dataSources/1" } } };
const AD = { adId: "giftsunder40", name: "Gifts under 40", country: "CA", currency: "CAD", total: 140, start: "2026-12-24", end: "2027-01-06", products: [{ id: "Mug", itemIds: ["Mug_big", "Mug"] }], remote: {} };

function setup(options, { extras = ["ads"], scopes = SCOPES.ads, connected = true } = {}) {
  const google = fakeGoogle();
  google.world.ads = fakeGoogleAds(options);
  google.world.tokens.set("tok", { email: "owner@example.com", scopes, refresh: "r" });
  const tokens = { fresh: async () => (connected ? { token: "tok", scopes, extras } : null) };
  const driver = createGoogleAds({ google, tokens, now: () => NOW });
  const ad = structuredClone(AD);
  const start = (again = false) => driver.start(ROW, ad, { have: ad.remote, keep: async (part) => Object.assign(ad.remote, part), again });
  const of = (kind) => [...google.world.ads.made.values()].filter((m) => m.kind === kind);
  return { driver, ads: google.world.ads, ad, start, of };
}

test("ready: an ordinary open account with a card and products; otherwise what is missing", async () => {
  assert.deepEqual(await setup().driver.ready(ROW), { state: "ready", currency: "CAD", timeZone: "America/Halifax", accountName: "Moth Press" });
  assert.equal((await setup({ customer: { manager: true } }).driver.ready(ROW)).state, "account");
  assert.equal((await setup({ customer: { status: "SUSPENDED" } }).driver.ready(ROW)).state, "account");
  assert.equal((await setup({ card: false }).driver.ready(ROW)).state, "card");
  assert.equal((await setup().driver.ready({ ...ROW, google: { ads: ROW.google.ads } })).state, "products");
  assert.equal((await setup().driver.ready({ ...ROW, google: {} })).state, "account");
  assert.equal((await setup({}, { extras: [] }).driver.ready(ROW)).state, "connect");
  await assert.rejects(setup({}, { connected: false }).driver.ready(ROW), (err) => err.lost === true);
});

test("starting: one request with a total for the whole ad, both dates, one country, and only the chosen products", async () => {
  const t = setup();
  await t.start();
  assert.equal(t.ads.requests.length, 1);
  const [budget] = t.of("campaignBudget");
  assert.deepEqual([budget.period, budget.totalAmountMicros, budget.explicitlyShared, budget.amountMicros], ["CUSTOM_PERIOD", "140000000", false, undefined]);
  const [campaign] = t.of("campaign");
  assert.equal(campaign.status, "PAUSED", "made switched off");
  assert.equal(campaign.campaignBudget, budget.resourceName);
  assert.deepEqual([campaign.startDateTime, campaign.endDateTime], ["2026-12-24 00:00:00", "2027-01-06 23:59:59"]);
  assert.equal(campaign.shoppingSetting.merchantId, "7001");
  assert.match(campaign.finalUrlSuffix, /utm_source=google&utm_medium=cpc&utm_campaign=ad-giftsunder40/);
  assert.equal(t.of("campaignCriterion")[0].location.geoTargetConstant, "geoTargetConstants/2124");
  const lines = t.of("adGroupCriterion");
  const root = lines.find((l) => l.listingGroup.type === "SUBDIVISION");
  const units = lines.filter((l) => l.listingGroup.type === "UNIT");
  assert.ok(units.every((u) => u.listingGroup.parentAdGroupCriterion === root.resourceName));
  assert.deepEqual(units.map((u) => [u.listingGroup.caseValue.productItemId.value ?? "everything else", Boolean(u.negative)]), [["everything else", true], ["mug_big", false], ["mug", false]]);
  await t.driver.setRunning(ROW, t.ad, true);
  assert.equal(t.of("campaign")[0].status, "ENABLED");
});

test("an answer lost on the way: the next try finds the campaign and never makes a second", async () => {
  const t = setup();
  t.ads.loseAnswer = true;
  await assert.rejects(t.start(), (err) => err.status === 503);
  await t.start(true);
  assert.equal(t.of("campaign").length, 1);
  assert.equal(t.ad.remote.campaign, t.of("campaign")[0].resourceName);
  assert.equal(t.ad.remote.budget, t.of("campaignBudget")[0].resourceName);
});

test("a country Google can't be told stops it before anything is made", async () => {
  const t = setup();
  t.ad.country = "ZZ";
  await assert.rejects(t.start());
  assert.equal(t.of("campaign").length, 0);
});

test("changing the last day and the total, and the figures by day", async () => {
  const t = setup();
  await t.start();
  await t.driver.setRunning(ROW, t.ad, true);
  await t.driver.change(ROW, t.ad, { end: "2026-12-30", total: 41.5 });
  assert.equal(t.of("campaignBudget")[0].totalAmountMicros, "41500000");
  assert.equal(t.of("campaign")[0].endDateTime, "2026-12-30 23:59:59");
  t.ads.days = [{ segments: { date: "2026-12-24" }, metrics: { costMicros: "9500000", clicks: "20", impressions: "900" } }];
  assert.deepEqual(await t.driver.figures(ROW, t.ad), { days: { "2026-12-24": { spent: 9.5, clicks: 20, shown: 900 } }, state: null });
  t.ads.approval = "DISAPPROVED";
  assert.equal((await t.driver.figures(ROW, t.ad)).state, "refused");
  await t.driver.setRunning(ROW, t.ad, false);
  assert.equal((await t.driver.figures(ROW, t.ad)).state, "paused");
  t.of("campaign")[0].status = "REMOVED";
  assert.equal((await t.driver.figures(ROW, t.ad)).state, "gone");
});
