import { describe, it, expect } from "vitest";
import {
  computeVolumeTierDiscount,
  discountClass,
  canCombineDiscounts,
  evaluateStackedDiscounts,
} from "./discountMath";

// Generated CommonJS copies (must stay in sync via pnpm run build:shared)
const serverMath = require("../../functions/shared/discountMath");
const serverB2b = require("../../functions/shared/b2bPriceLists");
import { resolveB2bUnitPrice } from "./b2bPriceLists";

describe("Promotion Engine 2.0", () => {
  const items = [
    { id: "b1", price: 20, quantity: 3 },
    { id: "b2", price: 15, quantity: 2 },
  ]; // subtotal = 90, totalQty = 5
  const books = {
    b1: { categories: ["Poetry"] },
    b2: { categories: ["Essays"] },
  };

  it("computes volume tier discounts cleanly and matches server CJS", () => {
    const tiers = [
      { minQty: 3, type: "percentage" as const, value: 10 },
      { minQty: 5, type: "percentage" as const, value: 20 },
    ];
    expect(computeVolumeTierDiscount(tiers, items)).toBe(18);
    expect(serverMath.computeVolumeTierDiscount(tiers, items)).toBe(18);
  });

  it("enforces bidirectional stacking compatibility", () => {
    const prod = {
      id: "d-prod",
      type: "percentage",
      value: 20,
      appliesTo: "products",
      selectedProducts: ["b1"],
      combinesWith: { productDiscounts: false, orderDiscounts: true, shippingDiscounts: true },
    };
    const ord = {
      id: "d-ord",
      type: "percentage",
      value: 10,
      appliesTo: "all",
      combinesWith: { productDiscounts: true, orderDiscounts: false, shippingDiscounts: true },
    };
    const oneSided = {
      id: "d-one",
      type: "percentage",
      value: 10,
      appliesTo: "all",
    };
    expect(discountClass(prod)).toBe("product");
    expect(discountClass(ord)).toBe("order");
    expect(canCombineDiscounts(prod, ord)).toBe(true);
    expect(canCombineDiscounts(prod, oneSided)).toBe(false);
  });

  it("stacks product, order, and freeship discounts in order-independent fashion and matches server", () => {
    const prod = {
      id: "d-prod",
      type: "percentage",
      value: 20,
      appliesTo: "products",
      selectedProducts: ["b1"],
      combinesWith: { productDiscounts: false, orderDiscounts: true, shippingDiscounts: true },
    };
    const ord = {
      id: "d-ord",
      type: "percentage",
      value: 10,
      appliesTo: "all",
      combinesWith: { productDiscounts: true, orderDiscounts: false, shippingDiscounts: true },
    };
    const ship = {
      id: "d-ship",
      type: "freeship",
      value: 0,
      appliesTo: "all",
      combinesWith: { productDiscounts: true, orderDiscounts: true, shippingDiscounts: false },
    };

    // b1 subtotal = 60 -> 20% off = 12 -> remaining = 78 -> 10% order off = 7.8 -> totalDiscount = 19.8
    const r1 = evaluateStackedDiscounts([prod, ord, ship], items, books);
    const r2 = evaluateStackedDiscounts([ship, ord, prod], items, books);
    const rServer = serverMath.evaluateStackedDiscounts([prod, ord, ship], items, books);

    expect(r1.totalDiscount).toBe(19.8);
    expect(r1.freeShipping).toBe(true);
    expect(r2.totalDiscount).toBe(19.8);
    expect(rServer.totalDiscount).toBe(19.8);
    expect(rServer.freeShipping).toBe(true);
  });

  it("keeps B2B price resolution identical between client TS and generated server CJS", () => {
    const priceList = { id: "pl", name: "Stockist", defaultPercentOff: 35, breaks: [{ minQty: 12, percentOff: 45 }] };
    expect(resolveB2bUnitPrice({ retailPrice: 28, bookId: "b1", quantity: 12, priceList })).toEqual(
      serverB2b.resolveB2bUnitPrice({ retailPrice: 28, bookId: "b1", quantity: 12, priceList }),
    );
  });
});
