import { describe, expect, it } from "vitest";
import { evaluateGoLiveGate, practiceModeBanner, starterDefaultsForCountry } from "./launchGate";

describe("launchGate (Pillar O5)", () => {
  it("returns country-matched starter defaults", () => {
    expect(starterDefaultsForCountry("US").currency).toBe("USD");
    expect(starterDefaultsForCountry("GB").currency).toBe("GBP");
    expect(starterDefaultsForCountry("CA").shippingZoneName).toBe("Canada");
  });

  it("evaluates the 5-point Go-Live Gate and blocks incomplete shops", () => {
    const blocked = evaluateGoLiveGate({
      publishedItemsWithPriceAndPhoto: 0,
      hasShippingOrPickup: true,
      paymentsConnected: false,
      policiesReviewed: true,
      contactEmailConfirmed: true,
    });
    expect(blocked.canGoLive).toBe(false);
    expect(blocked.passedCount).toBe(3);
    expect(blocked.blockers).toHaveLength(2);

    const ready = evaluateGoLiveGate({
      publishedItemsWithPriceAndPhoto: 3,
      hasShippingOrPickup: true,
      paymentsConnected: true,
      policiesReviewed: true,
      contactEmailConfirmed: true,
    });
    expect(ready.canGoLive).toBe(true);
    expect(ready.passedCount).toBe(5);
    expect(ready.blockers).toEqual([]);
  });

  it("formats plain-English practice-mode vs live-payments banners", () => {
    expect(practiceModeBanner({ practiceMode: true, paymentsConnected: false }).tone).toBe("info");
    expect(practiceModeBanner({ practiceMode: true, paymentsConnected: true }).tone).toBe("warning");
    expect(practiceModeBanner({ practiceMode: false, paymentsConnected: true, providerName: "Square" }).tone).toBe("success");
  });
});
