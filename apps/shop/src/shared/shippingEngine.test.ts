import { describe, expect, it } from "vitest";
import { daysOnly, parseWeightGrams, quoteShipping } from "./shippingEngine";

describe("daysOnly", () => {
  it("keeps the number and drops the word every page adds itself", () => {
    expect(["3–5", "3–5 days", "2 business days", " 1 day ", "4-6 Days."].map(daysOnly)).toEqual(["3–5", "3–5", "2", "1", "4-6"]);
  });
  it("leaves other words alone, and nothing as nothing", () => {
    expect(["Same day", "Next week", "", null, undefined].map(daysOnly)).toEqual(["Same day", "Next week", "", "", ""]);
  });
});

describe("a bag with two profiles in it", () => {
  const rate = (name: string, base: number, additional = 0, more = {}) => ({ id: name, name, type: "flat", enabled: true, base, additional, ...more });
  const canada = (...rates: any[]) => [{ id: "ca", name: "Canada", countries: ["CA"], rates }];
  const usual = (...more: any[]) => ({ id: "general-profile", zones: canada(rate("Standard", 9, 4), ...more) });
  const other = (...rates: any[]) => ({ id: "other", zones: canada(...rates) });
  const small = { price: 10, quantity: 1 }, big = { price: 120, quantity: 1, shippingProfileId: "other" };
  const pay = (items: any[], profiles: any[]) => quoteShipping(items, { country: "Canada", state: "ON" }, profiles).map((q) => [q.name, q.price]);

  it("never shows a price beside the words Free delivery", () => {
    const profiles = [usual(), other(rate("Free delivery", 0, 0, { type: "free" }))];
    expect(pay([big], profiles)).toEqual([["Free delivery", 0]]);
    expect(pay([small, big], profiles)).toEqual([["Standard", 9]]);
    // The usual goods earned free delivery and the other thing didn't: what it costs alone, under its own name.
    expect(pay([{ price: 110, quantity: 1 }, big], [usual(rate("Free delivery", 0, 0, { type: "free", minPrice: 100 })), other(rate("Standard", 18, 8))])).toEqual([["Standard", 18]]);
  });
  it("isn't dearer because something in it earned free delivery", () => {
    expect(pay([small, big], [usual(), other(rate("Standard", 18, 8, { freeOver: 100 }))])).toEqual(pay([small], [usual()]));
  });
});

describe("a typed weight", () => {
  it("is whole grams, so a parcel at a limit is inside it", () => {
    for (let i = 1; i <= 3000; i++) expect(parseWeightGrams(`${(i / 100).toFixed(2)} kg`)).toBe(i * 10);
    expect([parseWeightGrams("2 lb"), parseWeightGrams("0.5 g"), parseWeightGrams("0.1 oz")]).toEqual([907, 0.5, 2.83]);
  });
});
