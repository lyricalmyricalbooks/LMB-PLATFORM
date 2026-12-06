import { describe, expect, it } from "vitest";
import { cleanProductSubscription, STRIPE_INTERVALS, subscriptionUnitPrice } from "./productSubscriptions";

describe("productSubscriptions", () => {
  it("normalizes intervals and clamps discount percentage", () => {
    expect(cleanProductSubscription({ enabled: true, intervals: ["3m", "2w", "invalid"], discountPercent: 15 })).toEqual({
      enabled: true,
      intervals: ["2w", "3m"],
      discountPercent: 15,
    });
    expect(cleanProductSubscription({ enabled: true, intervals: [], discountPercent: 90 }).discountPercent).toBe(50);
  });

  it("computes discounted unit price and Stripe recurring intervals", () => {
    const cfg = cleanProductSubscription({ enabled: true, intervals: ["1m"], discountPercent: 10 });
    expect(subscriptionUnitPrice(25, cfg)).toBe(22.5);
    expect(STRIPE_INTERVALS["2w"]).toEqual({ interval: "week", interval_count: 2 });
    expect(STRIPE_INTERVALS["3m"]).toEqual({ interval: "month", interval_count: 3 });
  });
});
