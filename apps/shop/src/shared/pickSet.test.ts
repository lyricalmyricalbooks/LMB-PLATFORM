import { describe, expect, it } from "vitest";
import { discountAmountFor, pickAutomaticDiscount } from "./discountMath";
import { discountedPhysicalSubtotal } from "./localFulfillment";
import { discountedLineValues } from "./taxByKind";
import { pickSets, setRange, setShares, setSize } from "./pickSet";

const three = { type: "set", buyQuantity: 3, value: 60 };
const units = (...prices: number[]) => prices.map((p) => ({ cents: Math.round(p * 100) }));

describe("Any three for $60", () => {
  it("charges the set price for three", () => {
    expect(pickSets(three, units(24, 25, 24))).toMatchObject({ sets: 1, savingCents: 1300, missing: 0 });
  });
  it("says how many are still needed", () => {
    expect(pickSets(three, units(24, 25))).toMatchObject({ sets: 0, savingCents: 0, missing: 1 });
    expect(pickSets(three, [])).toMatchObject({ missing: 3 });
  });
  it("puts the dearest in the set and leaves the fourth at its own price", () => {
    const pick = pickSets(three, units(22, 26, 24, 25));
    expect(pick.savingCents).toBe(7500 - 6000);
    expect(pick.used.map((u) => u.cents)).toEqual([2600, 2500, 2400]);
  });
  it("counts two sets in a bag of six", () => {
    expect(pickSets(three, units(24, 25, 24, 26, 22, 23))).toMatchObject({ sets: 2, savingCents: 14400 - 12000 });
  });
  it("never makes anything dearer", () => {
    expect(pickSets(three, units(10, 10, 10))).toMatchObject({ sets: 0, savingCents: 0 });
    // The second set would cost more than its items: only the first counts.
    expect(pickSets(three, units(30, 30, 30, 5, 5, 5))).toMatchObject({ sets: 1, savingCents: 3000 });
  });
  it("does nothing without a price", () => {
    expect(pickSets({ ...three, value: 0 }, units(24, 25, 24)).savingCents).toBe(0);
  });
  it("shares the saving out to the cent", () => {
    const pick = pickSets({ ...three, value: 59.99 }, units(24.5, 19.99, 33.33));
    const shares = setShares(pick);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(pick.savingCents);
    shares.forEach((s, i) => { expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(pick.used[i].cents); });
    expect(setShares(pickSets(three, []))).toEqual([]);
  });
  it("keeps set sizes from two to five", () => {
    expect([2, 5, 1, 9, "4", null].map((buyQuantity) => setSize({ buyQuantity }))).toEqual([2, 5, 3, 3, 4, 3]);
  });
  it("works out the cheapest and dearest set", () => {
    expect(setRange([22, 26, 24, 25], 3)).toEqual({ least: 71, most: 75 });
    expect(setRange([22, 26], 3)).toBeNull();
  });
});

const shelf: Record<string, any> = {
  a: { id: "a", retailPrice: 24 }, b: { id: "b", retailPrice: 25 }, c: { id: "c", retailPrice: 26 }, other: { id: "other", retailPrice: 90 },
  deluxe: { id: "deluxe", variants: [{ id: "soft", price: 24 }, { id: "signed", price: 200 }, { id: "large", price: "24" }] },
  pay: { id: "pay", retailPrice: 5, payWhatYouWant: true }, card: { id: "card", productType: "giftCard" },
};
const offer = { id: "s", method: "automatic", type: "set", buyQuantity: 3, value: 60, appliesTo: "products", selectedProducts: ["a", "b", "c", "deluxe", "pay", "card"] };
const amount = (items: any[]) => discountAmountFor(offer, items, shelf);
const line = (id: string, price: number, quantity = 1, more: object = {}) => ({ id, price, quantity, ...more });

describe("a set at checkout", () => {
  it("takes the saving off the three on the shelf and leaves everything else alone", () => {
    expect(amount([line("a", 24), line("b", 25), line("c", 26), line("other", 90)])).toBe(15);
    expect(amount([line("a", 24, 3)])).toBe(12);
  });
  it("doesn't apply until the set is full", () => {
    expect(() => amount([line("a", 24), line("b", 25), line("other", 90)])).toThrow("Add 1 more");
  });
  it("never gives away a dearer edition", () => {
    expect(() => amount([line("a", 24), line("b", 25), line("deluxe", 200, 1, { variantId: "signed" })])).toThrow();
    expect(amount([line("a", 24), line("b", 25), line("deluxe", 24, 1, { variantId: "large" })])).toBe(13);
  });
  it("charges gift wrap and other extras on top", () => {
    expect(amount([line("a", 34, 1, { addOns: [{ id: "wrap", price: 10 }] }), line("b", 25), line("c", 26)])).toBe(15);
  });
  it("leaves out gift cards and pay-what-you-want amounts", () => {
    expect(() => amount([line("a", 24), line("b", 25), line("pay", 500)])).toThrow();
    expect(() => amount([line("a", 24), line("b", 25), line("card", 100)])).toThrow();
  });
  it("loses to a bigger offer, and wins over a smaller one", () => {
    const items = [line("a", 24), line("b", 25), line("c", 26)];
    const tenOff = { id: "t", type: "percentage", value: 10, appliesTo: "all" };
    expect(pickAutomaticDiscount([tenOff, offer], items, shelf)?.discount.id).toBe("s");
    expect(pickAutomaticDiscount([{ ...tenOff, value: 50 }, offer], items, shelf)?.discount.id).toBe("t");
  });
  it("puts the saving on the items in the set, for tax and for local delivery", () => {
    const items = [line("other", 90), line("a", 24, 1, { format: "Paperback" }), line("b", 25), line("c", 26)];
    const values = discountedLineValues(items, 15, offer, (id) => shelf[id]);
    expect(values[0]).toBe(90);
    expect(Math.round(values.reduce((a, b) => a + b, 0) * 100)).toBe(15000);
    expect(discountedPhysicalSubtotal(items, 15, offer, shelf)).toBe(150);
    expect(discountedPhysicalSubtotal([...items.slice(1), line("other", 90, 1, { isDigital: true, digital: true })], 15, offer, shelf)).toBe(60);
  });
});
