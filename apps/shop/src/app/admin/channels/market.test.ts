// The marketplace page's own small rules: what can't go there, the figures of a listing, what the form starts with.
import { describe, expect, it } from "vitest";
import { listingFigures, missingDetails, notThere, priceThere, startDetails, toPack, type Ask } from "./market";
import { channelSales } from "./channelSales";

const mug = { id: "mug", title: "Blue mug", kind: "other", status: "published", retailPrice: 25 };

describe("what can go on a marketplace", () => {
  it("lets an ordinary product through and says plainly why another can't", () => {
    expect(notThere(mug)).toBe("");
    expect(notThere({ ...mug, isExample: true })).toBe("It's an example product");
    expect(notThere({ ...mug, status: "draft" })).toBe("It isn't for sale on your website");
    expect(notThere({ ...mug, retailPrice: 0 })).toBe("It has no price");
    expect(notThere({ ...mug, kind: "ebook" })).toBe("It's a download");
  });
  it("only turns away a product whose every choice is a download", () => {
    const choice = (id: string, digital: boolean) => ({ id, name: id, price: "10", stock: 2, digital });
    expect(notThere({ ...mug, variants: [choice("a", true), choice("b", true)] })).toBe("It's a download");
    expect(notThere({ ...mug, variants: [choice("a", true), choice("b", false)] })).toBe("");
  });
});

describe("listing figures", () => {
  it("adds the percent to the cent", () => { expect(priceThere(24, 12)).toBe(26.88); expect(priceThere(19.99, 0)).toBe(19.99); });
  it("shows the lowest price and every copy", () => {
    expect(listingFigures({ lines: [{ variantId: "a", price: 30, quantity: 2 }, { variantId: "b", price: 28, quantity: 0 }] })).toEqual({ price: 28, from: true, left: 2 });
    expect(listingFigures({ lines: [] })).toEqual({ price: 0, from: false, left: 0 });
  });
});

describe("the details it asks for", () => {
  const asks: Ask[] = [{ name: "Brand", own: true, values: [], value: "Moth" }, { name: "Type", own: false, values: ["Mug", "Cup"], value: "" }];
  it("starts from what was saved, else what the shop knows", () => {
    expect(startDetails(asks)).toEqual({ Brand: "Moth", Type: "" });
    expect(startDetails(asks, { Brand: ["Other"], Type: "Cup" })).toEqual({ Brand: "Other", Type: "Cup" });
  });
  it("drops an answer a closed list no longer has", () => { expect(startDetails(asks, { Type: "Bowl" }).Type).toBe(""); });
  it("names what is still empty", () => { expect(missingDetails(asks, { Brand: " ", Type: "Mug" })).toEqual(["Brand"]); });
});

describe("its orders", () => {
  const order = { id: "E1", total: 40, paymentStatus: "paid", status: "open", source: "ebay", referralSource: "ebay", marketplace: { place: "ebay" }, createdAt: "2026-12-23T12:00:00Z" } as any;
  it("counts the ones still to pack", () => {
    expect(toPack([order, { ...order, fulfillmentStatus: "shipped" }, { ...order, status: "cancelled" }, { ...order, marketplace: undefined }], "ebay")).toHaveLength(1);
  });
  it("counts in the sales by place", () => {
    expect(channelSales([order], [], Date.parse("2026-12-24T18:00:00Z")).of("ebay")).toMatchObject({ orders: 1, sold: 40 });
  });
});
