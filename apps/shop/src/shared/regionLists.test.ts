import { describe, expect, it } from "vitest";
import { regionNoun, regionsFor, REGION_LIST_COUNTRIES } from "./postalRegion";
import { matchShippingZone, regionCode, regionList } from "./shippingZones";

// Shopify-style state, province, prefecture and county lists (5 December 2026).
describe("fixed region lists", () => {
  it("has a list for each Shopify country we added, by name or code", () => {
    for (const cc of ["CA", "US", "AU", "NZ", "MX", "BR", "IN", "JP", "IE", "ZA", "AE"]) expect(REGION_LIST_COUNTRIES).toContain(cc);
    expect(regionsFor("Australia")?.length).toBe(8);
    expect(regionsFor("jp")?.length).toBe(47);
    expect(regionsFor("Mexico")?.length).toBe(32);
    expect(regionsFor("France")).toBeNull();
  });
  it("never repeats a code or a name inside one country", () => {
    for (const cc of REGION_LIST_COUNTRIES) {
      const list = regionList(cc);
      expect(new Set(list.map(([c]) => c)).size).toBe(list.length);
      expect(new Set(list.map(([, n]) => n)).size).toBe(list.length);
    }
  });
  it("reads a typed or picked region and matches the zone that names it", () => {
    expect(regionCode("Australia", "Victoria")).toBe("AU-VIC");
    expect(regionCode("JP", "JP-13")).toBe("JP-13");
    const zones = [{ id: "au", region: "Australia", base: 10, additional: 0, countries: ["AU"] }, { id: "wa", region: "WA", base: 20, additional: 0, regions: ["AU-WA"] }];
    expect(matchShippingZone("Australia", zones, "Western Australia")?.id).toBe("wa");
    expect(matchShippingZone("Australia", zones, "Victoria")?.id).toBe("au");
  });
  it("names a part the way the country does", () => {
    expect(regionNoun("Japan")).toBe("prefecture");
    expect(regionNoun("IE", true)).toBe("counties");
    expect(regionNoun("France")).toBe("region");
  });
});
