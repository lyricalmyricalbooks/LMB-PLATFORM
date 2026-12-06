import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import * as shop from "./taxShipping";
import { taxBookName } from "./taxBooks";

const server = createRequire(import.meta.url)("../../functions/shared/taxShipping.js") as typeof shop;
const ca = { country: "CA" as const, registered: true };
const on = { country: "Canada", region: "Ontario", rate: "13", bookName: "HST ON" };
const books = { country: "Canada", region: "Ontario", rate: "5", kinds: ["group:books"] };
const food = { country: "Canada", region: "Ontario", rate: "0", kinds: ["group:grocery"] };

describe.each([["shop", shop], ["server", server]])("tax on shipping (%s copy)", (_n, rules) => {
  it("taxes Canadian shipping like the items it carries", () => {
    const parts = rules.shippingTaxParts([{ rate: on, amount: 13, base: 100 }, { rate: books, amount: 5, base: 100 }], 10, ca, "Canada", "ON");
    expect(parts.map((p) => +p.amount.toFixed(2))).toEqual([0.65, 0.25]);
    expect(rules.shippingTaxParts([{ rate: food, amount: 0, base: 40 }], 10, ca, "Canada", "ON").reduce((s, p) => s + p.amount, 0)).toBe(0);
  });
  it("leaves shipping untaxed for a shop that hasn't answered, isn't registered, or ships free", () => {
    const item = [{ rate: on, amount: 13, base: 100 }];
    expect(rules.shippingTaxParts(item, 10, null, "Canada", "ON")).toEqual([]);
    expect(rules.shippingTaxParts(item, 10, { ...ca, registered: false }, "Canada", "ON")).toEqual([]);
    expect(rules.shippingTaxParts(item, 0, ca, "Canada", "ON")).toEqual([]);
    expect(rules.shippingTaxParts([{ rate: on, amount: 0, base: 0 }], 10, ca, "Canada", "ON")).toEqual([]);
  });
  it("taxes US shipping only in the states that tax delivery", () => {
    const us = { country: "US" as const, registered: true, permits: [{ code: "TX" }, { code: "CA" }] };
    const tx = { country: "United States", region: "Texas", rate: "6.25" };
    expect(rules.shippingTaxed(us, "United States", "Texas")).toBe(true);
    expect(rules.shippingTaxed(us, "US", "TX")).toBe(true);
    expect(rules.shippingTaxed(us, "United States", "California")).toBe(false);
    expect(rules.shippingTaxParts([{ rate: tx, amount: 6.25, base: 100 }], 8, us, "United States", "Texas")[0].amount).toBeCloseTo(0.5);
    expect(rules.shippingTaxed(ca, "United States", "Texas")).toBe(false);
  });
  it("explains each tax: rate, place, what it covered", () => {
    const why = rules.taxWhyLines([{ rate: on, amount: 13, base: 100 }, { rate: books, amount: 5, base: 100 }], [{ rate: on, amount: 0.65, base: 5 }], taxBookName);
    expect(why).toEqual([
      { name: "HST ON", rate: 13, place: "Ontario", covers: "Items", cents: 1300 },
      { name: "GST", rate: 5, place: "Ontario", covers: "Books", cents: 500 },
      { name: "HST ON", rate: 13, place: "Ontario", covers: "Shipping", cents: 65 },
    ]);
    expect(rules.taxWhyWords(why[1])).toBe("5% GST on books, for an order going to Ontario.");
  });
});
