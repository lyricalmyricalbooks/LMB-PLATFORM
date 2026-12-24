// What Refer a shop gives each side (shopReferrals.js), as the control room sets it (Marketing › Refer a shop; services/settings.js
// `referrals`): a number of months' fee, or a set amount in cents in each shop's own currency.

/** One month's fee each, and at most twelve free months a year for the shop doing the inviting (Julian, 24 December 2026). */
export const DEFAULT_OFFER = Object.freeze({ months: 1, cents: 0, yearlyCap: 12 });

/** The offer with every value usable: whole numbers, or the normal ones. */
export function settleOffer(offer) {
  const whole = (value, fallback) => (Number.isInteger(value) && value >= 0 ? value : fallback);
  return { months: whole(offer?.months, DEFAULT_OFFER.months) || DEFAULT_OFFER.months, cents: whole(offer?.cents, 0), yearlyCap: whole(offer?.yearlyCap, DEFAULT_OFFER.yearlyCap) };
}

/** A shop id, as signup/form.js makes them. */
export const SHOP_ID = /^[a-z][a-z0-9-]{2,62}$/;
