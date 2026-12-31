// What every shop sells, month by month (salesMonths.js): two totals a month kept for good, no reads after the first
// count, practice and test shops left out, and never two currencies in one sum.
import { test } from "node:test";
import assert from "node:assert/strict";
import { countSales, ordersSince } from "./sales.js";
import { countMonths, monthsBefore, shopSales } from "./salesMonths.js";
import { besideLast, sheetOf } from "./ui/salesPage.js";
import { fakeShopData } from "../accounts/fakes.js";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-22T17:00:00Z");
const on = (day, extra = {}) => ({ paymentStatus: "paid", createdAt: `${day}T12:00:00.000Z`, total: 20, customer: { name: "Ruth" }, ...extra });
const row = (extra = {}) => ({ shopId: "moth", pressName: "Moth", status: "live", createdAt: "2025-01-04T00:00:00Z", currency: "CAD", ...extra });
async function shop(orders) { const shopData = fakeShopData(); for (const [i, o] of orders.entries()) await shopData.set("moth", `orders/o${i}`, o); return shopData; }
const counting = (shopData) => { const asked = []; return { asked, find: (id, path, query) => { asked.push(query); return shopData.find(id, path, query); } }; };
async function count(shopData, was, nowMs, hist = null) {
  const sales = await countSales({ row: was, shopData, hist, nowMs });
  return { ...was, sales: { ...sales, ...await countMonths({ row: was, sales, shopData, hist, nowMs }) } };
}

test("the first count reads a year once; after that the months come from the days, with no read at all", async () => {
  const shopData = await shop([on("2026-02-03"), on("2026-02-04", { total: 5.5 }), on("2026-12-01"), on("2025-11-30"), on("2026-03-01", { isTest: true }), on("2026-03-01", { source: "import" }), on("2026-12-20", { paymentStatus: "refunded" }), on("2026-12-20", { paymentStatus: "pending" })]);
  const first = await count(shopData, row(), NOW);
  assert.equal(first.sales.monthsFrom, "2026-01");
  assert.deepEqual([first.sales.months["2026-02"], first.sales.months["2026-03"], first.sales.months["2026-12"], first.sales.months["2025-11"]], [{ orders: 2, cents: 2550 }, { orders: 0, cents: 0 }, { orders: 2, cents: 4000 }, undefined]);
  assert.doesNotMatch(JSON.stringify(first.sales), /Ruth/);
  const reads = counting(shopData);
  await shopData.set("moth", "orders/new", on("2026-12-23"));
  const next = await count(reads, first, NOW + DAY);
  assert.equal(reads.asked.length, 2, "only the daily count’s own two: the last days, and what was paid since");
  assert.equal(next.sales.months["2026-12"].orders, 3);
  assert.deepEqual(next.sales.months["2026-02"], { orders: 2, cents: 2550 });
  assert.deepEqual((await count(shopData, next, NOW + DAY)).sales, next.sales, "twice is the same");
});

test("a month stands once its days start to leave, and a long gap is read again without losing the past", async () => {
  const shopData = await shop([on("2026-09-28"), on("2026-10-02"), on("2026-10-30")]);
  let kept = await count(shopData, row(), Date.parse("2026-12-20T17:00:00Z"));
  assert.deepEqual([kept.sales.months["2026-09"], kept.sales.months["2026-10"]], [{ orders: 1, cents: 2000 }, { orders: 2, cents: 4000 }]);
  // Every day for three weeks: October's first days leave the 84, and its total stays.
  for (let i = 1; i <= 21; i += 1) kept = await count(shopData, kept, Date.parse("2026-12-20T17:00:00Z") + i * DAY);
  assert.deepEqual([kept.sales.months["2026-09"], kept.sales.months["2026-10"]], [{ orders: 1, cents: 2000 }, { orders: 2, cents: 4000 }]);
  await shopData.set("moth", "orders/later", on("2027-02-11"));
  kept = await count(shopData, kept, Date.parse("2027-05-20T17:00:00Z"));
  assert.deepEqual([kept.sales.months["2026-10"], kept.sales.months["2027-02"], kept.sales.months["2027-03"], kept.sales.monthsFrom], [{ orders: 2, cents: 4000 }, { orders: 1, cents: 2000 }, { orders: 0, cents: 0 }, "2026-01"]);
});

test("a year of orders is read a page at a time, every one counted once", async () => {
  const orders = Array.from({ length: 2300 }, (_, i) => on("2026-11-05", { createdAt: new Date(Date.parse("2026-11-05T00:00:00Z") + Math.floor(i / 3) * 1000).toISOString(), total: 1 }));
  const kept = await count(await shop(orders), row(), NOW);
  assert.deepEqual(kept.sales.months["2026-11"], { orders: 2300, cents: 230000 });
});

test("a busy shop's month is never cut short by the next day's count", async () => {
  const shopData = await shop(Array.from({ length: 5100 }, (_, i) => on("2026-11-10", { createdAt: new Date(Date.parse("2026-11-10T00:00:00Z") + i * 10_000).toISOString() })));
  const first = await count(shopData, row(), NOW);
  assert.equal(first.sales.months["2026-11"].orders, 5100);
  const next = await count(shopData, first, NOW + DAY);
  assert.equal(next.sales.months["2026-11"].orders, 5100);
});

test("reading goes on to the last order, and a page that can't move on fails instead of counting short", async () => {
  const at = (i) => new Date(Date.parse("2026-01-02T00:00:00Z") + i * 60_000).toISOString();
  const many = Array.from({ length: 61_500 }, (_, i) => ({ id: `o${i}`, data: { paymentStatus: "paid", createdAt: at(i), total: 1 } }));
  const found = await ordersSince({ find: async (id, path, { where, limit }) => { const start = many.findIndex((one) => one.data.createdAt >= where[0][2]); return many.slice(start, start + limit); } }, "moth", "2026-01-01");
  assert.equal(found.length, 61_500);
  const stuck = Array.from({ length: 1000 }, (_, i) => ({ id: `s${i}`, data: { createdAt: at(0) } }));
  await assert.rejects(ordersSince({ find: async () => stuck }, "moth", "2026-01-01"), /more than 1000 orders/);
});

test("the page: one currency at a time, the same days of last month, the best first, test shops never", async () => {
  const make = (id, more = {}) => row({ shopId: id, pressName: id, sales: { at: "2026-12-22T05:00:00Z", monthsFrom: "2026-01", fair: {}, days: { "2026-11-10": { orders: 1, cents: 1000 }, "2026-11-28": { orders: 1, cents: 9000 } }, months: { "2026-11": { orders: 2, cents: 10000 }, "2026-12": { orders: 3, cents: 5000 } } }, ...more });
  const view = shopSales({ nowMs: NOW, rows: [make("small", { sales: { ...make("x").sales, months: { "2026-12": { orders: 1, cents: 100 } } } }), make("big"), make("us", { currency: "USD" }), make("test", { testShop: true }), make("new", { sales: undefined }), make("gone", { status: "deleted" })] });
  assert.deepEqual(view.currencies.map((part) => [part.currency, part.shops.map((s) => s.shopId)]), [["CAD", ["big", "small"]], ["USD", ["us"]]]);
  const [cad] = view.currencies;
  assert.equal(cad.months.length, 12);
  assert.deepEqual([cad.months.at(-1), cad.before, view.waiting], [{ month: "2026-12", orders: 4, cents: 5100, shops: 2 }, { orders: 2, cents: 2000 }, 1]);
  assert.deepEqual(sheetOf(view)[0], ["2026-11", "big", 2, "100.00", "CAD"]);
  assert.equal(monthsBefore("2026-01", 1), "2025-12");
  assert.equal(monthsBefore("2026-12", -1), "2027-01");
  assert.match(besideLast({ now: { cents: 150 }, before: { cents: 100 }, last: "November" }), /up 50%/);
  assert.match(besideLast({ now: { cents: 100 }, before: { cents: 0 }, last: "November" }), /Nothing had sold/);
});
