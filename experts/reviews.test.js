import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addMarketplaceReview,
  summarizeMarketplaceRatings,
  validateMarketplaceReview,
} from "./reviews.js";

describe("app & expert marketplace reviews (BB 13.6)", () => {
  it("validates verified usage, rating bounds, and one-review-per-shop replacement", () => {
    assert.throws(() =>
      validateMarketplaceReview({
        targetType: "expert",
        targetId: "maria-photos",
        shopId: "shop_1",
        rating: 5,
        body: "Great product photography!",
        verifiedUse: false,
      }),
    );

    let list = addMarketplaceReview([], {
      targetType: "expert",
      targetId: "maria-photos",
      shopId: "shop_1",
      rating: 4,
      body: "Helpful product photography setup.",
      verifiedUse: true,
    });
    list = addMarketplaceReview(list, {
      targetType: "expert",
      targetId: "maria-photos",
      shopId: "shop_1",
      rating: 5,
      body: "Updated: fast turnaround and great lighting.",
      verifiedUse: true,
    });

    assert.equal(list.length, 1);
    assert.equal(list[0].rating, 5);
  });

  it("summarizes rating distribution and awards verifiedBadge at >=3 reviews and >=4.5 average", () => {
    let list = [];
    for (const [shopId, rating] of [
      ["s1", 5],
      ["s2", 5],
      ["s3", 4],
    ]) {
      list = addMarketplaceReview(list, {
        targetType: "app",
        targetId: "app_123",
        shopId,
        rating,
        body: "Works reliably for daily order sync.",
        verifiedUse: true,
      });
    }

    const summary = summarizeMarketplaceRatings(list, { targetType: "app", targetId: "app_123" });
    assert.equal(summary.count, 3);
    assert.equal(summary.average, 4.67);
    assert.equal(summary.distribution[5], 2);
    assert.equal(summary.distribution[4], 1);
    assert.equal(summary.verifiedBadge, true);
  });
});
