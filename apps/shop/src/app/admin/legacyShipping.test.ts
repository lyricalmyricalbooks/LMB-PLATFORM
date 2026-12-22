import { describe, expect, it } from "vitest";
import { legacyZone } from "./legacyShipping";

describe("a shipping profile from before zones", () => {
  it("keeps a flat everywhere-else price, with nothing Firestore would refuse", () => {
    const zone = legacyZone({ name: "Everywhere else", countries: [], continents: [], restOfWorld: true, base: 15, additional: 3, freeThreshold: 0 });
    expect(zone).toMatchObject({ name: "Everywhere else", region: "Everywhere else", countries: [], restOfWorld: true });
    expect(zone.rates).toMatchObject([{ base: 15, additional: 3, maxPrice: null }]);
    expect(Object.values(zone).includes(undefined as never)).toBe(false);
  });

  it("turns a named country and a free-shipping threshold into two prices", () => {
    const zone = legacyZone({ region: "Canada", base: 10, freeThreshold: 50 });
    expect(zone.countries).toEqual(["CA"]);
    expect(zone.rates.map((r) => [r.name, r.minPrice, r.maxPrice])).toEqual([["Standard Shipping", null, 50], ["Free Shipping", 50, null]]);
  });
});
