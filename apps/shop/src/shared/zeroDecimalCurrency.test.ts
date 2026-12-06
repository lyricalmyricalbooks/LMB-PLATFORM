import { describe, it, expect } from "vitest";
import {
  isZeroDecimalCurrency,
  toStripeMinorUnits,
  formatCurrencyAmount,
  SUPPORTED_DISPLAY_CURRENCIES,
} from "./zeroDecimalCurrency";

describe("zeroDecimalCurrency", () => {
  it("recognizes JPY as zero-decimal and keeps CAD/USD/EUR/GBP/AUD 2-decimal", () => {
    expect(isZeroDecimalCurrency("JPY")).toBe(true);
    expect(isZeroDecimalCurrency("jpy")).toBe(true);
    for (const c of SUPPORTED_DISPLAY_CURRENCIES.filter((x) => x !== "JPY")) {
      expect(isZeroDecimalCurrency(c)).toBe(false);
    }
  });

  it("converts to Stripe minor units and formats amounts properly", () => {
    expect(toStripeMinorUnits(2200, "JPY")).toBe(2200);
    expect(toStripeMinorUnits(22.5, "CAD")).toBe(2250);
    expect(formatCurrencyAmount(2200.4, "JPY")).toBe("2200");
    expect(formatCurrencyAmount(22.5, "GBP")).toBe("22.50");
  });
});
