import { describe, it, expect } from "vitest";
import { resolveB2bUnitPrice, checkB2bOrderMoq, type B2bPriceList } from "./b2bPriceLists";

const indieBookstoreList: B2bPriceList = {
  id: "indie-stockist",
  name: "Indie Bookshop Tier",
  defaultPercentOff: 40,
  moqUnits: 10,
  moqAmount: 150,
  breaks: [
    { minQty: 25, percentOff: 45 },
    { minQty: 50, percentOff: 50 },
  ],
  productOverrides: {
    "special-mono": {
      fixedUnitPrice: 18,
      breaks: [{ minQty: 20, fixedUnitPrice: 15 }],
    },
  },
};

describe("b2bPriceLists", () => {
  it("applies product overrides, volume breaks, and list defaults cleanly", () => {
    expect(resolveB2bUnitPrice({ retailPrice: 30, bookId: "std-1", quantity: 5, priceList: indieBookstoreList })).toEqual({
      unitPrice: 18,
      percentOff: 40,
      tierApplied: null,
    });
    expect(resolveB2bUnitPrice({ retailPrice: 30, bookId: "std-1", quantity: 25, priceList: indieBookstoreList })).toEqual({
      unitPrice: 16.5,
      percentOff: 45,
      tierApplied: 25,
    });
    expect(resolveB2bUnitPrice({ retailPrice: 30, bookId: "special-mono", quantity: 20, priceList: indieBookstoreList })).toEqual({
      unitPrice: 15,
      percentOff: 50,
      tierApplied: 20,
    });
  });

  it("never prices above retail or below zero", () => {
    const res = resolveB2bUnitPrice({
      retailPrice: 10,
      bookId: "special-mono",
      quantity: 1,
      priceList: indieBookstoreList,
    });
    expect(res.unitPrice).toBe(10);
  });

  it("checks MOQ units and subtotal", () => {
    expect(checkB2bOrderMoq([{ price: 18, quantity: 6 }], indieBookstoreList)).toEqual({
      ok: false,
      missingUnits: 4,
      missingAmount: 42,
    });
    expect(checkB2bOrderMoq([{ price: 18, quantity: 10 }], indieBookstoreList)).toEqual({
      ok: true,
      missingUnits: 0,
      missingAmount: 0,
    });
  });
});
