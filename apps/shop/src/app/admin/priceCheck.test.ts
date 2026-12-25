import { describe, expect, it } from "vitest";
import { checkPrice, placesToCompare } from "./priceCheck";
import { applySalesTaxSetup } from "../../shared/salesTaxSetup";

const flat = (id: string, name: string, base: number, additional: number) => ({ id, name, type: "flat", base, additional, enabled: true });
const profiles = [{ id: "general-profile", name: "General", zones: [
  { id: "z1", name: "Canada", countries: ["CA"], rates: [flat("a", "Standard", 8, 3), flat("b", "Fast", 20, 3)] },
  { id: "z2", name: "United States", countries: ["US"], rates: [flat("c", "Tracked", 14, 4)] },
] }];
const books = [
  { id: "mug", title: "Mug", retailPrice: 20, kind: "clothing" },
  { id: "file", title: "Pattern", retailPrice: 10, digital: true },
  { id: "card", title: "Gift card", retailPrice: 50, kind: "gift-card", isGiftCard: true },
  { id: "free", title: "No tax", retailPrice: 20, chargeTax: false },
  { id: "tee", title: "Tee", variants: [{ id: "s", name: "S", price: 30 }, { id: "xl", name: "XL", price: 36 }], retailPrice: 30 },
];
const byHand = { taxes: { collect: true, rates: [{ country: "Canada", region: "Ontario", rate: "13" }] } };
const on = { country: "Canada", region: "Ontario", postal: "" };
const run = (lines: any[], place = on, settings: any = byHand) => checkPrice({ lines, books, place, profiles, settings });

describe("what a shopper pays", () => {
  it("lists every way to post it, cheapest first, with the tax and total", () => {
    const r = run([{ id: "mug", quantity: 2 }]);
    expect(r.options.map((o) => [o.name, o.shipping, o.tax, o.total])).toEqual([["Standard", 11, 5.2, 56.2], ["Fast", 23, 5.2, 68.2]]);
    expect(r).toMatchObject({ items: 40, stop: "", noRate: false });
  });
  it("taxes shipping only for a shop that answered the sales tax questions, like checkout", () => {
    const taxes = applySalesTaxSetup({}, { registered: true, country: "CA", frequency: "quarterly", method: "regular" } as any);
    const r = run([{ id: "mug", quantity: 1 }], on, { taxes });
    expect(r.options[0].tax).toBeCloseTo((20 + 8) * 0.13, 2);
    expect(r.options[0].why.some((l) => l.covers === "Shipping")).toBe(true);
  });
  it("says when nothing is posted, nowhere is priced, and no rate covers the place", () => {
    expect(run([{ id: "file", quantity: 1 }])).toMatchObject({ stop: "digital", options: [{ shipping: 0, tax: 1.3, total: 11.3 }] });
    expect(run([{ id: "mug", quantity: 1 }], { country: "France", region: "", postal: "" })).toMatchObject({ stop: "nowhere", options: [] });
    expect(run([{ id: "mug", quantity: 1 }], { country: "United States", region: "Texas", postal: "" }).noRate).toBe(true);
  });
  it("leaves out a product that charges no tax, and uses the size's own price", () => {
    expect(run([{ id: "free", quantity: 1 }]).options[0].tax).toBe(0);
    expect(run([{ id: "mug", quantity: 1 }, { id: "free", quantity: 1 }]).options[0].tax).toBe(2.6);
    expect(run([{ id: "tee", variantId: "xl", quantity: 1 }]).items).toBe(36);
  });
  it("offers one place for each zone the products ship to", () => {
    expect(placesToCompare([{ id: "mug", quantity: 1 }], books, profiles)).toEqual([{ name: "Canada", country: "Canada" }, { name: "United States", country: "United States" }]);
    const more = [{ ...profiles[0], zones: [...profiles[0].zones, { id: "z3", name: "Rest", countries: [], restOfWorld: true, rates: [flat("d", "Air", 26, 9)] }] }];
    expect(placesToCompare([{ id: "mug", quantity: 1 }], books, more)[2]).toEqual({ name: "Everywhere else", country: "United Kingdom" });
  });
});
