import { describe, expect, it } from "vitest";
import { resolveRange } from "../overview/overviewRange";
import { analyticsModel } from "./analyticsModel";
import { boughtTogether, busiestWords, busyTimes, checkoutInside, newAndBack, orderSizes, pageSpeed, payMethods, placesOf, salesOf, salesSeries, salesSteps, topBuyers, whySales } from "./salesModel";
import { worthDoing } from "./worthDoing";

const NOW = Date.parse("2026-11-11T17:00:00Z"); // a Wednesday
const range = resolveRange("7d", { now: NOW }); // 5–11 Nov, compared with 29 Oct–4 Nov
const order = (day: string, total: number, extra: Record<string, unknown> = {}) =>
  ({ id: `${day}${total}`, paymentStatus: "paid", status: "paid", total, subtotal: total, createdAt: `${day}T17:00:00Z`, items: [{ id: "b1", title: "Mug", price: total, quantity: 1 }], customer: { email: "a@example.com" }, ...extra });

describe("sales over time", () => {
  it("puts each day beside the same place in the days before", () => {
    const { points, hourly } = salesSeries({ cur: [order("2026-11-06", 30)], prev: [order("2026-10-30", 12)], range, grain: "day", visitsOn: () => 10, now: NOW });
    expect(hourly).toBe(false);
    expect(points).toHaveLength(7);
    expect(points[1]).toMatchObject({ key: "2026-11-06", cur: { sales: 30, orders: 1, visitors: 10, rate: 10 }, prev: { sales: 12, orders: 1 } });
  });
  it("marks a week still filling up, and names weeks and months in words", () => {
    const month = resolveRange("30d", { now: NOW });
    const weeks = salesSeries({ cur: [], prev: [], range: month, grain: "week", visitsOn: null, now: NOW }).points;
    expect(weeks.at(-1)).toMatchObject({ open: true });
    expect(weeks.at(-1)!.label).toMatch(/^Week of /);
    expect(salesSeries({ cur: [], prev: [], range: month, grain: "month", visitsOn: null, now: NOW }).points.at(-1)!.label).toMatch(/2026/);
  });
  it("draws one day by the hour and leaves the hours to come open", () => {
    const { points, hourly } = salesSeries({ cur: [order("2026-11-11", 20)], prev: [], range: resolveRange("today", { now: NOW }), grain: "day", visitsOn: null, now: NOW });
    expect(hourly).toBe(true);
    expect(points.reduce((n, p) => n + p.cur.sales, 0)).toBe(20);
    expect(points[23].ahead).toBe(true);
  });
  it("counts what was kept after money given back", () => {
    expect(salesOf([order("2026-11-06", 30, { refundedAmountMinor: 1000, paymentStatus: "partially_refunded" })])).toBe(20);
  });
});

describe("why sales moved", () => {
  it("shares the change between visitors, buying and order size, to the cent", () => {
    const why = whySales({ sales: 900, orders: 12, visitors: 500 }, { sales: 400, orders: 5, visitors: 400 })!;
    expect(why.delta).toBe(500);
    expect(why.causes.reduce((n, c) => n + c.amount, 0)).toBeCloseTo(500, 1);
    expect(why.lead.key).toBe("buying");
  });
  it("leaves visitors out when the counter wasn't running, and says nothing without sales to compare", () => {
    expect(whySales({ sales: 90, orders: 3, visitors: 1 }, { sales: 40, orders: 2, visitors: 0 })!.causes.map((c) => c.key)).toEqual(["orders", "size"]);
    expect(whySales({ sales: 90, orders: 3, visitors: 50 }, { sales: 0, orders: 0, visitors: 50 })).toBeNull();
  });
});

describe("what sales are made of", () => {
  it("adds the steps up to the total, with tax on top or already inside", () => {
    const orders = [order("2026-11-06", 111, { subtotal: 100, discount: 10, shipping: 9, tax: 12 }), order("2026-11-07", 50, { subtotal: 50, tax: 5 }), order("2026-11-08", 20, { subtotal: 30, giftCardAmount: 10 })];
    const { steps, total } = salesSteps(orders);
    expect(total).toBe(181);
    expect(steps.reduce((n, s) => n + s.amount, 0)).toBeCloseTo(total, 2);
    expect(steps.find((s) => s.key === "tax")?.amount).toBe(12);
  });
  it("groups orders by size and by way of paying", () => {
    const orders = [8, 12, 14, 30, 45, 300].map((n) => order("2026-11-06", n));
    const sizes = orderSizes(orders)!;
    expect(sizes.bands.reduce((n, b) => n + b.count, 0)).toBe(6);
    expect(orderSizes(orders.slice(0, 4))).toBeNull();
    expect(payMethods([order("2026-11-06", 5, { paymentMethod: "stripe" }), order("2026-11-06", 5), order("2026-11-06", 5, { paymentMethod: "PayPal" })]).map((p) => [p.label, p.orders])).toEqual([["Card", 2], ["PayPal", 1]]);
  });
  it("finds the province or country an order went to, for the shop's own country", () => {
    const to = (country: string, state = "", zip = "") => order("2026-11-06", 10, { customer: { email: "a@example.com", address: { country, state, zip } } });
    const p = placesOf([to("Canada", "ON"), to("Canada", "Ontario"), to("United States", "NY")], "CA");
    expect(p.home).toMatchObject([{ key: "ON", orders: 2 }]);
    expect(p.abroad).toMatchObject([{ key: "US", orders: 1 }]);
    expect(placesOf([to("United States", "NY")], "US").home).toMatchObject([{ key: "NY", orders: 1 }]);
  });
});

describe("who buys, and when", () => {
  it("tells a first order from a later one", () => {
    const all = [order("2026-10-01", 10), order("2026-11-06", 30), order("2026-11-07", 20, { customer: { email: "new@example.com" } })];
    const cur = all.slice(1), { points } = salesSeries({ cur, prev: [], range, grain: "day", visitsOn: null, now: NOW });
    expect(newAndBack(all, cur, points)).toMatchObject({ fresh: 1, back: 1, freshSales: 20, backSales: 30 });
    expect(topBuyers(cur)[0]).toMatchObject({ email: "a@example.com", sales: 30 });
  });
  it("names a busy time only with enough orders to show one", () => {
    expect(busiestWords(busyTimes([order("2026-11-06", 10)]))).toBeNull();
    expect(busiestWords(busyTimes(Array.from({ length: 12 }, () => order("2026-11-06", 10))))).toMatch(/^Friday, /);
  });
  it("pairs products bought in the same order at least twice", () => {
    const both = { items: [{ id: "a", title: "Mug", price: 1, quantity: 1 }, { id: "b", title: "Bowl", price: 1, quantity: 1 }] };
    expect(boughtTogether([order("2026-11-06", 2, both), order("2026-11-07", 2, both), order("2026-11-07", 2)])).toMatchObject([{ times: 2 }]);
  });
});

describe("what the shop's counter keeps, and what it points at", () => {
  it("says nothing for a signal never recorded", () => {
    expect(checkoutInside([{ visits: 5 }])).toBeNull();
    expect(pageSpeed([{ visits: 5 }])).toBeNull();
  });
  it("names cards turned down and sold out products people still open", () => {
    const daily = [{ id: "2026-11-06", date: "2026-11-06", visits: 40, checkout: { pay: 5, declined: 3 }, unbuyableViews: { b1: 12 } }];
    const books = [{ id: "b1", title: "Small Hours", stockLevel: 0, trackStock: true }];
    const list = worthDoing(analyticsModel({ range, shift: 0, daily, orders: [], books }), books);
    expect(list[0]).toMatchObject({ key: "declined", title: "3 cards were turned down" });
    expect(list.length).toBeLessThanOrEqual(4);
    expect(worthDoing(analyticsModel({ range, shift: 0, daily: [], orders: [], books }), books)).toEqual([]);
  });
});
