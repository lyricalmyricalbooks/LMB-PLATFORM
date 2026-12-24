// Live (live.js, ui/liveUi.js): a line for each card payment, the day read once and then only what is new, and totals
// that never include a test shop.
import test from "node:test";
import assert from "node:assert/strict";
import { createLive, saleOf } from "./live.js";
import { fakeLiveSales } from "./liveFakes.js";
import { dayOf, ordinal, thanLastWeek } from "./ui/liveUi.js";
import { sampleSales } from "./samples/samples.js";
import { adminClaims } from "../walkthrough/world.js";

const NOW = Date.parse("2026-12-24T20:00:00.000Z");
const MIDNIGHT = Date.parse("2026-12-24T05:00:00.000Z");
const claims = adminClaims({ ms: () => NOW });
const intent = (id, amount, extra = {}) => ({ id, amount_received: amount, currency: "cad", receipt_email: "reader@example.com", shipping: { name: "A Reader" }, ...extra });
const add = (store, shopId, id, amount, at, practice) => store.add(saleOf({ shopId, intent: intent(id, amount), at, practice }));
const ROWS = [
  { shopId: "moth", pressName: "Moth", plan: "both", status: "live", website: { starter: "x" } },
  { shopId: "wasp", pressName: "Wasp", plan: "both", status: "live", slug: "wasp", domains: [{ name: "wasp.example", isMain: true, brokeAt: "2026-12-24T10:00:00.000Z" }], health: { checks: { pages: { ok: false } } } },
  { shopId: "test", pressName: "Test", plan: "both", status: "live", testShop: true },
  { shopId: "gone", pressName: "Gone", plan: "both", status: "deleted" },
];
const world = () => {
  const store = fakeLiveSales();
  return { store, live: createLive({ admins: [claims.email], registry: { listShops: async () => ROWS }, store, now: () => new Date(NOW) }) };
};

test("a line holds the shop, the amount and the time, and nothing about who bought or what", () => {
  const sale = saleOf({ shopId: "moth", intent: intent("pi_1", 3400), at: "2026-12-24T19:00:00.000Z" });
  assert.deepEqual(sale, { id: "moth_pi_1", shopId: "moth", at: "2026-12-24T19:00:00.000Z", cents: 3400, currency: "CAD" });
  for (const bad of [undefined, {}, { id: "pi", amount: 0, currency: "cad" }, { id: "pi", amount: 5, currency: "" }]) assert.equal(saleOf({ shopId: "moth", intent: bad, at: "x" }), null);
});

test("the day is read whole once, with this time last week; after that only what is new", async () => {
  const { live, store } = world();
  await add(store, "moth", "a", 1000, "2026-12-24T12:00:00.000Z");
  await add(store, "moth", "b", 2000, "2026-12-24T19:59:58.000Z");
  await add(store, "moth", "c", 2000, "2026-12-24T04:00:00.000Z"); // yesterday
  await add(store, "moth", "d", 2000, "2026-12-17T12:00:00.000Z");
  await add(store, "test", "e", 2000, "2026-12-17T12:00:00.000Z", true);
  await add(store, "moth", "f", 2000, "2026-12-17T21:00:00.000Z"); // later that day
  const whole = await live.read(claims, { midnight: new Date(MIDNIGHT).toISOString() });
  assert.deepEqual(whole.sales.map((s) => s.id), ["moth_a", "moth_b"]);
  assert.equal(whole.lastWeek, 1);
  assert.deepEqual(whole.shops.map((s) => [s.shopId, s.down, s.testShop]), [["moth", false, false], ["wasp", true, false], ["test", false, true]]);
  const next = await live.read(claims, { midnight: new Date(MIDNIGHT).toISOString(), after: "2026-12-24T20:00:00.000Z" });
  assert.deepEqual(Object.keys(next).sort(), ["now", "sales"]);
  assert.deepEqual(next.sales.map((s) => s.id), ["moth_b"], "one written a moment late is still seen");
});

test("only the owner reads it, and never further back than a day", async () => {
  const { live, store } = world();
  await add(store, "moth", "old", 1000, "2026-12-22T12:00:00.000Z");
  await assert.rejects(live.read({ ...claims, email: "someone@example.com" }, { midnight: new Date(MIDNIGHT).toISOString() }));
  await assert.rejects(live.read(claims, {}), /when your day started/);
  assert.deepEqual((await live.read(claims, { midnight: "2026-01-01T00:00:00.000Z" })).sales, []);
});

test("the screen's numbers leave practice orders out, keep currencies apart and put the best seller first", () => {
  const sales = [
    { id: "1", shopId: "moth", at: "2026-12-24T06:10:00.000Z", cents: 1000, currency: "CAD" },
    { id: "2", shopId: "wasp", at: "2026-12-24T19:10:00.000Z", cents: 500, currency: "USD" },
    { id: "3", shopId: "wasp", at: "2026-12-24T19:20:00.000Z", cents: 700, currency: "USD" },
    { id: "4", shopId: "test", at: "2026-12-24T19:30:00.000Z", cents: 9900, currency: "CAD", practice: true },
  ];
  const shops = [{ shopId: "moth", name: "Moth", live: true }, { shopId: "wasp", name: "Wasp", live: true }, { shopId: "test", name: "Test", live: true, testShop: true }];
  const day = dayOf({ sales, shops, midnight: MIDNIGHT, now: NOW });
  assert.equal(day.count, 3);
  assert.deepEqual(day.totals, { CAD: 1000, USD: 1200 });
  assert.deepEqual(day.row.map((s) => [s.shopId, s.orders]), [["wasp", 2], ["moth", 1]]);
  assert.equal(day.hours.length, 16);
  assert.equal(day.hours.reduce((a, b) => a + b), 3);
  assert.equal(day.last.id, "4");
});

test("the words", () => {
  assert.equal(thanLastWeek(5, 0, NOW), "");
  assert.match(thanLastWeek(5, 4, NOW), /^1 more than this time last \w+day$/);
  assert.match(thanLastWeek(3, 4, NOW), /^1 fewer/);
  assert.deepEqual([1, 2, 3, 4, 11, 12, 21, 112].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "21st", "112th"]);
});

test("sample shops sell the same made-up orders each time the page asks, and none from a test shop or one that is down", () => {
  const shops = [{ shopId: "a", live: true }, { shopId: "b", live: true }, { shopId: "t", live: true, testShop: true }, { shopId: "d", live: true, down: true }];
  const first = sampleSales(shops, MIDNIGHT, NOW);
  assert.deepEqual(first, sampleSales(shops, MIDNIGHT, NOW));
  assert.ok(first.length > 20 && first.length < 120, String(first.length));
  assert.ok(first.every((s) => ["a", "b"].includes(s.shopId)));
});
