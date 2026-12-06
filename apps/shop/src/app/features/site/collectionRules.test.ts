import { describe, expect, it } from "vitest";
import { bookInCategory, shopCollections } from "./categoryMembership.mjs";
import { cleanRules, collectionCategoryFor, describeRules, matchesRule, matchesRules, orderCollection, ruleProblem, sortByRules } from "./collectionRules";

const now = new Date("2026-12-03T12:00:00Z");
const tee = { id: "t", title: "Tee", retailPrice: 30, salePrice: 20, isOnSale: true, stockLevel: 0, trackInventory: true, createdAt: "2026-11-30T00:00:00Z", categories: ["Clothing"], tags: ["Summer"] };
const mug = { id: "m", title: "Mug", retailPrice: 45, stockLevel: 4, trackInventory: true, createdAt: "2026-01-01T00:00:00Z", categories: ["Home"] };
const hat = { id: "h", title: "Hat", retailPrice: 10, createdAt: "2026-12-01T00:00:00Z", categories: ["Hats"], parentNote: "",
  variants: [{ id: "s", name: "S", price: 12, salePrice: 9, stockLevel: 1 }], isOnSale: true };
const cats = [{ id: "c1", name: "Clothing" }, { id: "c2", name: "Hats", parentId: "c1" }, { id: "c3", name: "Home" }];

describe("self-filling collections", () => {
  it("checks each rule", () => {
    expect(matchesRule(tee, { field: "onSale" }, [], now)).toBe(true);
    expect(matchesRule(mug, { field: "onSale" }, [], now)).toBe(false);
    expect(matchesRule(tee, { field: "newWithin", value: "30" }, [], now)).toBe(true);
    expect(matchesRule(mug, { field: "newWithin", value: "30" }, [], now)).toBe(false);
    expect(matchesRule(tee, { field: "priceUnder", value: "25" }, [], now)).toBe(true);
    expect(matchesRule(mug, { field: "priceOver", value: "40" }, [], now)).toBe(true);
    expect(matchesRule(tee, { field: "inStock" }, [], now)).toBe(false);
    expect(matchesRule(mug, { field: "inStock" }, [], now)).toBe(true);
    // A parent category holds its sub-category's products.
    expect(matchesRule(hat, { field: "category", value: "clothing" }, cats, now)).toBe(true);
    expect(matchesRule(tee, { field: "tag", value: "summer" }, [], now)).toBe(true);
    expect(matchesRule(mug, { field: "tag", value: "summer" }, [], now)).toBe(false);
  });

  it("matches every rule or any one", () => {
    const all = cleanRules({ match: "all", conditions: [{ field: "onSale" }, { field: "inStock" }] })!;
    const any = { ...all, match: "any" as const };
    expect(matchesRules(tee, all, [], now)).toBe(false);
    expect(matchesRules(tee, any, [], now)).toBe(true);
  });

  it("drops unusable rules and says what is wrong", () => {
    expect(cleanRules({ conditions: [{ field: "nope" }, { field: "priceUnder", value: "abc" }] })).toBeNull();
    expect(cleanRules({ conditions: [{ field: "tag", value: " Gifts " }], sort: "weird" })).toEqual({ match: "all", conditions: [{ field: "tag", value: "Gifts" }], sort: "newest" });
    expect(ruleProblem({ field: "newWithin", value: "0" })).toMatch(/days/);
    expect(ruleProblem({ field: "category", value: "" })).toMatch(/category/);
    expect(ruleProblem({ field: "inStock" })).toBe("");
  });

  it("orders and describes", () => {
    expect(sortByRules([mug, tee], "price_asc", now).map((b) => b.id)).toEqual(["t", "m"]);
    expect(sortByRules([mug, tee], "newest", now).map((b) => b.id)).toEqual(["t", "m"]);
    const rules = cleanRules({ match: "any", conditions: [{ field: "onSale" }, { field: "priceUnder", value: "40" }] })!;
    expect(describeRules(rules, (n) => `$${n}`)).toBe("On sale or Under $40");
  });

  it("fills a collection on the shop page from its rules, ignoring hand-picked ids", () => {
    const [col] = shopCollections([{ id: "x", name: "Under 40", productIds: ["m"], rules: { conditions: [{ field: "priceUnder", value: "40" }], sort: "price_asc" } }]);
    const asCat = collectionCategoryFor(col, cats);
    expect(bookInCategory(tee, asCat)).toBe(true);
    expect(bookInCategory(mug, asCat)).toBe(false);
    expect(orderCollection([tee, hat], asCat.collection).map((b) => b.id)).toEqual(["h", "t"]);
    // Broken rules never fall back to showing everything.
    const [broken] = shopCollections([{ id: "y", name: "Broken", rules: { conditions: [{ field: "nope" }] } }]);
    expect(bookInCategory(tee, collectionCategoryFor(broken, cats))).toBe(false);
  });
});
