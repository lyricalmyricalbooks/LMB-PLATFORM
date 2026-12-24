import { describe, expect, test } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { resultsOf, stillWaiting } = require("./launchResults");

const START = Date.parse("2026-12-04T15:00:00Z"), HOUR = 3600000, LAUNCH = new Date(START).toISOString();
const order = (email, hours, line = {}, more = {}) => ({ customer: { email }, createdAt: new Date(START + hours * HOUR).toISOString(), paymentStatus: "paid", items: [{ id: "mug", quantity: 1, price: 38, ...line }], ...more });
const early = { who: "best", first: 0, openedAt: new Date(START - 24 * HOUR).toISOString(), expected: { mailed: 30, others: 8 } };
const args = { bookId: "mug", book: { trackInventory: true, stockLevel: 36 }, launchedAt: LAUNCH, early, list: ["ann@example.com", "bo@example.com", "cy@example.com"], now: START + 48 * HOUR };

describe("how a launch went", () => {
  test("each sale counts once, in the group that person came from", () => {
    const orders = [
      order("Ann@example.com", -20, { earlyGuest: "mug__a", quantity: 2 }), order("bo@example.com", 0.2), order("bo@example.com", 3), order("new@example.com", 0.5, { quantity: 3 }),
      order("cy@example.com", 30),
    ];
    const r = resultsOf({ ...args, orders });
    expect(r).toMatchObject({ over: true, money: 266, pieces: 7, orders: 4, left: 36, waiting: 0 });
    expect(r.early).toEqual({ who: "best", first: 0, of: 38, people: 1, money: 76 });
    expect(r.list).toEqual({ of: 3, people: 1, money: 76 });
    expect(r.others).toEqual({ people: 1, money: 114 });
    expect(r.early.money + r.list.money + r.others.money).toBe(r.money);
    expect(r.hours).toEqual([2, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  });
  test("tests, unpaid orders, gifts, other products and orders from before never count", () => {
    const orders = [
      order("a@x.co", 1, {}, { isTest: true }), order("b@x.co", 1, {}, { paymentStatus: "unpaid" }), order("c@x.co", 1, {}, { paymentStatus: "refunded" }), order("d@x.co", 1, { promoGift: true }),
      order("e@x.co", 1, { id: "bowl" }), order("f@x.co", -48), order("g@x.co", 1, {}, { sandboxPayment: true }),
    ];
    expect(resultsOf({ ...args, orders })).toMatchObject({ money: 0, orders: 0, waiting: 3 });
  });
  test("a late order keeps the day's bars going, and a shop that doesn't count stock isn't told what's left", () => {
    const r = resultsOf({ ...args, early: null, book: {}, orders: [order("z@x.co", 20.5)], now: START + 21 * HOUR });
    expect(r.hours).toHaveLength(21);
    expect(r).toMatchObject({ over: false, early: null, left: null });
  });
});
test("only the people who haven't bought are written to", () => {
  expect(stillWaiting({ ...args, orders: [order("Ann@example.com", -20, { earlyGuest: "x" }), order("bo@example.com", 200)] })).toEqual(["cy@example.com"]);
});
