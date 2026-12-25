// A shopper can only be shown a currency checkout can charge. On 24 December 2026 pounds and Australian dollars were
// shown (and started by themselves for visitors there) while checkout refused both.
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { SUPPORTED_DISPLAY_CURRENCIES, isZeroDecimalCurrency } = require("./shared/zeroDecimalCurrency");
const { COUNTRY_CURRENCIES } = require("./shared/countryPrices");
const { checkoutCurrencyOf: checkoutCurrencyIn } = require("./paymentGuards");
const { fallbackRatesFor } = require("./exchangeRates");

describe("the currencies a shopper can pay in", () => {
  it("are exactly the ones they can see, each with a rate and counted in hundredths", () => {
    for (const home of ["CAD", "USD"]) for (const code of SUPPORTED_DISPLAY_CURRENCIES) {
      expect(checkoutCurrencyIn(code, home)).toBe(code.toLowerCase());
      expect(fallbackRatesFor(home)[code.toLowerCase()]).toBeGreaterThan(0);
      expect(isZeroDecimalCurrency(code)).toBe(false);
    }
    expect(checkoutCurrencyIn("JPY", "CAD")).toBeFalsy();
    expect([...COUNTRY_CURRENCIES].sort()).toEqual([...SUPPORTED_DISPLAY_CURRENCIES].sort());
  });
});
