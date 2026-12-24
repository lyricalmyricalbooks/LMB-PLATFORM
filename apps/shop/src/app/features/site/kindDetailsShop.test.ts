// Products round two, step 3: the details a product's owner set reach the shop's filters, search and Google feed.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyCatalogControls, matchesOptions, optionFiltersIn } from "./CatalogControls";
import { matchesSearch } from "./bookSearch";
import { detailAttributes, kindCategoryFrom, merchantFeedItems, merchantFeedXml } from "./merchantFeed.mjs";

const linen = { id: "a", title: "Work shirt", slug: "work-shirt", kind: "clothing", retailPrice: 60, stockLevel: 3, photoUrl: "https://x.example/a.jpg",
  standardKind: { id: "aa-1-13-7", path: "Apparel & Accessories > Clothing > Clothing Tops > Shirts" },
  kindFacets: { fabric: { name: "Fabric", values: [["linen", "Linen"]] }, pattern: { name: "Pattern", values: [["~", "Moth print"]] },
    "target-gender": { name: "Target gender", values: [["female", "Female"]] }, "age-group": { name: "Age group", values: [["kids", "Kids"]] } } };
const cotton = { id: "b", title: "Tee", slug: "tee", kind: "clothing", retailPrice: 30, stockLevel: 3,
  kindFacets: { fabric: { name: "Fabric", values: [["cotton", "Cotton"]] }, color: { name: "Colour", values: [["navy", "Ink"]] } },
  options: [{ name: "Colour", values: ["Black", "White"] }] };

describe("filters from details", () => {
  it("adds a row per detail and joins colour to the colour row", () => {
    const filters = optionFiltersIn([linen, cotton]);
    expect(filters.find((f) => f.key === "d-fabric")?.values.map((v) => v.label)).toEqual(["Linen", "Cotton"]);
    expect(filters.find((f) => f.key === "colour")?.values.map((v) => v.label)).toEqual(["Black", "White", "Blue"]);
    expect(filters.find((f) => f.key === "d-pattern")).toBeUndefined(); // one value only
  });
  it("keeps products with a picked detail", () => {
    expect(matchesOptions(linen, { "d-fabric": ["linen"] })).toBe(true);
    expect(matchesOptions(cotton, { "d-fabric": ["linen"] })).toBe(false);
    expect(matchesOptions(cotton, { colour: ["blue"] })).toBe(true);
    expect(applyCatalogControls([linen, cotton], "", "featured" as any, false, [0, Infinity], [], false, false, { "d-fabric": ["cotton"] }).map((b: any) => b.id)).toEqual(["b"]);
  });
  it("finds products by a detail in search", () => {
    expect(matchesSearch(linen, "linen")).toBe(true);
    expect(matchesSearch(cotton, "moth print")).toBe(false);
  });
});

describe("Google from details", () => {
  const google = JSON.parse(readFileSync(join(__dirname, "..", "..", "..", "..", "public", "product-kinds", "google.json"), "utf8"));
  it("maps a kind to Google's category, walking up", () => {
    const of = kindCategoryFrom(google);
    expect(of("aa")).toBe("166");
    expect(of("aa-1-13-7")).toMatch(/^\d+$/);
    expect(of("aa-1-13-7-999")).toBe(of("aa-1-13-7"));
    expect(of("")).toBe("");
    expect(kindCategoryFrom(null)("aa")).toBe("");
  });
  it("sends the details' material, pattern, gender and age group", () => {
    expect(detailAttributes(linen)).toEqual({ color: "", material: "Linen", pattern: "Moth print", gender: "female", ageGroup: "kids" });
    const { items } = merchantFeedItems("https://shop.example", [linen], { kindCategory: kindCategoryFrom(google) });
    expect(items[0]).toMatchObject({ material: "Linen", pattern: "Moth print", gender: "female", ageGroup: "kids", googleCategory: kindCategoryFrom(google)("aa-1-13-7") });
    expect(merchantFeedXml("https://shop.example", items)).toContain("<g:pattern>Moth print</g:pattern>");
  });
});
