import { describe, expect, it } from "vitest";
import { discountCovers } from "./discountCovers";
import { computeDiscountAmount, DiscountProblem } from "./discountMath";
import { discountedLineValues } from "./taxByKind";
import { discountedPhysicalSubtotal } from "./localFulfillment";
// The server's generated copies must agree with the shop's.
import { createRequire } from "node:module";
const load = createRequire(import.meta.url);
const serverMath = load("../../functions/shared/discountMath.js");
const serverCovers = load("../../functions/shared/discountCovers.js");

const books: Record<string, any> = {
  tee: { categories: ["Clothing"], tags: ["Summer", "staff pick"] },
  mug: { categories: ["Home"], tags: ["winter"] },
  hat: { categories: ["Clothing"] },
};
const bag = [{ id: "tee", price: 30, quantity: 1 }, { id: "mug", price: 20, quantity: 2 }, { id: "hat", price: 10, quantity: 1 }];
const summer = { type: "percentage", value: 50, appliesTo: "tags", selectedTags: [" summer "] };

describe("a discount aimed at a tag", () => {
  it("covers products carrying the tag, whatever its case or spaces", () => {
    expect(discountCovers(summer, "tee", books.tee)).toBe(true);
    expect(discountCovers(summer, "mug", books.mug)).toBe(false);
    expect(discountCovers(summer, "hat", books.hat)).toBe(false);
    expect(discountCovers({ appliesTo: "tags", selectedTags: [] }, "tee", books.tee)).toBe(false);
    expect(serverCovers.discountCovers(summer, "tee", books.tee)).toBe(true);
  });

  it("keeps the older targets as they were", () => {
    expect(discountCovers({ appliesTo: "products", selectedProducts: ["mug"] }, "mug", books.mug)).toBe(true);
    expect(discountCovers({ appliesTo: "categories", selectedCategories: ["Clothing"] }, "hat", books.hat)).toBe(true);
    expect(discountCovers({ appliesTo: "categories", selectedCategories: ["Clothing"] }, "mug", books.mug)).toBe(false);
    expect(discountCovers({ appliesTo: "all" }, "mug", books.mug)).toBe(true);
    expect(discountCovers(null, "mug", undefined)).toBe(true);
  });

  it("takes money off only the tagged lines, on the shop and the server alike", () => {
    expect(computeDiscountAmount(summer, bag, books)).toBe(15);
    expect(serverMath.computeDiscountAmount(summer, bag, books)).toBe(15);
    const bogo = { type: "bogo", buyQuantity: 1, getQuantity: 1, appliesTo: "tags", selectedTags: ["winter"] };
    expect(computeDiscountAmount(bogo, bag, books)).toBe(20);
    const tiered = { type: "tiered", appliesTo: "tags", selectedTags: ["winter"], tiers: [{ minSpend: 30, value: 10, type: "fixed" }] };
    expect(computeDiscountAmount(tiered, bag, books)).toBe(10);
  });

  it("says so when nothing in the bag has the tag", () => {
    const none = { type: "percentage", value: 10, appliesTo: "tags", selectedTags: ["autumn"] };
    expect(() => computeDiscountAmount(none, bag, books)).toThrow(DiscountProblem);
    try { computeDiscountAmount(none, bag, books); } catch (e: any) { expect(e.code).toBe("products"); }
  });

  it("taxes and ships on what the tagged lines really cost", () => {
    expect(discountedLineValues(bag, 15, summer, (id) => books[id])).toEqual([15, 40, 10]);
    expect(discountedPhysicalSubtotal(bag, 15, summer, books)).toBe(65);
  });
});
