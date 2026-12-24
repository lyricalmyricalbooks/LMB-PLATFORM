// Ads on Facebook and Instagram (meta.js) through the real client against a pretend Meta: what is asked for, one budget
// whatever goes wrong, amounts in its odd units, the figures, and what stops a shop from starting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createMetaClient } from "../social/networks.js";
import { SocialError } from "../social/social.js";
import { fakeMetaAds, fakeSocialFor } from "./fakes.js";
import { createMetaAds, metaAmount } from "./meta.js";

const NOW = Date.parse("2026-12-26T15:00:00Z");
const ROW = { shopId: "moth-press", pressName: "Moth Press" };
const CONN = { places: [{ id: "ig:222", kind: "instagram" }, { id: "fb:111", kind: "facebookPage" }], catalog: { catalogId: "42", feedId: "43" } };
const AD = {
  adId: "giftsunder40", name: "Gifts under 40", words: "Small gifts, made by hand.", audience: "new", country: "CA", currency: "CAD", timeZone: "America/Halifax", total: 139.5,
  start: "2026-12-24", end: "2027-01-06", link: "https://moth-press.web.app/", pixel: "1234567890123", products: [{ id: "Mug", itemIds: ["Mug_big", "Mug"] }], remote: {},
};

function setup({ ad: more = {}, conn = CONN, error } = {}) {
  const meta = fakeMetaAds();
  const driver = createMetaAds({ social: fakeSocialFor(createMetaClient({ fetch: meta.fetch, app: { id: "1", secret: "s" } }), conn, { error }), now: () => NOW });
  const ad = { ...structuredClone(AD), ...more };
  const start = (again = false) => driver.start(ROW, ad, { have: { ...ad.remote }, keep: async (part) => Object.assign(ad.remote, part), again });
  return { meta, driver, ad, start };
}

test("ready: an open account with a card, a Page and products; otherwise what is missing", async () => {
  assert.deepEqual(await setup().driver.ready(ROW), { state: "ready", currency: "CAD", timeZone: "America/Halifax", accountName: "Moth Press" });
  const without = async (change, conn) => { const t = setup({ conn }); change(t.meta); return (await t.driver.ready(ROW)).state; };
  assert.equal(await without((m) => { m.accounts = m.accounts.slice(0, 1); }), "account");
  assert.equal(await without((m) => { delete m.accounts[1].funding_source; }), "card");
  assert.equal(await without((m) => { m.products = []; }), "products");
  assert.equal(await without(() => {}, { ...CONN, catalog: null }), "products");
  assert.equal(await without(() => {}, { ...CONN, places: [] }), "page");
  assert.equal(await without((m) => { m.refuse = { edge: "adaccounts", code: 200 }; }), "connect", "connected before ads were asked for");
  assert.equal((await setup({ error: new SocialError(409, "not_connected", "no") }).driver.ready(ROW)).state, "connect");
  await assert.rejects(setup({ error: new SocialError(409, "lost", "no") }).driver.ready(ROW), (err) => err.lost === true);
  const broken = setup();
  broken.meta.refuse = { edge: "adaccounts", code: 190 };
  await assert.rejects(broken.driver.ready(ROW), (err) => err.lost === true);
});

test("starting: a campaign switched off, one total for the whole ad with its last moment, and only the chosen products", async () => {
  const t = setup();
  await t.start();
  const [set] = t.meta.of("product_sets");
  assert.deepEqual(set.filter, { retailer_id: { is_any: ["Mug_big", "Mug"] } });
  const [campaign] = t.meta.of("campaigns");
  assert.deepEqual([campaign.status, campaign.objective, campaign.is_adset_budget_sharing_enabled], ["PAUSED", "OUTCOME_SALES", "false"]);
  const [group] = t.meta.of("adsets");
  assert.equal(group.lifetime_budget, "13950");
  assert.equal(group.daily_budget, undefined, "a daily amount may be passed; a total may not");
  assert.equal(group.end_time, "2027-01-07T03:59:59.000Z", "the end of the last day where the account is");
  assert.deepEqual(group.targeting, { geo_locations: { countries: ["CA"] }, targeting_automation: { advantage_audience: 1 } });
  assert.equal(group.dsa_payor, undefined);
  const [creative] = t.meta.of("adcreatives");
  assert.equal(creative.object_story_spec.page_id, "111");
  assert.equal(creative.object_story_spec.template_data.message, AD.words);
  assert.match(creative.url_tags, /utm_campaign=ad-giftsunder40/);
  assert.deepEqual(t.meta.of("ads").map((a) => [a.adset_id, a.creative.creative_id]), [[group.id, creative.id]]);
  await t.driver.setRunning(ROW, t.ad, true);
  assert.equal(t.meta.of("campaigns")[0].status, "ACTIVE");
});

test("whichever answer is lost, the next try finds what was made: never a second budget", async () => {
  for (const edge of ["product_sets", "campaigns", "adsets", "ads"]) {
    const t = setup();
    t.meta.loseAnswer = edge;
    await assert.rejects(t.start(), (err) => err.status === 503, edge);
    await t.start(true);
    for (const kind of ["product_sets", "campaigns", "adsets", "ads"]) assert.equal(t.meta.of(kind).length, 1, `${edge}: ${kind}`);
  }
});

test("people who visited: the shop's own code is linked first, buyers left out; without a code nothing is made", async () => {
  const t = setup({ ad: { audience: "back" } });
  await t.start();
  assert.deepEqual(t.meta.requests.find((r) => r.path === "/42/external_event_sources").values.external_event_sources, ["1234567890123"]);
  const { targeting } = t.meta.of("adsets")[0];
  const [spec] = targeting.product_audience_specs;
  assert.deepEqual([spec.inclusions[0].rule.event.eq, spec.exclusions[0].rule.event.eq, targeting.targeting_automation.advantage_audience], ["ViewContent", "Purchase", 0]);
  const none = setup({ ad: { audience: "back", pixel: null } });
  await assert.rejects(none.start(), (err) => err.code === "visits");
  assert.equal(none.meta.made.size, 0);
});

test("products Meta hasn't read, or an account whose money changed, stop it before anything is made", async () => {
  const t = setup({ ad: { products: [{ id: "New", itemIds: ["New"] }] } });
  await assert.rejects(t.start(), (err) => err.code === "products");
  const usd = setup({ ad: { currency: "USD" } });
  await assert.rejects(usd.start(), /currency/);
  assert.equal(t.meta.made.size + usd.meta.made.size, 0);
});

test("amounts: hundredths for most, whole ones where Meta counts so, never rounded up; the EU's two names", async () => {
  assert.deepEqual([metaAmount(139.5, "CAD"), metaAmount(0.29, "USD"), metaAmount(1500.9, "JPY"), metaAmount(5000, "HUF"), metaAmount(999.99, "TWD")], [13950, 29, 1500, 5000, 999]);
  const t = setup({ ad: { country: "IE" } });
  await t.start();
  assert.equal(t.meta.of("adsets")[0].dsa_payor, "Moth Press");
});

test("changing the last day and the total, and the figures by day", async () => {
  const t = setup();
  await t.start();
  await t.driver.setRunning(ROW, t.ad, true);
  await t.driver.change(ROW, t.ad, { end: "2026-12-30", total: 41.5 });
  assert.deepEqual([t.meta.of("adsets")[0].lifetime_budget, t.meta.of("adsets")[0].end_time], ["4150", "2026-12-31T03:59:59.000Z"]);
  t.meta.days = [{ date_start: "2026-12-24", spend: "9.50", impressions: "900", inline_link_clicks: "20" }, { date_start: "2026-12-25", spend: "1", impressions: "3" }];
  const read = () => t.driver.figures(ROW, t.ad);
  assert.deepEqual(await read(), { days: { "2026-12-24": { spent: 9.5, clicks: 20, shown: 900 }, "2026-12-25": { spent: 1, clicks: 0, shown: 3 } }, state: null });
  assert.deepEqual(t.meta.requests.findLast((r) => r.path.endsWith("/insights")).values.time_range, { since: "2026-12-24", until: "2026-12-26" });
  t.meta.review = "PENDING_REVIEW"; assert.equal((await read()).state, "review");
  t.meta.review = "DISAPPROVED"; assert.equal((await read()).state, "refused");
  await t.driver.setRunning(ROW, t.ad, false); assert.equal((await read()).state, "paused");
  t.meta.of("campaigns")[0].status = "DELETED"; assert.equal((await read()).state, "gone");
});
