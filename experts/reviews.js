export const REVIEW_TARGETS = Object.freeze(["app", "expert"]);

/**
 * Validates a verified marketplace review for either an app or an expert listing.
 */
export function validateMarketplaceReview({ targetType, targetId, shopId, rating, body, verifiedUse }) {
  if (!REVIEW_TARGETS.includes(targetType)) {
    throw new Error("Review target must be an app or an expert.");
  }
  if (!String(targetId || "").trim() || !String(shopId || "").trim()) {
    throw new Error("Both listing id and shop id are required.");
  }
  if (verifiedUse !== true) {
    throw new Error("Only shops that have used this app or expert can leave a review.");
  }
  const stars = Number(rating);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    throw new Error("Rating must be a whole number from 1 to 5.");
  }
  const text = String(body || "").trim().slice(0, 500);
  if (text.length < 10) {
    throw new Error("Please write at least 10 characters in your review.");
  }
  return {
    targetType,
    targetId: String(targetId).trim(),
    shopId: String(shopId).trim(),
    rating: stars,
    body: text,
    verifiedUse: true,
  };
}

/**
 * Adds or updates one verified review per shop per app/expert listing.
 */
export function addMarketplaceReview(existingReviews, review) {
  const valid = validateMarketplaceReview(review);
  const next = [...(existingReviews || [])];
  const idx = next.findIndex(
    (r) =>
      r.targetType === valid.targetType &&
      r.targetId === valid.targetId &&
      r.shopId === valid.shopId,
  );
  if (idx >= 0) {
    next[idx] = valid;
  } else {
    next.push(valid);
  }
  return next;
}

/**
 * Computes rating distribution, average score, and verified badge status (>= 3 reviews & >= 4.5 avg).
 */
export function summarizeMarketplaceRatings(reviews, { targetType, targetId }) {
  const matching = (reviews || []).filter(
    (r) => r.targetType === targetType && r.targetId === targetId,
  );
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;

  for (const r of matching) {
    const star = Number(r.rating);
    if (star >= 1 && star <= 5) {
      distribution[star] += 1;
      sum += star;
    }
  }

  const count = matching.length;
  const average = count ? Math.round((sum / count) * 100) / 100 : 0;
  return {
    count,
    average,
    distribution,
    verifiedBadge: count >= 3 && average >= 4.5,
  };
}
