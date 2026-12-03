import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRODUCT_TYPES, TYPE_GROUPS } from "./productTypes";
import {
  GROUP_KINDS, TYPE_KINDS, UNCATEGORIZED, broaderKind, cleanStandardKind, kindIndex, kindLeaf, kindPath, kindWords,
  parentKind, searchKinds, startingKind, suggestKind, KINDS_VERSION,
} from "./productKinds";

const file = JSON.parse(readFileSync(join(__dirname, "../../public/product-kinds/kinds.en.json"), "utf8"));
const index = kindIndex(file);

describe("the list of product kinds", () => {
  it("is the pinned release, every kind's parent is in it, and ids are unique", () => {
    expect(file.version).toBe(KINDS_VERSION);
    expect(file.kinds.length).toBeGreaterThan(60000);
    const ids = new Set(file.kinds.map((k: string[]) => k[0]));
    expect(ids.size).toBe(file.kinds.length);
    for (const [id] of file.kinds) { const p = parentKind(id); if (p) expect(ids.has(p)).toBe(true); }
  });

  it("gives full names from the parent chain", () => {
    expect(kindPath(index, "aa-1-13-8")).toBe("Apparel & Accessories > Clothing > Clothing Tops > T-Shirts");
    expect(kindPath(index, "zz-9")).toBe("");
  });

  it("starts every product type and group on a kind that is really in the list, with its real path", () => {
    for (const t of PRODUCT_TYPES) {
      const k = TYPE_KINDS[t.id];
      expect(k, t.id).toBeTruthy();
      expect(kindPath(index, k.id), t.id).toBe(k.path);
    }
    for (const g of TYPE_GROUPS) expect(kindPath(index, GROUP_KINDS[g.id].id), g.id).toBe(GROUP_KINDS[g.id].path);
  });
});

describe("finding a kind", () => {
  it("folds plurals and drops filler words", () => {
    expect(kindWords("Mugs and Dishes, for the kitchen")).toEqual(["mug", "dish", "kitchen"]);
    expect(kindWords("T-Shirts and tees")).toEqual(["tshirt", "tshirt"]);
    expect(kindWords("Hoodies")).toEqual(["hoodie"]);
  });

  it("puts the plain kind first", () => {
    expect(searchKinds(index, "t-shirt")[0].path).toMatch(/Clothing Tops > T-Shirts$/);
    expect(searchKinds(index, "candle")[0].path).toMatch(/Home Fragrances > Candles$/);
    expect(searchKinds(index, "vinyl record", { within: "me-3" })[0].path).toMatch(/Music & Sound Recordings > Vinyl/);
    expect(searchKinds(index, "")).toEqual([]);
  });

  it("prefers kinds inside the product type's own corner", () => {
    const tops = TYPE_KINDS.tops.id;
    expect(searchKinds(index, "organic cotton tee shirt", { within: tops })[0].id.startsWith(tops)).toBe(true);
  });

  it("suggests a narrower kind from the name, else keeps the starting kind", () => {
    const shirt = suggestKind(index, "Linen work shirt", TYPE_KINDS.shirts);
    expect(shirt).toMatchObject({ auto: true });
    expect(shirt.path).toMatch(/^Apparel & Accessories > Clothing > Clothing Tops > .*Shirts/);
    expect(suggestKind(index, "Field notes no. 4", TYPE_KINDS.notebooks)).toEqual({ ...TYPE_KINDS.notebooks, auto: true });
    expect(suggestKind(index, "Hand-thrown mug", TYPE_KINDS.ceramics).path).toMatch(/Mugs/);
  });

  it("has a broader kind for None of these, and Uncategorized at the top", () => {
    expect(broaderKind(index, "aa-1-13-8")).toEqual({ id: "aa-1-13", path: "Apparel & Accessories > Clothing > Clothing Tops" });
    expect(broaderKind(index, "aa")).toEqual(UNCATEGORIZED);
  });
});

describe("a product's starting kind and saved kind", () => {
  it("follows the type, then the group, then the old kind", () => {
    expect(startingKind({ typeId: "candles" })).toBe(TYPE_KINDS.candles);
    expect(startingKind({ group: "food" })).toBe(GROUP_KINDS.food);
    expect(startingKind({})).toBe(TYPE_KINDS["printed-books"]);
    expect(startingKind({ kind: "clothing" })).toBe(UNCATEGORIZED);
    expect(startingKind({ productType: "giftCard" })).toBe(TYPE_KINDS["gift-cards"]);
  });

  it("cleans what is saved", () => {
    expect(cleanStandardKind({ id: "aa-1", path: "Apparel & Accessories > Clothing", auto: true, x: 1 })).toEqual({ id: "aa-1", path: "Apparel & Accessories > Clothing", auto: true });
    expect(cleanStandardKind({ id: "aa-1", path: "A", auto: "yes" })).toEqual({ id: "aa-1", path: "A" });
    expect(cleanStandardKind({ id: "<b>", path: "A" })).toBeNull();
    expect(cleanStandardKind("aa-1")).toBeNull();
    expect(kindLeaf({ id: "aa-1", path: "Apparel & Accessories > Clothing" })).toBe("Clothing");
  });
});
