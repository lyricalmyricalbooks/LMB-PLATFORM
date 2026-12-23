import { describe, expect, it } from "vitest";
import { discountTicket, ticketTone } from "./discountTicket";

const now = "2026-12-23";
describe("discountTicket", () => {
  it("puts the offer first, then who gets it, the uses and the end", () => {
    expect(discountTicket({ method: "code", type: "percentage", value: 10, minOrderAmount: 30, isActive: true, usageCount: 34, usageLimit: 100, expiryDate: "2027-01-31" }, [], now))
      .toEqual({ offer: "10% off", who: "Orders over CA$30", used: 34, limit: 100, when: "Until Jan 31, 2027", live: true });
    expect(discountTicket({ method: "code", type: "fixed", value: 5, isActive: false }, [], now)).toMatchObject({ offer: "CA$5 off", who: "Anyone with the code", when: "Paused", live: false });
    expect(discountTicket({ method: "automatic", type: "freeship", isActive: true }, [], now)).toMatchObject({ offer: "Free shipping", who: "Every order", when: "No end date" });
  });
  it("names products, gifts and steps, and says when a discount starts, ends or runs out", () => {
    const books = [{ id: "b", title: "Oak stool" }];
    expect(discountTicket({ type: "gift", giftBookId: "b", method: "automatic", isActive: true, minOrderAmount: 50 }, books, now)).toMatchObject({ offer: "Free gift", who: "Oak stool, orders over CA$50" });
    expect(discountTicket({ type: "bogo", buyQuantity: 2, getQuantity: 1, isActive: true, startDate: "2026-12-26", appliesTo: "products", selectedProducts: ["b"] }, books, now)).toMatchObject({ offer: "Buy 2, get 1 free", who: "Oak stool", when: "Starts Dec 26", live: false });
    expect(discountTicket({ type: "tiered", tiers: [{ minSpend: 50, value: 10 }], isActive: true, expiryDate: "2026-11-01" }, [], now)).toMatchObject({ who: "10% off over CA$50", when: "Ended Nov 1" });
    expect(discountTicket({ type: "percentage", value: 5, isActive: true, usageCount: 3, usageLimit: 3, onePerCustomer: true }, [], now)).toMatchObject({ who: "Once per customer", when: "Used up", live: false });
  });
});

it("says a pick any three offer in big letters", () => {
  const t = discountTicket({ type: "set", method: "automatic", buyQuantity: 3, value: 60, appliesTo: "products", selectedProducts: ["a", "b", "c", "d"], isActive: true });
  expect(t.offer).toMatch(/^Any 3 for .*60$/);
  expect(t.who).toBe("4 books");
});

describe("a ticket's colour", () => {
  it("goes by what the shopper gets", () => {
    expect(["percentage", "fixed", "freeship", "bogo", "set", "tiered", "gift", undefined].map(ticketTone)).toEqual(["mint", "mint", "sky", "apricot", "apricot", "apricot", "lilac", "mint"]);
  });
});
