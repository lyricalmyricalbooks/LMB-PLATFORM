import { describe, expect, it } from "vitest";
import { bagSet, liveSets, sampleSet, setFor, setShelf, shelfColumns } from "./pickSets";

const book = (id: string, price: number, extra: any = {}) => ({ id, title: id, slug: id, status: "published", retailPrice: price, stockLevel: 5, trackInventory: true, ...extra });
const offer = { id: "o", type: "set", method: "automatic", title: "Any three for $60", buyQuantity: 3, value: 60, appliesTo: "products", selectedProducts: ["a", "b", "c", "gone", "sold", "draft", "gift", "ed"] };
const books = [book("a", 24), book("b", 25), book("c", 26), book("sold", 20, { stockLevel: 0 }), book("draft", 20, { status: "draft" }), book("gift", 25, { productType: "giftCard" }),
  book("ed", 22, { variants: [{ id: "pb", name: "Paperback", price: 22, stockLevel: 2 }, { id: "hc", name: "Hardcover", price: 80, stockLevel: 2 }] }), book("other", 10)];
const map = new Map<string, any>(books.map((b) => [b.id, b]));
const line = (id: string, quantity = 1, extra: any = {}) => ({ id, title: id, price: map.get(id)!.retailPrice, quantity, ...extra });

describe("the shelf", () => {
  it("holds only what can be bought, in the owner's order, with the lowest-priced editions", () => {
    const shelf = setShelf(offer, books);
    expect(shelf.map((s) => s.book.id)).toEqual(["a", "b", "c", "ed"]);
    expect(shelf[3].editions.map((e) => [e.variant.id, e.price, e.most])).toEqual([["pb", 22, 2]]);
  });
  it("keeps the last row as full as it can", () => {
    expect([2, 6, 8, 10, 12, 15].map(shelfColumns)).toEqual([4, 6, 4, 5, 6, 5]);
  });
  it("makes a sample from the shop's own products, or none", () => {
    expect(sampleSet(books, "Any three")).toMatchObject({ type: "set", title: "Any three", buyQuantity: 3 });
    expect(sampleSet([], "Any three")).toBeNull();
  });
});

describe("which offers show", () => {
  it("leaves out other kinds, offers for one person and offers with no price", () => {
    expect(liveSets([offer, { ...offer, restricted: true }, { ...offer, value: 0 }, { type: "percentage", value: 10 }])).toEqual([offer]);
    expect(liveSets(null)).toEqual([]);
  });
  it("shows on a product only when it is on the shelf and can be in a set", () => {
    expect(setFor([offer], map.get("a"))).toBe(offer);
    expect(setFor([offer], map.get("other"))).toBeNull();
    expect(setFor([offer], map.get("gift"))).toBeNull();
  });
});

describe("the bag", () => {
  it("takes the saving off once the set is full", () => {
    expect(bagSet([offer], [line("a"), line("b"), line("c")], map)).toEqual({ offer, saving: 15, missing: 0 });
  });
  it("says how many are missing once one is in", () => {
    expect(bagSet([offer], [line("a", 2)], map)).toEqual({ offer, saving: 0, missing: 1 });
    expect(bagSet([offer], [line("other")], map)).toBeNull();
    expect(bagSet([offer], [], map)).toBeNull();
  });
  it("never shows the set's saving beside a bigger offer", () => {
    const half = { id: "h", type: "percentage", method: "automatic", title: "Half price", value: 50, appliesTo: "all" };
    expect(bagSet([offer, half], [line("a"), line("b"), line("c")], map)).toBeNull();
  });
});
