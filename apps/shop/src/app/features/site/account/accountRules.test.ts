import { describe, expect, test } from "vitest";
import { getCopy } from "../storeCopy";
import { accountView, expectedDay, firstName, orderDayLine, orderTitle, showsProgress, stepKey, stepKeys, type Copy } from "./accountRules";
import { sampleOrders } from "./accountPreview";

const copy: Copy = (key, vars) => getCopy({}, key, vars);
const now = new Date("2026-12-24T12:00:00Z");
const paid = { paymentStatus: "paid", createdAt: "2026-12-19T12:00:00Z", items: [{ title: "Teapot", quantity: 1 }] };

describe("the customer account's rules", () => {
  test("each address opens its page and anything unknown opens the first one", () => {
    expect(accountView("/account")).toEqual({ view: "home" });
    expect(accountView("/account/orders")).toEqual({ view: "orders" });
    expect(accountView("/shop/account/orders/AB%201")).toEqual({ view: "order", orderId: "AB 1" });
    expect(accountView("/account/orders/%E0%A4%A").view).toBe("orders");
    expect(accountView("/account/bookings/").view).toBe("bookings");
    expect(accountView("/account/nothing")).toEqual({ view: "home" });
  });
  test("an order is called by what was in it", () => {
    expect(orderTitle({ items: [{ title: "Teapot", quantity: 1 }, { title: "Mug", quantity: 2 }] }, copy)).toBe("Teapot, 2 × Mug");
    expect(orderTitle({ items: [{ title: "A" }, { title: "B" }, { title: "C" }, { title: "D" }] }, copy)).toBe("A, B and 2 more");
    expect(orderTitle({ orderId: "77", items: [] }, copy)).toBe("Order 77");
  });
  test("a day is only claimed when it was recorded", () => {
    expect(orderDayLine({ ...paid, fulfillmentStatus: "delivered", deliveredAt: "2026-12-22T12:00:00Z" }, copy, now)).toBe("Delivered December 22");
    expect(orderDayLine({ ...paid, fulfillmentStatus: "delivered" }, copy, now)).toBe("Ordered December 19");
    expect(orderDayLine({ ...paid, createdAt: "nonsense" }, copy, now)).toBe("");
  });
  test("the expected day counts working days and never shows a date that has passed", () => {
    const away = { ...paid, fulfillmentStatus: "shipped", shippedAt: "2026-12-21T12:00:00Z", shippingEstimate: { days: "3-6" } };
    expect(expectedDay(away, now)).toBe("Tuesday, December 29");
    expect(expectedDay(away, new Date("2027-01-05T12:00:00Z"))).toBe("");
    expect(expectedDay({ ...away, shippingEstimate: null }, now)).toBe("");
    expect(expectedDay({ ...away, paymentStatus: "refunded" }, now)).toBe("");
  });
  test("progress is for paid orders still on their way, in the words of how they travel", () => {
    expect(showsProgress(paid)).toBe(true);
    expect(showsProgress({ ...paid, paymentStatus: "unpaid" })).toBe(false);
    expect(showsProgress({ ...paid, fulfillmentStatus: "delivered" })).toBe(false);
    expect(showsProgress({ ...paid, status: "completed" })).toBe(false);
    expect(stepKeys({ fulfillmentSelection: { method: "pickup" } })[3]).toBe("trackCollected");
    expect(stepKey("accountStepPacking", 1, 1)).toBe("accountStepPacking");
    expect(stepKey("accountStepPacking", 1, 2)).toBe("accountStepPacked");
  });
  test("the greeting uses a first name or nothing", () => {
    expect(firstName({ name: " Maya Lindqvist " }, null)).toBe("Maya");
    expect(firstName(null, { displayName: "" })).toBe("");
  });
  test("the designer's sample orders are made from the shop's own products", () => {
    const orders = sampleOrders([{ id: "a", title: "Teapot", price: 40, photos: [{ url: "a.jpg" }] }, { id: "b", title: "Mug", price: 12, photos: [{ url: "b.jpg" }] }]);
    expect(orders.length).toBeGreaterThan(0);
    expect(orders.flatMap((o: any) => o.items.map((i: any) => i.itemId ?? i.id)).every((id: string) => ["a", "b"].includes(id))).toBe(true);
    expect(sampleOrders([])).toEqual([]);
  });
});
