import { describe, expect, it } from "vitest";
import { bumpBySize, fillEvery, gridStock, gridSummary, parseFill, rowSalePrice, rowsWith, setMade, sizeOptionOf } from "./variantGridRules";
import { variantsForOptions, type ProductOption } from "../../shared/productOptions";
import { buildInventory } from "./inventoryInsights";
import { goodsWords } from "./sells";

const options: ProductOption[] = [{ name: "Size", values: ["S", "M"] }, { name: "Colour", values: ["Black", "White"] }];
let n = 0;
const shirt = () => ({
  id: "tee", title: "Tee", trackInventory: true, options,
  variants: variantsForOptions(options, [], () => ({ id: `v${++n}`, price: 30, stock: 0, stockLevel: 0, sku: `TEE-${n}` })).variants,
});

describe("Every combination grid", () => {
  it("counts combinations, units, sold-out and low ones, and the price range", () => {
    const vs = [{ id: "a", price: 30, stockLevel: 4 }, { id: "b", price: 35, stock: 0 }, { id: "c", price: "", stockLevel: 12 }];
    expect(gridSummary(vs, 5)).toEqual({ count: 3, units: 16, soldOut: 1, low: 1, minPrice: 30, maxPrice: 35, notMade: 0 });
    expect(gridSummary([], 5)).toEqual({ count: 0, units: 0, soldOut: 0, low: 0, minPrice: null, maxPrice: null, notMade: 0 });
  });

  it("reads stock the way the server does: stockLevel first, never below zero", () => {
    expect(gridStock({ id: "a", stockLevel: 3, stock: 9 })).toBe(3);
    expect(gridStock({ id: "a", stock: 2 })).toBe(2);
    expect(gridStock({ id: "a", stockLevel: -4 })).toBe(0);
  });

  it("sets one price or stock on every combination, leaving stockroom-counted stock alone", () => {
    const p = shirt();
    const priced = fillEvery(p.variants, "price", "32.5");
    expect(priced.map((v) => v.price)).toEqual([32.5, 32.5, 32.5, 32.5]);
    // Picks, names, ids and SKUs stay as they were.
    expect(priced.map((v) => [v.id, v.name, v.sku])).toEqual(p.variants.map((v) => [v.id, v.name, v.sku]));
    const locked = new Set([p.variants[1].id]);
    const stocked = fillEvery(p.variants, "stock", "6", (id) => locked.has(id));
    expect(stocked.map((v) => v.stockLevel)).toEqual([6, 0, 6, 6]);
    expect(stocked.map((v) => v.stock)).toEqual([6, 0, 6, 6]);
  });

  it("changes nothing for a value that can't be used", () => {
    const p = shirt();
    for (const bad of ["", "  ", "-1", "abc"]) expect(fillEvery(p.variants, "price", bad)).toBe(p.variants);
    expect(fillEvery(p.variants, "stock", "2.5")).toBe(p.variants);
    expect(parseFill("price", "19.999")).toBe(20);
    expect(parseFill("stock", "0")).toBe(0);
  });

  it("each combination is its own Inventory row with its name and SKU", () => {
    const p = shirt();
    const rows = buildInventory([p], []);
    expect(rows.map((r) => [r.edition, r.sku])).toEqual(p.variants.map((v) => [v.name, v.sku]));
    expect(rows[0].edition).toBe("S / Black");
    // A book without editions keeps its own SKU on its one row.
    expect(buildInventory([{ id: "b", title: "B", sku: "ISBN-1", trackInventory: true }], [])[0].sku).toBe("ISBN-1");
  });

  it("calls editions variants in a shop that doesn't sell books", () => {
    expect(goodsWords("Make the editions")).toBe("Make the variants");
    expect(goodsWords("Remove 1 edition?")).toBe("Remove 1 variant?");
    expect(goodsWords("every combination becomes an edition below")).toBe("every combination becomes a variant below");
    expect(goodsWords("Edition image")).toBe("Variant image");
  });
});

describe("a price bump for bigger sizes", () => {
  const size = { name: "Size", values: ["S", "M", "L", "XL"] };
  const rows = ["S", "M", "L", "XL"].flatMap((s) => ["Red", "Blue"].map((c) => ({ id: `${s}-${c}`, price: 1, options: { Size: s, Colour: c } })));
  it("finds the size option, if there is one", () => {
    expect(sizeOptionOf([{ name: "Colour", values: ["Red", "Blue"] }, size])).toBe(size);
    expect(sizeOptionOf([{ name: "Colour", values: ["Red", "Blue"] }])).toBeNull();
  });
  it("adds the extra from the chosen size up, and never stacks", () => {
    const once = bumpBySize(rows, size, "L", 30, 5);
    expect(once.map((v) => v.price)).toEqual([30, 30, 30, 30, 35, 35, 35, 35]);
    expect(bumpBySize(once, size, "L", 30, 5)).toEqual(once);
  });
  it("leaves rows alone when the size or amounts are wrong", () => {
    expect(bumpBySize(rows, size, "XXL", 30, 5)).toBe(rows);
    expect(bumpBySize(rows, size, "L", -1, 5)).toBe(rows);
  });
});

describe("Not made switch (sizes and colours plan step 2)", () => {
  it("turns a combination off with no stock, leaves it out of the counts and fills, and turns it back on", () => {
    const tee = shirt();
    const id = tee.variants[3].id;
    const off = setMade(tee.variants.map((v) => ({ ...v, stock: 4, stockLevel: 4 })), id, false);
    expect(off[3]).toMatchObject({ notMade: true, stock: 0, stockLevel: 0 });
    const sum = gridSummary(off, 2);
    expect(sum.count).toBe(3);
    expect(sum.notMade).toBe(1);
    expect(sum.units).toBe(12);
    expect(fillEvery(off, "price", "40")[3].price).toBe(30);
    const on = setMade(off, id, true);
    expect(on[3].notMade).toBeUndefined();
  });
});

describe("picked rows, sale prices (sizes and colours plan step 5)", () => {
  it("writes a value only on the picked rows, and on every row when none is picked", () => {
    const tee = shirt();
    const blacks = rowsWith(tee.variants, "Colour", "Black");
    expect(blacks).toHaveLength(2);
    const picked = fillEvery(tee.variants, "price", "40", undefined, new Set(blacks));
    expect(picked.map((v) => v.price)).toEqual(tee.variants.map((v) => (blacks.includes(v.id) ? 40 : 30)));
    expect(fillEvery(tee.variants, "price", "41", undefined, new Set()).every((v) => v.price === 41)).toBe(true);
    const sale = fillEvery(tee.variants, "salePrice", "25", undefined, new Set(blacks));
    expect(sale.filter((v) => v.salePrice === 25)).toHaveLength(2);
  });
  it("counts a sale price only when it is above 0 and below the row's price", () => {
    expect(rowSalePrice({ id: "a", price: 30, salePrice: 24 })).toBe(24);
    expect(rowSalePrice({ id: "a", price: 30, salePrice: 30 })).toBeNull();
    expect(rowSalePrice({ id: "a", price: 30, salePrice: "" })).toBeNull();
  });
});
