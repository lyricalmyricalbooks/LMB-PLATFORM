import { describe, expect, it } from "vitest";
import { buildCustomers } from "../customerInsights";
import type { ContactMessage } from "../messageState";
import { briefOf, gapWords, happened, lastAddress, letterTo, spentByMonth, usualGap, whatTheyBuy, worthDoing } from "./customerStory";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const order = (id: string, day: string, more: any = {}) => ({
  id, orderId: id, paymentStatus: "paid", status: "shipped", fulfillmentStatus: "delivered", total: 20, createdAt: `${day}T12:00:00Z`,
  customer: { name: "Ada Moreau", email: "ada@example.com" }, items: [{ id: "mug", title: "Mug", quantity: 1 }], ...more,
});
const one = (orders: any[]) => buildCustomers(orders, NOW)[0];

describe("what a customer's page says", () => {
  it("adds up each month, refunds taken off and unpaid orders left out", () => {
    const m = spentByMonth([order("a", "2026-12-01"), order("b", "2026-12-02", { refundedAmountMinor: 500 }), order("c", "2026-12-03", { paymentStatus: "pending" }), order("d", "2025-01-01")], NOW);
    expect(m).toHaveLength(12);
    expect(m[11].orders).toBe(2);
    expect(m[11].spent).toBeLessThanOrEqual(40);
    expect(m.slice(0, 11).every((x) => x.spent === 0)).toBe(true);
  });
  it("puts a late order on the last evening in the shop's own month", () => {
    const m = spentByMonth([{ ...order("a", "2026-12-01"), createdAt: "2026-12-01T03:30:00Z" }], NOW);
    expect([m[10].key, m[10].orders, m[11].orders]).toEqual(["2026-11", 1, 0]);
  });
  it("only calls a gap usual after three orders", () => {
    expect(usualGap([order("a", "2026-11-01"), order("b", "2026-11-15")])).toBeNull();
    expect(usualGap([order("a", "2026-11-01"), order("b", "2026-11-15"), order("c", "2026-11-29")])).toBe(14);
    expect(gapWords(14)).toBe("About every 2 weeks");
  });
  it("counts what they buy without free gifts", () => {
    const buys = whatTheyBuy([order("a", "2026-11-01", { items: [{ id: "mug", title: "Mug", quantity: 2 }, { id: "pin", title: "Pin", quantity: 1, promoGift: true }] }), order("b", "2026-11-02")]);
    expect(buys.map((b) => [b.title, b.copies])).toEqual([["Mug", 3]]);
  });
  it("puts someone waiting for an answer before everything else", () => {
    const m: ContactMessage = { id: "m1", name: "Ada", email: "ada@example.com", message: "Hello?", status: "new", createdAt: "2026-12-19T10:00:00Z" as any };
    const c = one([order("a", "2026-12-01")]);
    expect(worthDoing(c, [m], { hasNote: false, now: NOW }).what).toBe("answer");
    expect(worthDoing(c, [{ ...m, status: "replied", replies: [{ at: "2026-12-19T11:00:00Z", body: "Hi" }] }], { hasNote: false, now: NOW }).what).toBe("thanks");
    expect(worthDoing(one([order("a", "2026-01-01")]), [], { hasNote: false, now: NOW }).what).toBe("back");
    expect(happened(c, [m], NOW).map((h) => h.kind)).toEqual(["message", "order"]);
  });
  it("says which of their orders this is", () => {
    const all = Array.from({ length: 12 }, (_, i) => order(`o${i + 1}`, `2026-${String(i + 1).padStart(2, "0")}-01`));
    expect(briefOf(all, all[0])).toEqual({ count: 12, spent: 240, place: "Their first order" });
    expect([1, 2, 10, 11].map((i) => briefOf(all, all[i]).place)).toEqual(["Their 2nd order", "Their 3rd order", "Their 11th order", "Their 12th order"]);
    // One not paid yet isn't counted as an order of theirs.
    expect(briefOf(all, order("x", "2026-12-02", { paymentStatus: "pending" })).place).toBe("");
  });
  it("writes the letter to them, and knows where their last parcel went", () => {
    expect(letterTo({ name: "Ada Moreau", email: "ada@example.com" }, "thanks", "Fern")).toMatch(/^mailto:ada@example\.com\?subject=/);
    expect(lastAddress([order("a", "2026-11-01", { shippingAddress: { street: "1 Main", unit: "2", city: "Halifax", state: "NS", zip: "B3H", country: "Canada" } })])).toEqual(["1 Main, 2", "Halifax NS B3H", "Canada"]);
  });
});
