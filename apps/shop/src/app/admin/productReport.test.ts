import { describe, expect, it } from "vitest";
import { isCountedSale, notSoldIn, productReport } from "./productReport";

const now = Date.parse("2026-12-03T12:00:00Z");
const daysAgo = (n: number) => new Date(now - n * 86_400_000).toISOString();
const tee = { id: "tee", title: "Tee", status: "published", createdAt: daysAgo(200), variants: [{ id: "s", name: "S" }, { id: "m", name: "M" }] };
const order = (age: number, items: any[], extra: any = {}) => ({ paymentStatus: "paid", createdAt: daysAgo(age), items, ...extra });

describe("product report", () => {
  it("counts only real paid orders", () => {
    expect(isCountedSale(order(1, []))).toBe(true);
    expect(isCountedSale(order(1, [], { isTest: true }))).toBe(false);
    expect(isCountedSale(order(1, [], { practice: true }))).toBe(false);
    expect(isCountedSale(order(1, [], { sandboxPayment: true }))).toBe(false);
    expect(isCountedSale(order(1, [], { paymentStatus: "unpaid" }))).toBe(false);
  });

  it("adds up sold, money and sizes in the window, and views and adds from the daily counts", () => {
    const orders = [
      order(3, [{ id: "tee", variantId: "s", quantity: 2, price: 20 }, { id: "mug", quantity: 1, price: 9 }]),
      order(10, [{ id: "tee", variantId: "m", quantity: 1, price: 20 }, { id: "tee", variantId: "s", quantity: 1, price: 18 }]),
      order(120, [{ id: "tee", variantId: "m", quantity: 5, price: 20 }]),
      order(2, [{ id: "tee", variantId: "m", quantity: 9, price: 20 }], { isTest: true }),
    ];
    const traffic = [{ date: daysAgo(100).slice(0, 10), bookViews: { tee: 50 } }, { date: daysAgo(4).slice(0, 10), bookViews: { tee: 12 }, bookAdds: { tee: 3 } }];
    const r = productReport(tee, orders, traffic, { now });
    expect(r).toMatchObject({ views: 12, adds: 3, sold: 4, money: 78, orders: 2, lastSaleDays: 3 });
    expect(r.sizes).toEqual([{ variantId: "s", name: "S", sold: 3, money: 58 }, { variantId: "m", name: "M", sold: 1, money: 20 }]);
  });

  it("never draws a zero for visits it has no record of", () => {
    expect(productReport(tee, [], null, { now })).toMatchObject({ views: null, adds: null, sold: 0, lastSaleDays: null });
    expect(productReport(tee, [], [], { now }).views).toBeNull();
  });

  it("lists live products with no sale in 90 days, oldest wait first", () => {
    const books = [tee, { id: "mug", status: "published", createdAt: daysAgo(300) }, { id: "new", status: "published", createdAt: daysAgo(5) },
      { id: "draft", status: "draft", createdAt: daysAgo(300) }, { id: "soon", comingSoon: true, createdAt: daysAgo(300) }, { id: "never", createdAt: daysAgo(400) }];
    const orders = [order(120, [{ id: "tee", quantity: 1, price: 20 }]), order(10, [{ id: "mug", quantity: 1, price: 9 }])];
    expect(notSoldIn(books, orders, { now })).toEqual([{ id: "never", lastSaleDays: null }, { id: "tee", lastSaleDays: 120 }]);
  });
});
