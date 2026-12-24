import { describe, expect, it } from "vitest";
import { cleanPoNumber, cleanTradeRules, countsAsTradeOrder, piecesByProduct, tradeLadder, tradePriceSteps, tradeShort, tradeUnitPrice } from "./tradeRules";

const rules = cleanTradeRules({ percentOff: 40, steps: [{ minQty: 36, percentOff: 50 }, { minQty: 12, percentOff: 45 }], minFirst: 250, minNext: 100, asks: true });
const bowl = { retailPrice: 22 };
const price = (line: any, r = rules) => tradeUnitPrice({ book: bowl, basePrice: 22, quantity: 1, ...line }, r);

describe("trade rules", () => {
  it("tidies what was saved and drops a step that saves nothing", () => {
    expect(rules.steps.map((s) => s.minQty)).toEqual([12, 36]);
    expect(cleanTradeRules({ percentOff: 40, steps: [{ minQty: 12, percentOff: 30 }, { minQty: 0, percentOff: 60 }] }).steps).toEqual([]);
    expect(cleanTradeRules(null)).toEqual({ percentOff: 0, steps: [], minFirst: 0, minNext: 0, asks: false });
    expect(cleanTradeRules({ percentOff: 400, minFirst: -5, minNext: "x" })).toMatchObject({ percentOff: 90, minFirst: 0, minNext: 0 });
    expect(tradeLadder(rules)).toHaveLength(3);
    expect(tradeLadder(cleanTradeRules({}))).toEqual([]);
  });

  it("costs less the more is bought", () => {
    expect([1, 11, 12, 35, 36].map((quantity) => price({ quantity }))).toEqual([13.2, 13.2, 12.1, 12.1, 11]);
    expect(tradePriceSteps({ book: bowl, basePrice: 22 }, rules)).toEqual([{ minQty: 1, price: 13.2 }, { minQty: 12, price: 12.1 }, { minQty: 36, price: 11 }]);
  });

  it("keeps a product's own trade price whatever the amount, and a size pays its share of it", () => {
    expect(price({ own: 15, quantity: 50 })).toBe(15);
    expect(price({ own: 11, variant: { price: 44 }, basePrice: 44 })).toBe(22);
    expect(tradePriceSteps({ book: bowl, own: 15, basePrice: 22 }, rules)).toEqual([{ minQty: 1, price: 15 }]);
  });

  it("is off the normal price, and never dearer than a sale", () => {
    expect(price({ basePrice: 20 })).toBe(13.2);
    expect(price({ basePrice: 12 })).toBeNull();
    expect(price({}, cleanTradeRules({}))).toBeNull();
    expect(price({ basePrice: NaN })).toBeNull();
  });

  it("gives something sold by the metre only the everyday saving", () => {
    expect(price({ book: { retailPrice: 22, amount: { unit: "m", step: 0.1, min: 0.5 } }, quantity: 40 })).toBe(13.2);
  });

  it("counts a product across its sizes, the smallest order, and who has ordered before", () => {
    expect(piecesByProduct([{ id: "a", quantity: 8 }, { id: "a", variantId: "s", quantity: 6 }, { id: "b" }, { id: "a", quantity: 1, promoGift: true }])).toEqual(new Map([["a", 14], ["b", 1]]));
    expect([tradeShort(212.35, 250), tradeShort(250, 250), tradeShort(1, 0)]).toEqual([37.65, 0, 0]);
    expect(countsAsTradeOrder({ paymentStatus: "paid" })).toBe(true);
    expect(countsAsTradeOrder({ paymentStatus: "paid", status: "cancelled" })).toBe(false);
    expect(countsAsTradeOrder({ paymentStatus: "unpaid" })).toBe(false);
    expect(cleanPoNumber("  HG-2041\n x ")).toBe("HG-2041 x");
    expect(cleanPoNumber({})).toBe("");
  });
});
