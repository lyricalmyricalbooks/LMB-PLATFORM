import { describe, expect, it } from "vitest";
import { payLaterAmount, payLaterKey } from "./payLater";

describe("pay-over-time line", () => {
  it("uses the card key that matches the shop's mode, and none without Stripe", () => {
    expect(payLaterKey({ payments: { stripe: { publicKey: "pk_live_a" } } }).publishableKey).toBe("pk_live_a");
    expect(payLaterKey({ payments: { testMode: true, stripe: { testPublicKey: "pk_test_b", publicKey: "pk_live_a" } } }).publishableKey).toBe("pk_test_b");
    expect(payLaterKey({ payments: { stripe: { enabled: false, publicKey: "pk_live_a" } } }).publishableKey).toBe("");
    expect(payLaterKey({ payments: { square: { enabled: true }, stripe: { publicKey: "pk_live_a" } } }).publishableKey).toBe("");
    expect(payLaterKey({}).publishableKey).toBe("");
  });
  it("asks only about real prices in currencies Stripe's plans use", () => {
    expect(payLaterAmount(44, "cad")).toEqual({ amount: 4400, currency: "CAD" });
    expect(payLaterAmount(0, "CAD")).toBeNull();
    expect(payLaterAmount(44, "JPY")).toBeNull();
  });
});
