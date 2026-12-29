import { describe, expect, it } from "vitest";
import { inShopUnit, presetsInShopUnit, startingBox } from "./parcelUnits";

describe("parcel sizes in the shop's own unit", () => {
  it("turns a size saved in inches, or with no unit, into centimetres", () => {
    expect(inShopUnit({ length: "10", width: "8", height: "2", distance_unit: "in" }, "cm")).toEqual({ length: "25.4", width: "20.3", height: "5.1", distance_unit: "cm" });
    expect(inShopUnit({ length: "12" }, "cm")).toEqual({ length: "30.5", distance_unit: "cm" });
  });
  it("never converts twice", () => {
    const once = inShopUnit({ length: "10", width: "8", height: "2", distance_unit: "in" }, "cm");
    expect(inShopUnit(once, "cm")).toEqual(once);
  });
  it("leaves an American shop's inches alone and turns centimetres back", () => {
    expect(inShopUnit({ length: "10", distance_unit: "in" }, "in")).toEqual({ length: "10", distance_unit: "in" });
    expect(inShopUnit({ length: "25.4", distance_unit: "cm" }, "in")).toEqual({ length: "10", distance_unit: "in" });
  });
  it("keeps names and weights, and an empty size stays empty", () => {
    expect(presetsInShopUnit([{ name: "Mailer", parcel: { length: "", weight: "200", mass_unit: "g" } }], "cm")).toEqual([{ name: "Mailer", parcel: { length: "", weight: "200", mass_unit: "g", distance_unit: "cm" } }]);
    expect(presetsInShopUnit(null)).toEqual([]);
  });
  it("starts each country from a whole number", () => {
    expect(startingBox("cm")).toEqual({ length: "25", width: "20", height: "5", distance_unit: "cm" });
    expect(startingBox("in")).toEqual({ length: "10", width: "8", height: "2", distance_unit: "in" });
  });
});
