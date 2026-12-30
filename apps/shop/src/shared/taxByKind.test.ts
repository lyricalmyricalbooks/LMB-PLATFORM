import { describe, expect, it } from "vitest";
import { chargesTax, discountedLineValues, discountByLine, productTaxGroup, ratesForKind, ratesUseKinds, taxPartsByKind, untaxedValue } from "./taxByKind";

const ca = { country: "Canada", rate: 13 };
const first = (rates: any[]) => rates[0] ?? null;

describe("tax by product kind", () => {
  it("charges one rate on everything when no rate lists kinds (shops that don't use it)", () => {
    const parts = taxPartsByKind([{ kind: "book", value: 20 }, { kind: "clothing", value: 30 }], 50, [ca], first);
    expect(parts).toEqual([{ rate: ca, amount: 6.5, base: 50 }]);
    expect(ratesUseKinds([ca])).toBe(false);
  });
  it("taxes each kind at its own rate in a mixed bag, sharing the discount by value", () => {
    const rates = [ca, { country: "Canada", rate: 0, kinds: ["clothing"] }];
    const parts = taxPartsByKind([{ kind: "book", value: 20 }, { kind: "clothing", value: 30 }], 40, rates, first);
    expect(parts).toEqual([{ rate: ca, amount: 40 * (20 / 50) * 0.13, base: 16 }, { rate: rates[1], amount: 0, base: 24 }]);
  });
  it("puts a kind's own rate before the general ones", () => {
    const own = { country: "Canada", rate: 5, kinds: ["shoes"] };
    expect(ratesForKind([ca, own], "shoes")).toEqual([own, ca]);
    expect(ratesForKind([ca, own], "book")).toEqual([ca]);
  });
  it("keeps an empty bag or no amount on the plain path", () => {
    expect(taxPartsByKind([], 0, [ca, { country: "Canada", rate: 0, kinds: ["art"] }], first)).toEqual([{ rate: ca, amount: 0, base: 0 }]);
  });
});

describe("tax groups from the product's type (product types round 2)", () => {
  const on = { country: "Canada", region: "ON", rate: 13 };
  const kidsOn = { country: "Canada", region: "ON", rate: 5, kinds: ["group:kids-clothing"] };
  const clothingOn = { country: "Canada", region: "ON", rate: 13, kinds: ["clothing"] };
  const grocery = { country: "Canada", rate: 0, kinds: ["group:grocery"] };
  const onFirst = (rates: any[]) => rates.find((r) => r.region === "ON") ?? rates.find((r) => !r.region) ?? null;
  it("reads the group from the product's type, and none for types without one", () => {
    expect(productTaxGroup({ typeId: "kids-clothing", kind: "clothing" })).toBe("group:kids-clothing");
    expect(productTaxGroup({ typeId: "coffee", kind: "other" })).toBe("group:grocery");
    expect(productTaxGroup({ typeId: "tops", kind: "clothing" })).toBe("");
    // A product with no kind is a printed book, as everywhere else.
    expect(productTaxGroup({})).toBe("group:books");
  });
  it("puts the group's rate before the kind's and the general one", () => {
    expect(ratesForKind([on, clothingOn, kidsOn], "clothing", "group:kids-clothing")).toEqual([kidsOn, clothingOn, on]);
    expect(ratesForKind([on, clothingOn, kidsOn], "clothing")).toEqual([clothingOn, on]);
  });
  it("taxes kids' clothes at the group rate and adult clothes at the place's rate in one bag", () => {
    const parts = taxPartsByKind([{ kind: "clothing", group: "group:kids-clothing", value: 20 }, { kind: "clothing", value: 20 }], 40, [on, kidsOn], onFirst);
    expect(parts.map((p) => p.amount)).toEqual([20 * 0.05, 20 * 0.13]);
  });
  it("a province's general rate still beats a country-wide group rate", () => {
    const parts = taxPartsByKind([{ kind: "other", group: "group:grocery", value: 10 }], 10, [on, grocery], onFirst);
    expect(parts[0].rate).toBe(on);
  });
  it("a group with no rate of its own is taxed as before", () => {
    const parts = taxPartsByKind([{ kind: "other", group: "group:digital", value: 10 }, { kind: "other", value: 10 }], 20, [on, kidsOn], onFirst);
    expect(parts.reduce((sum, p) => sum + p.amount, 0)).toBeCloseTo(20 * 0.13, 6);
  });
});

describe("a discount taxed on the lines it covers", () => {
  // Ontario: books 5% (a rate listing books), everything else 13%.
  const rates = [{ country: "Canada", region: "ON", rate: 5, kinds: ["book"] }, { country: "Canada", region: "ON", rate: 13 }];
  const lines = [{ id: "novel", price: 20, quantity: 1 }, { id: "tee", price: 20, quantity: 1 }];
  const kinds: Record<string, string> = { novel: "book", tee: "clothing", gift: "clothing" };
  const categories: Record<string, string[]> = { novel: ["books"], tee: ["merch"] };
  const taxOf = (bag: any[], discountAmount: number, discount: any) => {
    const values = discountedLineValues(bag, discountAmount, discount, (id) => ({ categories: categories[id] || [] }));
    const amount = bag.reduce((sum, line) => sum + line.price * line.quantity, 0) - discountAmount;
    return taxPartsByKind(bag.map((line, i) => ({ kind: kinds[line.id], value: values[i] })), amount, rates, first).reduce((sum, part) => sum + part.amount, 0);
  };
  it("a $20 code on the books category leaves the tee taxed in full", () => {
    expect(taxOf(lines, 20, { type: "fixed", appliesTo: "categories", selectedCategories: ["books"] })).toBeCloseTo(2.6, 6);
    expect(taxOf(lines, 20, { type: "fixed", appliesTo: "products", selectedProducts: ["tee"] })).toBeCloseTo(1, 6);
  });
  it("a discount on the whole order is still shared by value", () => {
    expect(discountedLineValues(lines, 10, { type: "percentage", appliesTo: "all" }, () => ({}))).toEqual([15, 15]);
    expect(taxOf(lines, 10, { type: "percentage", appliesTo: "all" })).toBeCloseTo(15 * 0.05 + 15 * 0.13, 6);
  });
  it("buy-one-get-one takes the cheapest covered unit off, and a free gift its own line", () => {
    const bag = [{ id: "novel", price: 30, quantity: 1 }, { id: "tee", price: 20, quantity: 1 }];
    expect(discountedLineValues(bag, 20, { type: "bogo", buyQuantity: 1, getQuantity: 1 }, () => ({}))).toEqual([30, 0]);
    const withGift = [...lines, { id: "gift", price: 15, quantity: 1, promoGift: true }];
    expect(discountedLineValues(withGift, 15, { type: "gift" }, () => ({}))).toEqual([20, 20, 0]);
  });
  it("a buy-one-get-one with a limit takes off only the limit, shared by its free copies", () => {
    // Two $40 untaxed books, one free but at most $10 off, with a $100 tote: the tote is still taxed on $100.
    const bag = [{ id: "novel", price: 40, quantity: 2 }, { id: "tee", price: 100, quantity: 1 }];
    const offer = { type: "bogo", buyQuantity: 1, getQuantity: 1, appliesTo: "products", selectedProducts: ["novel"] };
    expect(discountedLineValues(bag, 10, offer, () => ({}))).toEqual([70, 100]);
  });
  it("saves what came off each line in cents that add up to the discount", () => {
    const three = ["a", "b", "c"].map((id) => ({ id, price: 10, quantity: 1 }));
    expect(discountByLine(three, 10, { type: "fixed", appliesTo: "all" }, () => ({}))).toEqual([334, 333, 333]);
    expect(discountByLine(lines, 5, { type: "fixed", appliesTo: "products", selectedProducts: ["tee"] }, () => ({}))).toEqual([0, 500]);
    expect(discountByLine(lines, 0, null, () => ({}))).toEqual([0, 0]);
  });
  it("leaves every line whole without a discount", () => {
    expect(discountedLineValues(lines, 0, null, () => ({}))).toEqual([20, 20]);
  });
});

describe("Books › edit › Charge sales tax", () => {
  it("only an explicit off leaves a product out; on or never set taxes it", () => {
    expect(chargesTax({ chargeTax: false })).toBe(false);
    expect(chargesTax({ chargeTax: true })).toBe(true);
    expect(chargesTax({})).toBe(true);
    expect(chargesTax(undefined)).toBe(true);
  });
  it("counts the untaxed lines' share after the discount", () => {
    const lines = [{ id: "a", price: 20, quantity: 1 }, { id: "b", price: 30, quantity: 1 }];
    const after = discountedLineValues(lines, 10, { type: "fixed" }, () => ({}));
    // $10 off by value: a keeps $16, b $24.
    expect(untaxedValue(lines, lines, after, (line) => line.id !== "b")).toBeCloseTo(24);
    expect(untaxedValue([lines[0]], lines, after, () => false)).toBeCloseTo(16);
    expect(untaxedValue(lines, lines, after, () => true)).toBe(0);
  });
});
