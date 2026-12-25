import { describe, expect, it } from "vitest";
import { againstOthers, orderFigures, ordersBetween, productTips } from "./storyFigures";
import { answerReport, ordersBehind, type Question } from "../reports/reportModel";

const order = (id: string, day: string, email: string, extra: Record<string, unknown> = {}) =>
  ({ id, paymentStatus: "paid", status: "paid", total: 50, createdAt: `${day}T15:00:00Z`, items: [{ id: "mug", title: "Mug", quantity: 2, price: 20 }], customer: { email }, ...extra }) as any;

describe("the orders behind a figure", () => {
  const all = [order("1", "2026-10-01", "ann@example.com"), order("2", "2026-11-05", "ann@example.com"), order("3", "2026-11-06", "bo@example.com", { refundedAmount: 10 })];
  it("counts what was kept, and a new customer only on their first order ever", () => {
    const f = orderFigures(all.slice(1), all);
    expect(f.orders.map((o) => o.id)).toEqual(["3", "2"]);
    expect(f.newPeople).toBe(1);
    expect(f.bought).toMatchObject([{ key: "mug", name: "Mug", count: 4 }]);
    expect(f.average).toBe(f.sold / 2);
  });
  it("leaves a free gift out of what they bought", () => {
    expect(orderFigures([order("9", "2026-11-05", "x@example.com", { items: [{ id: "g", title: "Gift", quantity: 1, promoGift: true }] })], []).bought).toEqual([]);
  });
  it("takes a note's days, both ends in, and only paid orders", () => {
    expect(ordersBetween([...all, order("4", "2026-11-05", "c@example.com", { paymentStatus: "pending", status: "pending" })], "2026-11-05", 2).map((o) => o.id)).toEqual(["2", "3"]);
  });
  it("opens a report's row on exactly the orders its figure counts", () => {
    const now = Date.parse("2026-11-11T17:00:00Z");
    const q: Question = { measure: "orders", by: "customer", period: "30d", who: "everyone" };
    for (const row of answerReport(q, all, [], now).rows) expect(ordersBehind(q, row.key, all, [], now)).toHaveLength(row.value);
    expect(ordersBehind(q, "nobody", all, [], now)).toEqual([]);
  });
});

describe("what may hold a product back", () => {
  const long = "Thrown by hand in a small studio, glazed white inside, holds a big cup of tea and goes in the dishwasher.";
  it("says only what is really missing", () => {
    expect(productTips({ photos: [{}, {}], description: long })).toEqual([]);
    expect(productTips({ photos: [{}], description: `<p>${long}</p>` }).map((t) => t.key)).toEqual(["photos"]);
    expect(productTips({ photos: [], description: "", trackInventory: true, stockLevel: 0 }).map((t) => t.key)).toEqual(["soldout", "photo", "words"]);
    expect(productTips(undefined)).toEqual([]);
  });
  it("compares only when there are enough views", () => {
    const rows = [{ value: 100, sold: 8 }, { value: 100, sold: 2 }];
    expect(againstOthers(rows[0], rows)).toBe("better than your others");
    expect(againstOthers(rows[1], rows)).toBe("less than your others");
    expect(againstOthers({ value: 5, sold: 1 }, rows)).toBeNull();
  });
});
