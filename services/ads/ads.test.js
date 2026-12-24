// The ads service against pretend places (fakes.js): what a shop can start, the hard limit, one press one ad, a pause
// that really pauses, sold-out products, the last day, disconnecting, a closing shop, and the shop's door.
import { test } from "node:test";
import assert from "node:assert/strict";
import { firestoreClient } from "../../clients/firestore.js";
import { fakeFirestore } from "../../clients/fake-firestore.js";
import { token } from "../../clients/fake-fetch.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { hashServiceKey } from "../email/http.js";
import { findBanned } from "../../plain-words/words.js";
import { createAdsService, readyWords } from "./ads.js";
import { readAdsConfig } from "./config.js";
import { handleAds } from "./http.js";
import { adsStore } from "./hosted.js";
import { csvRows, productsInStock } from "./stock.js";
import { dayEdge, dayIn, daysBetween, micros } from "./money.js";
import { fakePlace } from "./fakes.js";

const SHOP = "moth-press";
const KEY = "shop-service-key-moth-press-0123456789abcdef";
const SITE = "https://moth-press.web.app";
const START = Date.parse("2026-12-24T15:00:00Z");
const DAY = 86_400_000;
const HOUR = 3_600_000;

function setup({ places = "meta,pinterest" } = {}) {
  let clock = START;
  const now = () => clock;
  const registry = fakeRegistry();
  const auditLog = fakeAuditLog();
  const meta = fakePlace("meta");
  const pinterest = fakePlace("pinterest", { audiences: ["new"] });
  const fs = fakeFirestore();
  const platform = firestoreClient({ fetch: fs.fetch, token, projectId: "lmb-platform-prod" });
  const store = adsStore(platform);
  const stock = { mug: "in stock", mug_big: "in stock", bowl: "in stock", down: false };
  const fetch = async () => (stock.down ? { ok: false } : { ok: true, text: async () => `id,title,availability\n${Object.entries(stock).filter(([k]) => k !== "down").map(([id, a]) => `${id},"A, ""good"" one",${a}`).join("\n")}\n` });
  const config = readAdsConfig({ ADS_PLACES: places });
  const service = createAdsService({ drivers: { meta, pinterest }, store, registry, auditLog, config, fetch, now });
  const ready = registry.createShop(SHOP, { shopId: SHOP, projectId: SHOP, status: "live", serviceKeyHash: hashServiceKey(KEY) });
  const call = async (op, args = {}, key = KEY) => {
    await ready;
    return handleAds({ method: "POST", path: "/shop", headers: { "x-shop-id": SHOP, authorization: `Bearer ${key}` }, body: { op, args } }, { service });
  };
  const start = (more = {}) => call("ads.start", {
    adId: "giftsunder40", place: "meta", name: "Gifts under 40", words: "Small gifts, made by hand.", audience: "back", country: "CA", daily: 10, end: "2027-01-06", total: 140,
    products: [{ id: "mug", title: "Mug", itemIds: ["mug", "mug_big"] }, { id: "bowl", title: "Bowl", itemIds: ["bowl"] }], feedUrl: `${SITE}/social-product-feed.csv`, link: `${SITE}/`, ...more,
  });
  const only = async () => (await call("ads.status")).body.ads[0];
  return { call, start, only, service, store, registry, auditLog, meta, pinterest, stock, tick: (ms) => { clock += ms; } };
}
const live = (t, place = "meta") => [...t[place].world.live.values()];

test("days and money: a day is the ad account's own, and a limit is in whole cents", () => {
  assert.equal(dayIn("America/Halifax", Date.parse("2026-12-25T03:30:00Z")), "2026-12-24");
  assert.equal(dayIn("Not/AZone", START), "2026-12-24");
  assert.equal(daysBetween("2026-12-24", "2026-12-24"), 1);
  assert.equal(daysBetween("2026-12-24", "2027-01-06"), 14);
  assert.equal(micros(10.555, "CAD"), 10_560_000);
  assert.equal(micros(1000.4, "JPY"), 1_000_000_000);
  assert.equal(dayEdge("2026-12-24", "America/Halifax"), "2026-12-24T04:00:00.000Z");
  assert.equal(dayEdge("2026-12-24", "America/Halifax", { end: true }), "2026-12-25T03:59:59.000Z");
});

test("the setting: off until a place is named, and a wrong name stops it", () => {
  assert.deepEqual(readAdsConfig({}).places, []);
  assert.deepEqual(readAdsConfig({ ADS_PLACES: " reddit, google " }).places, ["google", "reddit"]);
  assert.throws(() => readAdsConfig({ ADS_PLACES: "gogle" }), /gogle/);
});

test("while no place is named, the page is told so and no ad can start", async () => {
  const t = setup({ places: "" });
  assert.deepEqual((await t.call("ads.status")).body, { enabled: false, places: [], ads: [] });
  const refused = await t.start();
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error.code, "off");
  assert.equal(t.meta.world.calls.length, 0);
});

test("starting an ad: made switched off, given a hard limit, then switched on, and written down", async () => {
  const t = setup();
  const done = await t.start();
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.deepEqual(t.meta.world.calls.map((c) => c[0]), ["ready", "start", "on"]);
  assert.deepEqual(live(t), [{ on: true, total: 140, end: "2027-01-06" }]);
  assert.equal(done.body.ad.status, "on");
  assert.equal(done.body.ad.daysLeft, 14);
  assert.ok(!JSON.stringify(done.body).includes("c1"), "the company's own ids stay on the platform");
  assert.equal([...t.registry.events.get(SHOP).values()][0].kind, "ads.started");
});

test("the limit is never more than the total the owner saw", async () => {
  const t = setup();
  await t.start({ total: 139.5 });
  assert.equal(live(t)[0].total, 139.5);
  const other = setup();
  await other.start({ total: 9999 });
  assert.equal(live(other)[0].total, 140);
});

test("what can't start: too little a day, a day that passed, too long, no words, another shop's address", async () => {
  const t = setup();
  for (const [more, code] of [[{ daily: 2 }, "too_little"], [{ end: "2026-12-23" }, "bad_request"], [{ end: "2027-06-01" }, "bad_request"], [{ words: " " }, "bad_request"], [{ total: 0 }, "bad_request"],
    [{ feedUrl: "https://someone-else.example/x.csv" }, "bad_request"], [{ link: "http://moth-press.web.app/" }, "bad_request"], [{ products: [] }, "bad_request"], [{ daily: 6000 }, "too_much"], [{ words: "x".repeat(200) }, "bad_request"], [{ place: "myspace" }, "bad_request"]]) {
    const refused = await t.start(more);
    assert.equal(refused.body.error?.code, code, JSON.stringify(more));
  }
  assert.equal(live(t).length, 0);
});

test("no card, no ad account or no products there: the owner is told what to do and nothing is made", async () => {
  const t = setup();
  for (const state of ["card", "account", "page", "products", "connect"]) {
    t.meta.world.answer = { state };
    assert.equal((await t.call("ads.ready", { place: "meta" })).body.words, readyWords("meta", state));
    const refused = await t.start();
    assert.equal(refused.status, 409);
    assert.equal(refused.body.error.code, state);
  }
  assert.equal(live(t).length, 0);
});

test("a second press, or two at once, makes one ad", async () => {
  const t = setup();
  const both = await Promise.all([t.start(), t.start()]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await t.start()).body.already, true);
  assert.equal(live(t).length, 1);
});

test("an ad half-made at the company spends nothing, and trying again carries on with the same one", async () => {
  const t = setup();
  t.meta.world.failOn.half = { status: 422 };
  const refused = await t.start();
  assert.equal(refused.status, 422);
  assert.match(refused.body.error.message, /Nothing was spent/);
  assert.equal(live(t)[0].on, false);
  assert.equal((await t.call("ads.status")).body.ads.length, 0);
  assert.equal((await t.start()).status, 200);
  assert.equal(live(t).length, 1);
  assert.equal(live(t)[0].on, true);
});

test("a failed ad that was changed since is another ad: it can't carry on with the first one's higher limit", async () => {
  const t = setup();
  t.meta.world.failOn.half = { status: 422 };
  await t.start();
  for (const more of [{ daily: 5, total: 70 }, { place: "pinterest", audience: "new" }, { words: "Other words." }, { products: [{ id: "mug", title: "Mug", itemIds: ["mug"] }] }]) {
    assert.equal((await t.start(more)).body.error.code, "changed", JSON.stringify(more));
  }
  assert.equal((await t.start({ adId: "giftsunder41", daily: 5, total: 70 })).status, 200);
  assert.deepEqual(live(t).map((a) => [a.on, a.total]), [[false, 140], [true, 70]]);
});

test("a place that wants at least two days says so, from the ad's own first day", async () => {
  const t = setup();
  t.meta.minDays = 2;
  assert.match((await t.start({ end: "2026-12-24", total: 10 })).body.error.message, /at least 2 days/);
  assert.equal((await t.start({ end: "2026-12-25", total: 20 })).status, 200);
  t.tick(DAY);
  assert.equal((await t.call("ads.change", { adId: "giftsunder40", daily: 12, end: "2026-12-25", total: 12 })).status, 200);
});

test("if switching on goes wrong and it can't be switched off, the sweep keeps trying until it is", async () => {
  const t = setup();
  t.meta.world.failOn.on = { status: 503 };
  t.meta.world.failOn.off = { status: 503 };
  await t.start();
  const ad = await t.only();
  assert.equal(ad.stillRunning, true);
  t.meta.world.failOn = {};
  await t.service.sweep();
  assert.equal((await t.only()).stillRunning, false);
  assert.equal(live(t)[0].on, false);
});

test("pause means paused: a pause the company didn't take says it's still running, and is tried again", async () => {
  const t = setup();
  await t.start();
  t.meta.world.failOn.off = { status: 503 };
  const refused = await t.call("ads.pause", { adId: "giftsunder40" });
  assert.equal(refused.body.error.code, "still_running");
  assert.equal(refused.body.error.link, "https://adsmanager.facebook.com");
  assert.equal(live(t)[0].on, true);
  t.meta.world.failOn = {};
  await t.service.sweep();
  assert.equal((await t.only()).status, "paused");
  assert.equal(live(t)[0].on, false);
  assert.equal((await t.call("ads.resume", { adId: "giftsunder40" })).body.ad.status, "on");
  assert.equal(live(t)[0].on, true);
});

test("ending an ad early is for good", async () => {
  const t = setup();
  await t.start();
  assert.equal((await t.call("ads.end", { adId: "giftsunder40" })).body.ad.status, "ended");
  assert.equal(live(t)[0].on, false);
  assert.equal((await t.call("ads.resume", { adId: "giftsunder40" })).status, 409);
  assert.equal((await t.call("ads.end", { adId: "nosuchad00" })).status, 404);
});

test("changing an ad: the new limit is what it spent plus the days left", async () => {
  const t = setup();
  await t.start();
  t.tick(3 * DAY);
  t.meta.world.days = { "2026-12-24": { spent: 9.5, clicks: 20, shown: 900 }, "2026-12-25": { spent: 12, clicks: 31, shown: 1200 } };
  const done = await t.call("ads.change", { adId: "giftsunder40", daily: 5, end: "2026-12-30", total: 41.5 });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.equal(done.body.ad.total, 41.5); // 21.50 spent + 4 days at 5
  assert.equal(done.body.ad.spent, 21.5);
  assert.deepEqual(live(t)[0], { on: true, total: 41.5, end: "2026-12-30" });
});

test("the sweep reads figures once more, ends an ad after its last day, and lets it go three days later", async () => {
  const t = setup();
  await t.start({ end: "2026-12-25", total: 20 });
  t.meta.world.days = { "2026-12-24": { spent: 9.5, clicks: 20, shown: 900 } };
  await t.service.sweep();
  assert.equal((await t.only()).clicks, 20);
  t.tick(2 * DAY);
  t.meta.world.days["2026-12-25"] = { spent: 10, clicks: 5, shown: 100 };
  assert.equal((await t.service.sweep()).ended, 1);
  const ad = await t.only();
  assert.equal(ad.status, "ended");
  assert.equal(ad.spent, 19.5);
  t.tick(3 * DAY);
  await t.service.sweep();
  assert.equal((await t.service.sweep()).ads, 0);
});

test("everything sold out pauses the ad, and it starts again when one is back; one of two sold out changes nothing", async () => {
  const t = setup();
  await t.start();
  t.stock.bowl = "out of stock";
  await t.service.sweep();
  assert.equal((await t.only()).status, "on");
  Object.assign(t.stock, { mug: "out of stock", mug_big: "out of stock" });
  await t.service.sweep();
  assert.deepEqual([(await t.only()).status, (await t.only()).pausedBy], ["paused", "soldout"]);
  assert.equal(live(t)[0].on, false);
  assert.equal((await t.call("ads.resume", { adId: "giftsunder40" })).body.error.code, "soldout");
  t.stock.mug_big = "preorder";
  await t.service.sweep();
  assert.equal((await t.only()).status, "on");
  assert.equal(live(t)[0].on, true);
});

test("an ad the owner paused stays paused, and a product list that is down changes nothing", async () => {
  const t = setup();
  await t.start();
  t.stock.down = true;
  await t.service.sweep();
  assert.equal((await t.only()).status, "on");
  t.stock.down = false;
  await t.call("ads.pause", { adId: "giftsunder40" });
  await t.service.sweep();
  assert.equal((await t.only()).pausedBy, "owner");
});

test("switched off or turned down at the company: the shop's page follows", async () => {
  const t = setup();
  await t.start();
  t.meta.world.state = "refused";
  await t.service.sweep();
  assert.equal((await t.only()).problem, "refused");
  t.meta.world.state = "paused";
  await t.service.sweep();
  assert.deepEqual([(await t.only()).status, (await t.only()).pausedBy, (await t.only()).problem], ["paused", "there", null]);
  t.meta.world.state = "gone";
  await t.service.sweep();
  assert.equal((await t.only()).status, "ended");
});

test("disconnecting a place pauses its ads first, and won't go ahead while one is still running", async () => {
  const t = setup();
  await t.start();
  await t.start({ adId: "newtableware", place: "pinterest" });
  t.meta.world.failOn.off = { status: 503 };
  await assert.rejects(t.service.beforeDisconnect(SHOP, "meta"), /still running/);
  // A connection that is already lost can't be used to pause, so it mustn't stop the owner from disconnecting.
  t.meta.world.failOn.off = { status: 401, lost: true };
  await t.service.beforeDisconnect(SHOP, "meta");
  t.meta.world.failOn = {};
  await t.service.beforeDisconnect(SHOP, "meta");
  assert.equal(live(t)[0].on, false);
  assert.equal(live(t, "pinterest")[0].on, true);
});

test("a closed shop's ads are all paused", async () => {
  const t = setup();
  await t.start();
  await t.start({ adId: "newtableware", place: "pinterest" });
  assert.deepEqual(await t.service.pauseAll(SHOP), { paused: 2, stillRunning: 0 });
  assert.ok([...live(t), ...live(t, "pinterest")].every((a) => !a.on));
});

test("one shop never sees or changes another's ads, and a wrong key is turned away", async () => {
  const t = setup();
  await t.start();
  await t.registry.createShop("other-shop", { shopId: "other-shop", status: "live", serviceKeyHash: hashServiceKey("another-key-0123456789abcdef-0123456789") });
  const other = (op, args) => handleAds({ method: "POST", path: "/shop", headers: { "X-Shop-Id": "other-shop", Authorization: "Bearer another-key-0123456789abcdef-0123456789" }, body: { op, args } }, { service: t.service });
  assert.equal((await other("ads.status")).body.ads.length, 0);
  assert.equal((await other("ads.pause", { adId: "giftsunder40" })).status, 404);
  assert.equal(live(t)[0].on, true);
  assert.equal((await t.call("ads.status", {}, "wrong")).status, 401);
  assert.equal((await t.call("ads.nothing")).status, 400);
  assert.equal((await handleAds({ method: "GET", path: "/shop" }, { service: t.service })).status, 405);
});

test("the product list: quoted commas and lines, and nothing read when it isn't one", async () => {
  assert.deepEqual(csvRows('a,b\r\n1,"x, ""y""\nz"\n'), [["a", "b"], ["1", 'x, "y"\nz']]);
  const read = (text) => productsInStock("https://x.example/f.csv", { fetch: async () => ({ ok: true, text: async () => text }) });
  assert.deepEqual([...(await read("id,availability\na,in stock\nb,out of stock\n"))], ["a"]);
  assert.equal(await read("<html>"), null);
  assert.equal(await read("id,availability\n"), null);
});

test("every word an owner can read is plain", () => {
  for (const state of ["off", "connect", "account", "page", "card", "products", "visits"]) assert.deepEqual(findBanned(readyWords("meta", state)), []);
});
