import { describe, expect, it } from "vitest";
import { thanksOfferBook } from "./thanksOfferPick";

const books = [
  { id: "a", title: "Bought", price: 20, relatedBookIds: ["b", "c"] },
  { id: "b", title: "Sold out", price: 5, stock: 0 },
  { id: "c", title: "Print", price: 18, stock: 4 },
  { id: "d", title: "Other", price: 9 },
];
const order = { paymentStatus: "paid", items: [{ id: "a", quantity: 1 }] };

describe("thank-you offer", () => {
  it("offers the first goes-well-with pick that can be added", () => {
    expect(thanksOfferBook(order, books)?.id).toBe("c");
  });
  it("offers nothing without a pick, before payment, or once it is bought", () => {
    expect(thanksOfferBook({ ...order, items: [{ id: "d" }] }, books)).toBeNull();
    expect(thanksOfferBook({ ...order, paymentStatus: "unpaid" }, books)).toBeNull();
    expect(thanksOfferBook({ ...order, items: [{ id: "a" }, { id: "c" }] }, books)).toBeNull();
  });
  it("shows a sample in the Studio preview", () => {
    expect(thanksOfferBook({ items: [{ id: "d" }] }, books, true)).not.toBeNull();
  });
});
