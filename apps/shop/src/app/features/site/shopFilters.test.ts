// Shopper filters (24 December 2026): any choice or detail becomes a filter, shades sort into colour groups, counts respect
// the other picks, sold-out sizes don't count, and the owner's settings win.
import { describe, expect, it } from "vitest";
import { colourValue, groupOfHex, guessColourGroup } from "./colourGroups";
import { EMPTY_FILTERS, applyCatalogControls, appliedFilters, filterCounts, filterRowsIn, filterView, matchesOptions, priceBounds, shadesIn, shopFilterSettings } from "./catalogFilters";

const wear = (id: string, price: number, rows: [size: string, colour: string, stock: number][], extra: any = {}) => ({
  id, title: id, kind: "clothing", retailPrice: price, trackInventory: true, createdAt: id,
  options: [{ name: "Size", values: [...new Set(rows.map((r) => r[0]))] }, { name: "Colour", values: [...new Set(rows.map((r) => r[1]))] }],
  variants: rows.map(([Size, Colour, stockLevel], i) => ({ id: `${id}${i}`, options: { Size, Colour }, price, stockLevel })), ...extra,
});
const hoodie = wear("hoodie", 90, [["M", "Kiln charcoal", 2], ["L", "Kiln charcoal", 0], ["L", "Cream", 4]], { subtitle: "Northline" });
const tee = wear("tee", 30, [["S", "Black", 1], ["M", "Black", 0], ["L", "Black", 3]], { subtitle: "Moss & Co" });
const joggers = { id: "joggers", title: "joggers", kind: "clothing", retailPrice: 60, createdAt: "j", options: [{ name: "Leg length", values: ["32", "28", "30"] }],
  kindFacets: { fabric: { name: "Fabric", values: [["cotton", "Cotton"]] } } };
const shorts = { ...joggers, id: "shorts", title: "shorts", options: [{ name: "Waist", values: ["30", "32"] }], kindFacets: { fabric: { name: "Fabric", values: [["nylon", "Nylon"]] } } };
const items = [hoodie, tee, joggers, shorts];
const none = { query: "", inStockOnly: false, formats: [] as any[], priceRange: [0, Infinity] as [number, number], onSale: false, options: {} };

describe("colour groups", () => {
  it("sorts a shade by its name, then by its dot, else keeps its own name", () => {
    expect(["Navy", "Kiln charcoal", "Cream", "Rose gold", "Olive green", "Black / White", "Cobalt Blue"].map((s) => guessColourGroup(s)))
      .toEqual(["blue", "grey", "white", "gold", "green", "multi", "blue"]);
    expect(guessColourGroup("Kelp", "#2f4a37")).toBe("green");
    expect(colourValue("Kelp", null)).toBe("kelp");
  });
  it("lets the owner move a shade or give it back its name", () => {
    expect(colourValue("Butter", null, { butter: "white" })).toBe("white");
    expect(colourValue("Butter", null, { butter: "own" })).toBe("butter");
    expect(colourValue("Butter", null, { butter: "nonsense" })).toBe("yellow");
  });
  it("reads dots the way people name them", () => {
    expect(["#000", "#ffffff", "#9a9a98", "#d9c6a5", "#6b4630", "#c22236", "#e79ab0", "#d8662c", "#e8c944", "#4c7a3f", "#2b5798", "#74508f"].map(groupOfHex))
      .toEqual(["black", "white", "grey", "beige", "brown", "red", "pink", "orange", "yellow", "green", "blue", "purple"]);
    expect(groupOfHex("blue")).toBeNull();
  });
});

describe("filters from the products", () => {
  it("makes any choice or detail a filter, sizes and numbers in order", () => {
    const rows = filterRowsIn(items);
    expect(rows.map((r) => [r.key, r.name])).toEqual([["size", "Size"], ["colour", "Colour"], ["brand", ""], ["price", ""], ["d-fabric", "Fabric"], ["d-leg-length", "Leg length"], ["d-waist", "Waist"]]);
    expect(rows[0].group!.values.map((v) => v.label)).toEqual(["S", "M", "L"]);
    expect(rows.find((r) => r.key === "d-leg-length")!.group).toMatchObject({ products: 1, fromChoices: true });
    expect(rows.find((r) => r.key === "d-leg-length")!.group!.values.map((v) => v.label)).toEqual(["28", "30", "32"]);
  });
  it("gives a bookshop its authors instead of brands", () => {
    const books = [{ id: "a", title: "A", retailPrice: 10, subtitle: "Mina Park & Leo Costa" }, { id: "b", title: "B", retailPrice: 10, subtitle: "Ana Reis" }];
    const [row] = filterRowsIn(books);
    expect(row.key).toBe("author");
    expect(row.group!.values.map((v) => v.label)).toEqual(["Ana Reis", "Leo Costa", "Mina Park"]);
  });
  it("shows six other filters by itself and lets the owner show the rest", () => {
    const many = ["a", "b"].map((id) => ({ id, title: id, kind: "other", retailPrice: 5, kindFacets: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`x${i}`, { name: `X${i}`, values: [["~", `${id}${i}`]] }])) }));
    expect(filterRowsIn(many).filter((r) => r.shown)).toHaveLength(6);
    expect(filterRowsIn(many, shopFilterSettings({ shown: { "d-x8": true, "d-x0": false } })).filter((r) => r.shown).map((r) => r.key)).toEqual(["d-x1", "d-x2", "d-x3", "d-x4", "d-x5", "d-x8"]);
  });
  it("follows the owner's order, names and switches, and a later filter still shows", () => {
    const settings = shopFilterSettings({ order: ["price", "colour"], names: { colour: "  Shade " }, shown: { size: false } });
    const view = filterView(items, settings);
    expect(view.rows.slice(0, 3)).toEqual([{ key: "price", name: "" }, { key: "colour", name: "Shade" }, { key: "brand", name: "" }]);
    expect(view.optionFilters.some((f) => f.key === "size")).toBe(false);
    // A switched-off filter never narrows the shop from an old link.
    expect(appliedFilters({ ...EMPTY_FILTERS, options: { size: ["s"] } }, view).options).toEqual({});
  });
  it("tidies saved settings", () => {
    expect(shopFilterSettings("x")).toEqual({ order: [], shown: {}, names: {}, colours: {} });
    expect(shopFilterSettings({ order: ["size", 4, "size", "a b"], shown: { size: "no" }, names: { size: "x".repeat(90), colour: " " }, colours: { rust: "red", clay: "mud" } }))
      .toEqual({ order: ["size"], shown: {}, names: { size: "x".repeat(40) }, colours: { rust: "red" } });
  });
  it("lists every shade with where it goes, sold out ones too", () => {
    expect(shadesIn(items).map((s) => [s.shade, s.value])).toEqual([["Black", "black"], ["Cream", "white"], ["Kiln charcoal", "grey"]]);
  });
});

describe("what a pick leads to", () => {
  it("leaves out sizes that are sold out", () => {
    expect(matchesOptions(tee, { size: ["m"] })).toBe(false);
    expect(matchesOptions(hoodie, { size: ["l"], colour: ["grey"] })).toBe(false);
    expect(matchesOptions(hoodie, { size: ["l"], colour: ["white"] })).toBe(true);
    expect(matchesOptions({ ...tee, allowBackorder: true }, { size: ["m"] })).toBe(true);
  });
  it("counts each value given the other picks, not its own group's", () => {
    const view = filterView(items);
    expect(filterCounts(items, view, none).size).toEqual({ s: 1, m: 1, l: 2 });
    const picked = filterCounts(items, view, { ...none, options: { colour: ["black"] } });
    expect(picked.size).toEqual({ s: 1, l: 1 });
    expect(picked.colour).toEqual({ grey: 1, white: 1, black: 1 });
    expect(filterCounts(items, view, { ...none, priceRange: [0, 50] })["d-fabric"]).toEqual({});
  });
  it("always equals what the shopper then sees", () => {
    const view = filterView(items);
    for (const base of [{}, { colour: ["black"] }, { size: ["l"] }, { brand: ["northline"], size: ["m", "l"] }] as Record<string, string[]>[]) {
      const counts = filterCounts(items, view, { ...none, options: base });
      for (const f of view.optionFilters) for (const v of f.values) {
        const shown = applyCatalogControls(items, "", "newest", false, [0, Infinity], [], false, false, { ...base, [f.key]: [v.key] }, view.colours);
        expect([f.key, v.key, counts[f.key][v.key] ?? 0]).toEqual([f.key, v.key, shown.length]);
      }
    }
  });
  it("gives the slider whole prices in the shopper's currency", () => {
    expect(priceBounds(items, 0.5)).toEqual([15, 45]);
    expect(priceBounds([])).toEqual([0, 0]);
  });
});
