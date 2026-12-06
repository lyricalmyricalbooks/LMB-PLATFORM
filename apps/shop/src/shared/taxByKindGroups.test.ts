// Tax follows the kind (products round two, step 4).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { KIND_TAX_GROUPS, kindTaxGroup, productTaxGroup, taxGroupOf } from "./taxByKind";

describe("tax groups from the product kind", () => {
  it("names only kinds in the list", () => {
    const ids = new Set((JSON.parse(readFileSync(join(__dirname, "..", "..", "public", "product-kinds", "kinds.en.json"), "utf8")).kinds as [string, string][]).map(([id]) => id));
    for (const id of Object.keys(KIND_TAX_GROUPS)) expect(ids.has(id), id).toBe(true);
  });

  it("suggests a group from the kind, the longest match first", () => {
    expect(kindTaxGroup({ standardKind: { id: "me-1-3", path: "x" } })).toBe("books");
    expect(kindTaxGroup({ standardKind: { id: "me-1-2", path: "x" } })).toBe("digital");
    expect(kindTaxGroup({ standardKind: { id: "fb-2-1-4", path: "x" } })).toBe("grocery");
    expect(kindTaxGroup({ standardKind: { id: "fb-1-1", path: "x" } })).toBeNull();
    expect(kindTaxGroup({ standardKind: { id: "aa-1-25-3", path: "x" } })).toBe("kids-clothing");
    expect(kindTaxGroup({ standardKind: { id: "hg-11", path: "x" } })).toBeNull();
    expect(kindTaxGroup({})).toBeNull();
  });

  it("counts clothing for children by its age group detail", () => {
    const tee = { standardKind: { id: "aa-1-13-8", path: "x" } };
    expect(kindTaxGroup(tee)).toBeNull();
    expect(kindTaxGroup({ ...tee, kindFacets: { "age-group": { name: "Age group", values: [["toddlers", "Toddlers"]] } } })).toBe("kids-clothing");
    expect(kindTaxGroup({ ...tee, kindFacets: { "age-group": { name: "Age group", values: [["adults", "Adults"]] } } })).toBeNull();
  });

  it("puts the owner's pick first, then the type, then the kind", () => {
    const coffee = { typeId: "coffee", standardKind: { id: "hg-11", path: "x" } };
    expect(taxGroupOf(coffee)).toEqual({ group: "grocery", from: "type" });
    expect(taxGroupOf({ kind: "other", standardKind: { id: "fb-2", path: "x" } })).toEqual({ group: "grocery", from: "kind" });
    expect(taxGroupOf({ ...coffee, taxGroup: "none" })).toEqual({ group: null, from: "own" });
    expect(taxGroupOf({ ...coffee, taxGroup: "books" })).toEqual({ group: "books", from: "own" });
    expect(taxGroupOf({ ...coffee, taxGroup: "nonsense" })).toEqual({ group: "grocery", from: "type" });
    expect(productTaxGroup({ kind: "other", standardKind: { id: "fb-2", path: "x" } })).toBe("group:grocery");
    expect(productTaxGroup({ standardKind: { id: "me-1-3", path: "x" } })).toBe("group:books");
    expect(productTaxGroup({ kind: "other" })).toBe("");
  });
});
