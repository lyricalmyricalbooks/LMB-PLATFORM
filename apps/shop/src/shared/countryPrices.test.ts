import { describe, expect, it } from "vitest";
import { cleanCountryPrice, conversionPercent, countryPriceFor, endPrice, priceBookFor, reachesYou, unitPrice, workedPrice } from "./countryPrices";

const shop = (rule: any, on = true) => ({ extras: { countries: on }, countryPrices: { USD: rule } });
const rate = 0.7313;
const paid = (home: number) => Math.round(home * rate * 100) / 100;

describe("prices by country", () => {
  it("changes nothing until the feature and the country are on, or at home", () => {
    const book = { retailPrice: 22 };
    for (const [settings, currency] of [[{}, "USD"], [shop({ on: true, percent: 5 }, false), "USD"], [shop({ on: false, percent: 5 }), "USD"], [shop({ on: true }), "EUR"], [shop({ on: true }), "CAD"], [shop({ on: true }), ""]] as const) {
      expect(priceBookFor(book, "b", settings, currency, rate, "CAD")).toBe(book);
    }
    expect(priceBookFor(book, "b", shop({ on: true, percent: 5 }), "USD", 0, "CAD")).toBe(book);
  });

  it("brings prices up to the ending, never down", () => {
    expect([endPrice(16.17, "whole"), endPrice(17, "whole"), endPrice(16.17, "99"), endPrice(16.995, "99"), endPrice(16.95, "90"), endPrice(16.174, "none"), endPrice(0.4, "whole")])
      .toEqual([17, 17, 16.99, 17.99, 17.9, 16.17, 0.4]);
    expect(workedPrice(0, rate, { percent: 5, ending: "99" })).toBe(0);
  });

  it("charges exactly the chosen price at any quantity, whatever the rate", () => {
    for (const r of [0.7313, 1.3712, 0.58, 1.1267]) for (let cents = 100; cents < 6000; cents += 137) {
      const b = priceBookFor({ retailPrice: 22 }, "b", shop({ on: true, own: { b: cents / 100 } }), "usd", r, "CAD") as any;
      for (const n of [1, 3, 20]) expect(Math.round(b.retailPrice * n * r * 100)).toBe(cents * n);
    }
  });

  it("keeps a sale's share, its old price and each size's own price", () => {
    const b: any = priceBookFor({ retailPrice: 20, salePrice: 15, priceHistory: [{ price: 20, at: "x" }], variants: [{ id: "s", price: 20, salePrice: 15 }, { id: "l", price: 30 }, { id: "free", price: 0 }, { id: "none" }] },
      "b", shop({ on: true, percent: 10, ending: "whole", own: { b: 18, "b:l": 25.5 } }), "USD", rate, "CAD");
    expect([paid(b.retailPrice), paid(b.salePrice), paid(b.priceHistory[0].price)]).toEqual([18, 14, 18]);
    expect(b.variants.map((v: any) => v.price && paid(v.price))).toEqual([17, 25.5, 0, undefined]);
    expect(paid(b.variants[0].salePrice)).toBe(13);
    expect(b.pricedFor).toEqual({ currency: "USD", rate });
  });

  it("keeps a sale a sale when the ending would swallow it", () => {
    const b: any = priceBookFor({ retailPrice: 20, salePrice: 19.5 }, "b", shop({ on: true, ending: "whole" }), "USD", rate, "CAD");
    expect(b.salePrice).toBeLessThan(b.retailPrice);
  });

  it("leaves gift cards and choose-your-price products alone, and gives a price by weight no ending", () => {
    const on = shop({ on: true, percent: 10, ending: "whole" });
    for (const book of [{ retailPrice: 25, productType: "giftCard" }, { retailPrice: 5, payWhatYouWant: true }]) expect(priceBookFor(book, "b", on, "USD", rate, "CAD")).toBe(book);
    expect((priceBookFor({ retailPrice: 0.5, amount: { unit: "g", step: 10, min: 10 } }, "b", on, "USD", rate, "CAD") as any).retailPrice).toBe(0.55);
  });

  it("cleans what was saved", () => {
    expect(cleanCountryPrice({ on: true, percent: 900, ending: "77", own: { a: "4.505", b: -1, c: "x" } })).toEqual({ on: true, percent: 100, ending: "none", own: { a: 4.51 } });
    expect(countryPriceFor(shop({ on: true, percent: "7" }), "usd", "CAD")?.percent).toBe(7);
  });

  it("says what a sale brings in after changing the money", () => {
    expect(conversionPercent("CAD")).toBe(2);
    expect(conversionPercent("USD")).toBe(1);
    expect(reachesYou(17, 0.72, "CAD")).toBe(23.14);
    expect(unitPrice(1.23456, { pricedFor: {} })).toBe(1.2346);
    expect(unitPrice(1.23456, {})).toBe(1.23);
  });
});
