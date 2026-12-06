import { describe, expect, it } from "vitest";
import { isTaxRegistered, shouldUseStripeAutomaticTax, taxModeOf } from "./taxMode";

describe("taxMode", () => {
  it("defaults existing shops to registered presets mode", () => {
    expect(isTaxRegistered({})).toBe(true);
    expect(taxModeOf({})).toBe("presets");
    expect(shouldUseStripeAutomaticTax({})).toBe(false);
  });

  it("respects unregistered gate and opt-in automatic tax", () => {
    expect(isTaxRegistered({ taxes: { registered: false } })).toBe(false);
    expect(shouldUseStripeAutomaticTax({ taxes: { registered: false, taxMode: "stripe_tax" } })).toBe(false);
    expect(shouldUseStripeAutomaticTax({ taxes: { registered: true, taxMode: "stripe_tax" } })).toBe(true);
  });
});
