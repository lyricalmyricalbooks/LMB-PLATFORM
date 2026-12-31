import { describe, expect, it } from "vitest";
import { daysOnly, parseWeightGrams, quoteShipping } from "./shippingEngine";

describe("daysOnly", () => {
  it("keeps the number and drops the word every page adds itself", () => {
    expect(["3–5", "3–5 days", "2 business days", " 1 day ", "4-6 Days."].map(daysOnly)).toEqual(["3–5", "3–5", "2", "1", "4-6"]);
  });
  it("leaves other words alone, and nothing as nothing", () => {
    expect(["Same day", "Next week", "", null, undefined].map(daysOnly)).toEqual(["Same day", "Next week", "", "", ""]);
  });
});

describe("a bag with two profiles in it", () => {
  const rate = (name: string, base: number, additional = 0, more = {}) => ({ id: name, name, type: "flat", enabled: true, base, additional, ...more });
  const canada = (...rates: any[]) => [{ id: "ca", name: "Canada", countries: ["CA"], rates }];
  const usual = (...more: any[]) => ({ id: "general-profile", zones: canada(rate("Standard", 9, 4), ...more) });
  const other = (...rates: any[]) => ({ id: "other", zones: canada(...rates) });
  const small = { price: 10, quantity: 1 }, big = { price: 120, quantity: 1, shippingProfileId: "other" };
  const pay = (items: any[], profiles: any[]) => quoteShipping(items, { country: "Canada", state: "ON" }, profiles).map((q) => [q.name, q.price]);

  it("never shows a price beside the words Free delivery", () => {
    const profiles = [usual(), other(rate("Free delivery", 0, 0, { type: "free" }))];
    expect(pay([big], profiles)).toEqual([["Free delivery", 0]]);
    expect(pay([small, big], profiles)).toEqual([["Standard", 9]]);
    // The usual goods earned free delivery and the other thing didn't: what it costs alone, under its own name.
    expect(pay([{ price: 110, quantity: 1 }, big], [usual(rate("Free delivery", 0, 0, { type: "free", minPrice: 100 })), other(rate("Standard", 18, 8))])).toEqual([["Standard", 18]]);
  });
  it("always leaves a way to send it, never a dearer one", () => {
    const free = (name: string) => rate(name, 0, 0, { type: "free" });
    const packed = { id: "general-profile", handlingFee: 3, zones: canada(free("Free shipping")) };
    expect(pay([small, big], [packed, other(free("Free delivery"))]).map(([, price]) => price)).toEqual([3, 3]);
    expect(pay([small, big], [packed, other(free("Free delivery"), rate("Tracked", 5))]).map(([, price]) => price)).toEqual([3, 3, 8]);
  });
  it("promises the slower days that a lower price came with", () => {
    const days = (d: string) => ({ deliveryDays: d });
    const profiles = [{ id: "general-profile", zones: canada(rate("Free delivery", 0, 0, { type: "free", ...days("7-10") }), rate("Standard", 20, 4, days("1-2"))) }, other(rate("Standard", 10, 0, days("1-2")))];
    const [q] = quoteShipping([small, big], { country: "Canada", state: "ON" }, profiles);
    expect(q).toMatchObject({ name: "Standard", price: 10, deliveryDays: "7-10" });
    // At its own price the way keeps its own days.
    const same = [{ id: "general-profile", zones: canada(rate("Free delivery", 0, 0, { type: "free", ...days("7-10") }), rate("Standard", 10, 0, days("1-2"))) }, other(rate("Standard", 10, 0, days("1-2")))];
    expect(quoteShipping([small, big], { country: "Canada", state: "ON" }, same)).toMatchObject([{ price: 10, deliveryDays: "1-2" }]);
  });
  it("isn't dearer because something in it earned free delivery", () => {
    expect(pay([small, big], [usual(), other(rate("Standard", 18, 8, { freeOver: 100 }))])).toEqual(pay([small], [usual()]));
  });
});

describe("a parcel at a weight limit", () => {
  const limit = (maxWeight: number) => [{ id: "general-profile", zones: [{ id: "ca", name: "Canada", countries: ["CA"], rates: [
    { id: "a", name: "Parcel", type: "flat", enabled: true, base: 10, additional: 0, maxWeight }, { id: "b", name: "Big parcel", type: "flat", enabled: true, base: 22, additional: 0, minWeight: maxWeight + 1 }] }] }];
  const pay = (weight: string, quantity: number, max: number) => quoteShipping([{ price: 5, quantity, weightGrams: parseWeightGrams(weight) }], { country: "Canada", state: "ON" }, limit(max)).map((q) => q.price);
  it("is inside it, whatever the weight was typed in", () => {
    for (let i = 1; i <= 3000; i++) expect(pay(`${(i / 100).toFixed(2)} kg`, 1, i * 10)).toEqual([10]);
    // Five pounds as ten half pounds or ten 8 oz: 2267.96 g.
    expect([pay("0.5 lb", 10, 2268), pay("8 oz", 10, 2268), pay("2 lb", 1, 907)]).toEqual([[10], [10], [10]]);
    expect(pay("4.04 kg", 1, 4030)).toEqual([22]);
  });
});
