import { describe, it, expect } from "vitest";
import { buildBuyBoxTrust } from "./buyBoxTransparency";

describe("buyBoxTransparency", () => {
  it("reports low-stock urgency, dispatch days, free shipping, and return window for physical books", () => {
    const res = buildBuyBoxTrust({
      price: 45,
      stock: 3,
      lowStockThreshold: 5,
      shipByDays: 2,
      freeShipThreshold: 40,
      returnDays: 14,
    });
    expect(res.stockBadge).toEqual({ tone: "warn", key: "buyBoxLowStock", vars: { count: 3 } });
    expect(res.shippingLine).toEqual({ key: "buyBoxShipsDays", vars: { days: 2 } });
    expect(res.freeShipLine).toEqual({ key: "buyBoxFreeShipQualified" });
    expect(res.returnLine).toEqual({ key: "buyBoxReturnsWindow", vars: { days: 14 } });
  });

  it("handles digital products and final sale (0 return days)", () => {
    const res = buildBuyBoxTrust({
      price: 12,
      stock: null,
      freeShipThreshold: 50,
      returnDays: 0,
      isDigital: true,
    });
    expect(res.stockBadge.key).toBe("buyBoxInstantDigital");
    expect(res.shippingLine.key).toBe("buyBoxShipsInstant");
    expect(res.freeShipLine).toBeNull();
    expect(res.returnLine).toEqual({ key: "buyBoxFinalSale" });
  });

  it("handles preorders with release dates and free-ship threshold hints", () => {
    const res = buildBuyBoxTrust({
      price: 20,
      stock: 50,
      freeShipThreshold: 60,
      isPreorder: true,
      releaseDate: "2026-12-20",
    });
    expect(res.stockBadge).toEqual({ tone: "info", key: "buyBoxPreorderDate", vars: { date: "2026-12-20" } });
    expect(res.shippingLine).toEqual({ key: "buyBoxShipsPreorder", vars: { date: "2026-12-20" } });
    expect(res.freeShipLine).toEqual({ key: "buyBoxFreeShipAway", vars: { threshold: "60.00" } });
  });
});
