// Orders by day for each shop: only real sales, the total without who or what, few reads after the first count, and the
// 12 weeks its page draws. Then the Getting started board's columns and a shop's story, which both read it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SALES_DAYS, countSales, fairByDay, salesOf } from "./sales.js";
import { STUCK_DAYS, boardCard, createGettingStarted, lastTouched } from "./gettingStarted.js";
import { createShopStories, shopStory, tookWords, workingNow } from "./shopStory.js";
import { createDriftWatch } from "./driftWatch.js";
import { fakeRegistry } from "../setup/fakes.js";
import { fakeShopData } from "../accounts/fakes.js";
import { fakeShopAccess } from "./fakes.js";
import { platformSettings } from "../services/settings.js";
import { adminClaims } from "../walkthrough/world.js";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-22T17:00:00Z");
const ago = (days) => new Date(NOW - days * DAY).toISOString();
const order = (days, extra = {}) => ({ paymentStatus: "paid", createdAt: ago(days), total: 20, ...extra });
const row = (extra = {}) => ({ shopId: "moth", pressName: "Moth Press", status: "live", createdAt: ago(30), plan: "both", ...extra });

test("counts only real sales, as two numbers a day with nobody's name in them", async () => {
  const shopData = fakeShopData();
  const orders = [order(1, { total: 12.5, customer: { name: "Ruth" } }), order(1), order(9), order(2, { isTest: true }), order(2, { source: "import" }), order(2, { sandboxPayment: true }), order(2, { paymentStatus: "pending" }), order(200)];
  for (const [i, o] of orders.entries()) await shopData.set("moth", `orders/o${i}`, o);
  const sales = await countSales({ row: row(), shopData, nowMs: NOW });
  assert.deepEqual(sales.days, { [ago(1).slice(0, 10)]: { orders: 2, cents: 3250 }, [ago(9).slice(0, 10)]: { orders: 1, cents: 2000 } });
  assert.doesNotMatch(JSON.stringify(sales), /Ruth/);
  assert.equal(sales.firstOrderOn, ago(9).slice(0, 10));
  const view = salesOf({ ...row(), sales, currency: "USD" }, NOW);
  assert.equal(view.weeks.length, 12);
  assert.deepEqual([view.thisWeek, view.weeks.at(-2), view.best, view.currency], [{ orders: 2, cents: 3250 }, { orders: 1, cents: 2000 }, true, "USD"]);
  assert.equal(salesOf(row(), NOW), null, "not counted yet is not the same as no sales");
});

test("the next count reads only the last few days again, and gives the same answer twice", async () => {
  const shopData = fakeShopData();
  await shopData.set("moth", "orders/old", order(20));
  await shopData.set("moth", "orders/new", order(0));
  const asked = [];
  const reading = { find: (shopId, path, query) => { asked.push(query.where[0][2]); return shopData.find(shopId, path, query); } };
  const first = await countSales({ row: row(), shopData: reading, nowMs: NOW - DAY });
  const second = await countSales({ row: row({ sales: first }), shopData: reading, nowMs: NOW });
  const again = await countSales({ row: row({ sales: second }), shopData: reading, nowMs: NOW });
  assert.equal(asked[0], `${new Date(NOW - DAY - (SALES_DAYS - 1) * DAY).toISOString().slice(0, 10)}T00:00:00.000Z`);
  assert.equal(asked[1], `${ago(4).slice(0, 10)}T00:00:00.000Z`);
  assert.deepEqual(again, second);
  assert.equal(second.days[ago(20).slice(0, 10)].orders, 1, "the older day is kept without being read again");
  // Back after three months off: everything is read again, and days past the 12 weeks are dropped.
  const later = await countSales({ row: row({ sales: second }), shopData: reading, nowMs: NOW + 100 * DAY });
  assert.deepEqual(later.days, {});
  assert.equal(later.firstOrderOn, ago(20).slice(0, 10), "the first order stays known");
  assert.equal(second.lastOrderOn, ago(0).slice(0, 10));
  assert.equal(later.lastOrderOn, ago(0).slice(0, 10), "so does the last");
  assert.equal((await countSales({ row: row({ sales: { ...second, lastOrderOn: undefined } }), shopData: reading, nowMs: NOW + 100 * DAY })).lastOrderOn, ago(0).slice(0, 10), "even for a count kept before it was");
});

test("fair till sales count once per sale number, with every line in the total", () => {
  const day = "2026-12-19";
  const line = (extra) => ({ chan: "Book Fair", date: day, qty: 1, price: 22, ...extra });
  assert.deepEqual(fairByDay({ a: [line({ num: "P1", qty: 2 }), line({ num: "P2", voided: true })], b: [line({ num: "P1", price: 10 }), { chan: "Website", date: day, qty: 1, price: 5 }] }, "2026-12-01"), { [day]: { orders: 1, cents: 5400 } });
});

test("a shop older than the first count doesn't get a guessed first order", async () => {
  const shopData = fakeShopData();
  await shopData.set("moth", "orders/o", order(3));
  assert.equal((await countSales({ row: row({ createdAt: ago(400) }), shopData, nowMs: NOW })).firstOrderOn, null);
});

test("the daily look keeps the count on every live shop's row, two shops apart", async () => {
  const registry = fakeRegistry();
  const shopData = fakeShopData();
  for (const shopId of ["moth", "wasp"]) await registry.createShop(shopId, { ...row(), shopId, ownerEmail: `${shopId}@example.com`, billing: { status: "trialing" } });
  await shopData.set("moth", "orders/o", order(1));
  await createDriftWatch({ registry, shopData, shopAccess: fakeShopAccess(), email: {}, settings: platformSettings({}), now: () => new Date(NOW) }).sweep();
  assert.equal(salesOf(await registry.getShop("moth"), NOW).thisWeek.orders, 1);
  assert.equal(salesOf(await registry.getShop("wasp"), NOW).thisWeek.orders, 0);
});

const open = { design: { showUnderConstruction: false } };
test("the board: a shop's column, its step, and stuck after a few quiet days", () => {
  const card = (start, settings, extra = {}) => boardCard({ row: row(extra), start, settings, nowMs: NOW });
  assert.deepEqual([card(null, {}).column, card(null, {}).step, card(null, {}).stuck], ["setup", 1, true]);
  const busy = card({ bring: { at: ago(1) } }, {});
  assert.deepEqual([busy.step, busy.next, busy.quiet, busy.stuck], [3, "Setting up getting paid", 1, false]);
  assert.equal(card({ bring: { at: ago(STUCK_DAYS) } }, {}).stuck, true);
  assert.deepEqual([card({}, open).column, card({}, open).days], ["open", 30]);
  const sold = { at: ago(0), days: { [ago(25).slice(0, 10)]: { orders: 1, cents: 100 } }, fair: {}, firstOrderOn: ago(25).slice(0, 10) };
  assert.deepEqual([card({}, open, { sales: sold }).column, card({}, open, { sales: sold }).days], ["sold", 5]);
  assert.equal(card({}, open, { createdAt: ago(300), sales: { ...sold, firstOrderOn: ago(200).slice(0, 10) } }), null, "a first sale long ago: simply one of your shops");
  assert.equal(lastTouched({ done: { a: "2026-12-01", b: "yes" }, x: 4 }), Date.parse("2026-12-01"));
});

test("the board leaves out test shops, closed shops and shops that can't be read, and is for admins only", async () => {
  const registry = fakeRegistry();
  const shopData = fakeShopData();
  await registry.createShop("moth", row());
  await registry.createShop("lmb-test", { ...row(), shopId: "lmb-test", testShop: true });
  await registry.createShop("gone", { ...row(), shopId: "gone", closure: { by: "a", at: ago(1) } });
  await registry.createShop("broken", { ...row(), shopId: "broken", pressName: "Broken Press" });
  const get = shopData.get.bind(shopData);
  const desk = createGettingStarted({ admins: ["admin@example.com"], registry, shopData: { get: (shopId, path) => (shopId === "broken" ? Promise.reject(new Error("down")) : get(shopId, path)) }, signups: { list: async () => [{ shopId: "moth", ownerName: "Mina Moth" }] }, now: () => new Date(NOW) });
  const board = await desk.board(adminClaims({ ms: () => NOW }));
  assert.deepEqual([board.setup.map((c) => [c.shopId, c.owner]), board.open, board.sold, board.unread], [[["moth", "Mina"]], [], [], ["Broken Press"]]);
  await assert.rejects(desk.board({ uid: "x", email: "stranger@example.com", email_verified: true }), { status: 403 });
});

test("a shop's story: newest first, in plain lines, always ending with the day it joined", () => {
  const sales = { at: ago(0), days: { [ago(1).slice(0, 10)]: { orders: 3, cents: 6150 }, [ago(20).slice(0, 10)]: { orders: 1, cents: 900 } }, fair: {}, firstOrderOn: ago(20).slice(0, 10) };
  const lines = shopStory({
    row: row({ sales, domains: [{ name: "moth.shops.example", free: true, addedAt: ago(30) }, { name: "moth.example", addedAt: ago(12) }] }), owner: "Mina", nowMs: NOW,
    tickets: [{ id: "t1", subject: "Packing slips", openedAt: ago(5), status: "answered", messages: [{ from: "press", at: ago(5) }, { from: "support", at: new Date(NOW - 5 * DAY + 2 * 3_600_000).toISOString() }] }],
    bills: [{ status: "paid", totalCents: 515, currency: "CAD", date: ago(8), covers: "" }, { status: "void", totalCents: 100, currency: "CAD", date: ago(9) }],
  });
  assert.deepEqual(lines.map((l) => [l.kind, l.title, l.detail]), [
    ["orders", "3 orders this week", "Its best week so far, CA$61.50 in all"],
    ["question", "Mina asked: Packing slips", "Answered in 2 hours"],
    ["bill", "Paid its bill, CA$5.15", null],
    ["address", "Added its own web address", "moth.example"],
    ["first", "First order", "10 days after joining"],
    ["joined", "Joined Colophon", null],
  ]);
  const many = shopStory({ row: row(), nowMs: NOW, tickets: Array.from({ length: 40 }, (_, i) => ({ id: `t${i}`, subject: "Q", openedAt: ago(i / 2), messages: [] })) });
  assert.ok(many.length < 20);
  assert.equal(many.at(-1).kind, "joined");
  assert.deepEqual([tookWords(30_000), tookWords(3 * DAY)], ["1 minute", "3 days"]);
});

test("the story still opens when the bills can't be read", async () => {
  const registry = fakeRegistry();
  await registry.createShop("moth", row());
  const stories = createShopStories({ admins: ["admin@example.com"], registry, bills: async () => { throw new Error("Stripe is away"); }, now: () => new Date(NOW) });
  const found = await stories.story(adminClaims({ ms: () => NOW }), { shopId: "moth" });
  assert.deepEqual([found.billsRead, found.lines.map((l) => l.kind), found.sales], [false, ["joined"], null]);
  await assert.rejects(stories.story(adminClaims({ ms: () => NOW }), { shopId: "nope" }), { status: 404 });
});

test("what works right now: only what was checked, a broken main address first, an unfinished setup never called broken", () => {
  const healthy = { status: "live", plan: "both", payments: { provider: "stripe", accountId: "acct_1" }, release: { version: "v2" }, health: { checks: { pages: { ok: true }, checkout: { ok: true }, webhook: { ok: true }, backup: { ok: true } } } };
  const say = (change, newest = "v2") => workingNow({ row: row({ ...healthy, ...change }), newest }).map((l) => `${l.state}: ${l.words}`);
  assert.deepEqual(say({}), ["good: Website opens", "good: Takes cards", "good: Backed up last night", "good: On the newest version"]);
  assert.equal(say({ domains: [{ name: "moth.example", brokeAt: ago(1) }], mainDomain: "moth.example" })[0], "bad: Website is down");
  assert.deepEqual(say({ payments: null, health: null }), ["off: Card payments aren’t set up yet", "good: On the newest version"]);
  assert.equal(say({ health: { checks: { pages: { ok: true }, checkout: { ok: false }, backup: { ok: false } } } }, "v3").join(" | "), "good: Website opens | bad: Shoppers can’t pay | bad: Wasn’t backed up last night | off: An update is waiting");
  assert.deepEqual(say({ status: "making" }), []);
});

test("orders that fall out of the twelve weeks stay in the shop's total, and an older shop's total stays unknown", async () => {
  const day = (days) => ago(days).slice(0, 10);
  const sales = { at: ago(1), days: { [day(90)]: { orders: 4, cents: 100 }, [day(9)]: { orders: 2, cents: 100 } }, fair: { [day(88)]: { orders: 3, cents: 100 } }, firstOrderOn: day(90), earlier: 5 };
  const count = (more) => countSales({ row: row(more), shopData: fakeShopData(), nowMs: NOW });
  assert.equal((await count({ sales })).earlier, 12);
  assert.equal((await count({ sales: { ...sales, earlier: null } })).earlier, null);
  assert.equal((await count({})).earlier, 0, "a new shop starts at none");
  assert.equal((await count({ createdAt: ago(400) })).earlier, null);
});

test("an order paid long after it was made counts on the day it was made, once, and only its own day is read again", async () => {
  const shopData = fakeShopData();
  await shopData.set("moth", "orders/card", order(10));
  await shopData.set("moth", "orders/transfer", order(10, { total: 300, paymentStatus: "pending" }));
  const first = await countSales({ row: row(), shopData, nowMs: NOW - 4 * DAY });
  const day = ago(10).slice(0, 10);
  assert.deepEqual(first.days[day], { orders: 1, cents: 2000 });
  await shopData.set("moth", "orders/transfer", order(10, { total: 300, paidAt: ago(1) }));
  const asked = [];
  const reading = { find: (shopId, path, query) => { asked.push(query.where); return shopData.find(shopId, path, query); } };
  const second = await countSales({ row: row({ sales: first }), shopData: reading, nowMs: NOW });
  assert.deepEqual(second.days[day], { orders: 2, cents: 32000 });
  assert.deepEqual(asked.at(-1), [["createdAt", ">=", `${day}T00:00:00.000Z`], ["createdAt", "<", `${ago(9).slice(0, 10)}T00:00:00.000Z`]]);
  assert.deepEqual((await countSales({ row: row({ sales: second }), shopData, nowMs: NOW })).days, second.days, "the next night changes nothing");
});
