import { describe, expect, it } from "vitest";
import { deskProducts, deskProductTax } from "./deskProducts";
import { matchTaxRate } from "../app/features/site/taxRate";

const now = new Date("2026-12-31T15:00:00Z");
const rows = (...books: any[]) => deskProducts(books.map((b, i) => ({ id: `p${i}`, title: `P${i}`, retailPrice: 10, status: "published", ...b })), now);

describe("deskProducts", () => {
  it("lists products by the price and stock the shop really keeps, one row a size", () => {
    expect(rows({ title: "Oil", retailPrice: 25, trackInventory: true, stockLevel: 4 })[0]).toMatchObject({ key: "p0|", priceMinor: 2500, stock: 4, taxed: true });
    expect(rows({ title: "Tee", trackInventory: true, stockLevel: 3, variants: [{ id: "s", name: "Small", price: 30, stockLevel: 3 }, { id: "xl", name: "XL", price: 32, stockLevel: 0 }, { id: "no", name: "XS", price: 30, notMade: true }] })
      .map((p) => [p.key, p.variantName, p.priceMinor, p.stock])).toEqual([["p0|s", "Small", 3000, 3], ["p0|xl", "XL", 3200, 0]]);
  });

  it("follows a sale, and counts nothing when the shop doesn't", () => {
    expect(rows({ isOnSale: true, salePrice: 8 })[0].priceMinor).toBe(800);
    expect(rows({ stockLevel: 0 })[0].stock).toBeNull();
    expect(rows({ trackInventory: true, stockLevel: 0, allowBackorder: true })[0].stock).toBeNull();
  });

  it("leaves out what can't be handed over at the desk", () => {
    expect(rows({ status: "archived" }, { status: "draft" }, { isExample: true }, { comingSoon: true }, { productType: "giftCard" }, { digital: true }, { format: "E-book (PDF)" }, { retailPrice: 0 }, { amount: { unit: "m", step: 0.1 } }, { scheduleDate: "2027-02-01" })).toEqual([]);
  });

  it("sells the printed edition of a book that also has a download", () => {
    expect(rows({ format: "E-book (PDF)", variants: [{ id: "p", name: "Paperback", price: 20 }, { id: "e", name: "EPUB", price: 9 }] }).map((p) => p.variantId)).toEqual(["p"]);
  });

  it("lists every product, however many the shop has", () => {
    expect(rows(...Array.from({ length: 150 }, () => ({})))).toHaveLength(150);
  });
});

describe("deskProductTax", () => {
  const line = (over: any, quantity = 1) => ({ product: rows(over)[0], quantity });
  it("charges nothing when the shop collects none or has no rate for where it is", () => {
    expect(deskProductTax([line({})], 0, null, matchTaxRate).taxMinor).toBe(0);
    expect(deskProductTax([line({})], 0, { rates: [{ country: "Canada", region: "BC", rate: 12 }], country: "Canada", state: "ON" }, matchTaxRate).taxMinor).toBe(0);
  });
  it("taxes what is paid after the discount, once for the whole amount", () => {
    const place = { rates: [{ country: "Canada", region: "ON", rate: 13 }], country: "Canada", state: "ON" };
    expect(deskProductTax([line({ retailPrice: 0.99 }, 3)], 0, place, matchTaxRate)).toMatchObject({ taxMinor: 39, taxLines: [{ name: "HST ON", cents: 39 }] });
    expect(deskProductTax([line({})], 500, place, matchTaxRate).taxMinor).toBe(65);
    expect(deskProductTax([line({})], 1000, place, matchTaxRate).taxMinor).toBe(0);
    expect(deskProductTax([line({ chargeTax: false })], 0, place, matchTaxRate).taxMinor).toBe(0);
  });
});
