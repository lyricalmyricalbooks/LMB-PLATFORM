import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { catalogUnitPrice } = require("./catalogPrice");
import { catalogUnitPrice as clientPrice } from "../src/app/CartContext";

describe("catalogUnitPrice (server)", () => {
  it("never charges a zero or negative sale price, even as a string", () => {
    expect(catalogUnitPrice({ isOnSale: true, salePrice: "0", retailPrice: 20 })).toBe(20);
    expect(catalogUnitPrice({ isOnSale: true, salePrice: -5, retailPrice: 20 })).toBe(20);
    expect(catalogUnitPrice({ isOnSale: true, salePrice: "12.5", retailPrice: 20 })).toBe(12.5);
    expect(catalogUnitPrice({ isOnSale: false, salePrice: 12, retailPrice: 20 })).toBe(20);
  });

  it("refuses an edition with no price instead of charging $0", () => {
    for (const price of [undefined, null, ""]) expect(catalogUnitPrice({ retailPrice: 20 }, { price })).toBeNaN();
    expect(catalogUnitPrice({ retailPrice: 20 }, { price: "0" })).toBe(0);
    expect(catalogUnitPrice({ retailPrice: 20 }, { price: 15 })).toBe(15);
  });

  it("matches the storefront's rule for every case", () => {
    const books = [
      { isOnSale: true, salePrice: "0", retailPrice: 20 },
      { isOnSale: true, salePrice: 9, retailPrice: 20 },
      { isOnSale: true, salePrice: -1, retailPrice: "18" },
      { retailPrice: undefined },
    ];
    const variants = [undefined, { price: "" }, { price: null }, { price: 7 }, { price: "0" }];
    for (const book of books) for (const variant of variants) {
      expect(Object.is(catalogUnitPrice(book, variant), clientPrice(book, variant))).toBe(true);
    }
  });
});

describe("a combination's own sale price (sizes and colours plan step 5)", () => {
  const now = new Date("2026-12-03T12:00:00Z");
  const tee = { isOnSale: true, retailPrice: 30, saleEndsAt: "2026-12-10" };
  it("is charged only while the product's sale is on and below the combination's price, the same on both sides", () => {
    const cases = [
      [tee, { price: 30, salePrice: 24 }, 24],
      [{ ...tee, isOnSale: false }, { price: 30, salePrice: 24 }, 30],
      [{ ...tee, saleEndsAt: "2026-12-01" }, { price: 30, salePrice: 24 }, 30],
      [tee, { price: 30, salePrice: 30 }, 30],
      [tee, { price: 30, salePrice: 0 }, 30],
      [tee, { price: 30, salePrice: "" }, 30],
      [tee, { price: 30 }, 30],
      [tee, { price: "", salePrice: 10 }, NaN],
    ];
    for (const [book, variant, want] of cases) {
      expect(catalogUnitPrice(book, variant, now)).toEqual(want);
      expect(clientPrice(book, variant, now)).toEqual(want);
    }
  });
});
