import { describe, expect, it } from "vitest";
import { nextUp, onTheWay, orderContents, orderProgress, ordersByDay } from "./orderBoard";
import { addressKey, packingKey } from "./fulfillment";

const NOW = Date.parse("2026-12-23T15:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const order = (extra: any = {}) => {
  const address = { street: "1 Example St", city: "Toronto", state: "ON", zip: "M5V 1A1", country: "Canada" };
  const o: any = { id: "a", paymentStatus: "paid", status: "paid", createdAt: ago(2), items: [{ id: "mug", title: "Mug", quantity: 1 }], customer: { name: "Ada Example", address }, ...extra };
  return { ...o, operations: { addressReviewed: addressKey(o), ...(extra.operations || {}) } };
};
const packed = (extra: any = {}) => { const o = order(extra); return { ...o, operations: { ...o.operations, packed: packingKey(o) } }; };

describe("the Orders page's tiles and steps", () => {
  it("counts the steps an order has been through and says what is next", () => {
    expect(orderProgress(order())).toEqual({ step: 1, text: "Ready to pack", strong: true });
    expect(orderProgress(packed())).toMatchObject({ step: 2, text: "Packed, needs a label" });
    expect(orderProgress({ ...packed(), labelUrl: "https://example.com/l.pdf" }).text).toBe("Has a label, hand it over");
    expect(orderProgress(order({ operations: { addressReviewed: "" } }))).toMatchObject({ step: 1, warn: true, strong: true });
    expect(orderProgress(order({ paymentStatus: "refunded" }))).toEqual({ step: 0, text: "Refunded" });
    expect(orderProgress(order({ status: "shipped", fulfillmentStatus: "shipped", shippedAt: ago(1) })).step).toBe(3);
    expect(orderProgress(order({ status: "shipped", fulfillmentStatus: "delivered", deliveredAt: ago(1) })).step).toBe(4);
  });

  it("opens the first order in the queue, and nothing when all are sent", () => {
    expect(nextUp([order({ id: "new", createdAt: ago(0) }), order({ id: "old", createdAt: ago(3) })], false, NOW)).toMatchObject({ order: { id: "old" }, button: "Pack this order", waited: "Waiting 3 days" });
    expect(nextUp([order({ isTest: true })], false, NOW)).toBeNull();
    expect(nextUp([], false, NOW)).toBeNull();
  });

  it("names what is in an order, promo gifts left out", () => {
    expect(orderContents({ items: [{ title: "Mug", quantity: 2 }, { title: "Tea", quantity: 1 }, { title: "Sticker", promoGift: true }] })).toBe("2 × Mug, Tea");
    expect(orderContents({ items: [{ title: "Mug" }, { title: "Tea" }, { title: "Jam" }] })).toBe("Mug and 2 more");
  });

  it("counts paid orders on each of the last seven days", () => {
    const week = ordersByDay([order({ createdAt: ago(0) }), order({ createdAt: ago(0) }), order({ createdAt: ago(6) }), order({ createdAt: ago(9) }), order({ createdAt: ago(1), paymentStatus: "unpaid" })], false, NOW);
    expect(week.map((d) => d.count)).toEqual([1, 0, 0, 0, 0, 0, 2]);
  });

  it("lists parcels on their way, the longest out first, and marks a late one", () => {
    const sent = (id: string, days: number) => order({ id, status: "shipped", fulfillmentStatus: "shipped", shippedAt: ago(days) });
    const out = onTheWay([sent("b", 2), sent("c", 20), order({ id: "d" })], false, NOW);
    expect(out.map((p) => [p.order.id, p.note, p.late])).toEqual([["c", "Sent 20 days ago, check on it", true], ["b", "Sent 2 days ago", false]]);
  });
});
