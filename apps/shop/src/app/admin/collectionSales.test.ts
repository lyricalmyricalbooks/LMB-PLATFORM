import { describe, expect, it } from "vitest";
import { inNoCollection, putInOrder, soldFrom, soldLately } from "./collectionSales";
import type { ShopCollection } from "./collections";

const col = (more: Partial<ShopCollection>): ShopCollection => ({ id: "c", name: "C", slug: "c", description: "", photoUrl: "", seoTitle: "", seoDescription: "", productIds: [], hidden: false, rules: null, ...more });
const book = (id: string, more: any = {}) => ({ id, title: id, status: "published", listPrice: 20, stockLevel: 5, createdAt: "2026-01-01T00:00:00Z", ...more });
const order = (day: string, items: any[], more: any = {}) => ({ id: day, createdAt: `${day}T16:00:00Z`, paymentStatus: "paid", items, ...more });

const books = [book("a"), book("b", { stockLevel: 0, createdAt: "2026-06-01T00:00:00Z" }), book("c"), book("d", { status: "draft" })];
const sold = soldLately([
  order("2026-12-01", [{ id: "a", quantity: 1 }, { id: "b", quantity: 3 }, { id: "c", quantity: 9, promoGift: true }]),
  order("2026-12-02", [{ id: "a", quantity: 5 }], { paymentStatus: "unpaid" }),
  order("2026-08-01", [{ id: "a", quantity: 5 }]),
], "2026-12-10");

describe("what sells from collections", () => {
  it("counts paid copies of the last 90 days, never gifts", () => expect([...sold]).toEqual([["a", 1], ["b", 3]]));
  it("sums a collection's published products", () => expect(soldFrom(col({ productIds: ["a", "b", "d"] }), books, [], sold)).toBe(4));
  it("finds products no open collection holds, best sellers first", () => {
    expect(inNoCollection([col({ productIds: ["c"] })], books, [], sold).map((b) => b.id)).toEqual(["b", "a"]);
    expect(inNoCollection([col({ productIds: ["a", "b", "c"], hidden: true })], books, [], sold)).toHaveLength(3);
  });
  it("puts a shelf in order and keeps the owner's order for ties", () => {
    expect(putInOrder(["c", "a", "b"], "best", books, sold)).toEqual(["b", "a", "c"]);
    expect(putInOrder(["c", "a", "b"], "newest", books, sold)).toEqual(["b", "c", "a"]);
    expect(putInOrder(["b", "c", "a"], "soldOutLast", books, sold)).toEqual(["c", "a", "b"]);
  });
});
