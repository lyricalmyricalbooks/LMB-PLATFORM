import { describe, expect, it } from "vitest";
import { mostCopies, pickedMinor, refundPlanOf, taxShareMinor } from "./refundWindow";

const order = { total: 113, subtotal: 90, shipping: 10, tax: 13, paymentStatus: "paid",
  items: [{ title: "Mug", price: 30, quantity: 2 }, { title: "Print", price: 30, quantity: 1 }, { title: "Pattern", price: 0, quantity: 1, format: "digital", isDigital: true }] };

describe("the Refund window's sums", () => {
  it("adds the tax share and the shipping only when asked", () => {
    expect(pickedMinor(order, { 0: 1 }, false, false)).toBe(3000);
    expect(taxShareMinor(order, 3000)).toBe(390);
    expect(pickedMinor(order, { 0: 1 }, true, false)).toBe(3390);
    expect(pickedMinor(order, { 0: 1 }, true, true)).toBe(4520);
    expect(pickedMinor(order, {}, true, true)).toBe(0);
  });

  it("never asks for more than is left", () => {
    expect(pickedMinor({ ...order, refundedAmountMinor: 10000 }, { 0: 2 }, true, true)).toBe(1300);
  });

  it("scales to the currency they paid in", () => {
    const usd = { ...order, expectedAmountMinor: 8475, expectedCurrency: "USD" };
    expect(pickedMinor(usd, { 0: 1 }, false, false)).toBe(2250);
    expect(refundPlanOf(usd, "all", false, {}, "")).toMatchObject({ minor: 8475, currency: "USD" });
  });

  it("tells a part of the money from everything, which cancels the order", () => {
    expect(refundPlanOf(order, "all", false, {}, "")).toEqual({ partial: false, minor: 11300, currency: "CAD", error: "" });
    expect(refundPlanOf(order, "amount", false, {}, "12.50")).toMatchObject({ partial: true, minor: 1250, error: "" });
    expect(refundPlanOf(order, "amount", false, {}, "113")).toMatchObject({ partial: false, minor: 11300, error: "" });
    // A blank box is never a full refund: that is its own choice now.
    for (const how of ["amount", "items"] as const) expect(refundPlanOf(order, how, false, { 0: 1 }, "").error).not.toBe("");
    expect(refundPlanOf(order, "amount", false, {}, "200").error).toContain("At most");
    expect(refundPlanOf(order, "items", false, {}, "10").error).toContain("Tick");
  });

  it("won't cancel the whole order while taking items off", () => {
    expect(refundPlanOf(order, "items", true, { 0: 2 }, "113").error).toContain("cancels the whole order");
    expect(refundPlanOf(order, "items", true, { 0: 1 }, "30")).toMatchObject({ partial: true, minor: 3000, error: "" });
  });

  it("offers only the copies that can still go back", () => {
    const some = { ...order, partialRestockedItems: [{ index: 0, quantity: 1 }] };
    expect(mostCopies(some, 0, false)).toBe(1);
    expect(mostCopies(some, 0, true)).toBe(1);
  });
});
