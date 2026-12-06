// Referral & Instant Store Credit rules shared between storefront and Cloud Functions.
// Pure: no Firebase, no DOM, no network.

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 unambiguous Crockford-style chars

export type ReferralSettings = {
  on?: boolean;
  friendDiscountAmount?: number;
  referrerCreditCents?: number;
  minOrderAmount?: number;
};

/** Deterministic 6-character referral code prefixed with REF- from email or UID + optional salt. */
export function referralCodeFor(emailOrUid: string, salt = ""): string {
  const input = `${String(emailOrUid || "").trim().toLowerCase()}|${salt}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  let code = "";
  let mixed = (BigInt(h1) << 32n) | BigInt(h2);
  for (let i = 0; i < 6; i++) {
    code += ALPHABET[Number(mixed & 31n)];
    mixed >>= 5n;
  }
  return `REF-${code}`;
}

export function validateReferralClaim(input: {
  referrerEmail: string;
  refereeEmail: string;
  orderSubtotal: number;
  settings?: ReferralSettings | null;
}): {
  ok: boolean;
  reason?: "disabled" | "invalid_email" | "self_referral" | "below_min_order";
  friendDiscountAmount: number;
  referrerCreditCents: number;
} {
  const settings = input.settings || {};
  if (!settings.on) {
    return { ok: false, reason: "disabled", friendDiscountAmount: 0, referrerCreditCents: 0 };
  }
  const refA = String(input.referrerEmail || "").trim().toLowerCase();
  const refB = String(input.refereeEmail || "").trim().toLowerCase();
  if (!refA || !refB || !refA.includes("@") || !refB.includes("@")) {
    return { ok: false, reason: "invalid_email", friendDiscountAmount: 0, referrerCreditCents: 0 };
  }
  if (refA === refB) {
    return { ok: false, reason: "self_referral", friendDiscountAmount: 0, referrerCreditCents: 0 };
  }
  const minOrder = Math.max(0, Number(settings.minOrderAmount || 0));
  if (Number(input.orderSubtotal || 0) < minOrder) {
    return { ok: false, reason: "below_min_order", friendDiscountAmount: 0, referrerCreditCents: 0 };
  }
  return {
    ok: true,
    friendDiscountAmount: Math.max(0, Math.round(Number(settings.friendDiscountAmount || 0) * 100) / 100),
    referrerCreditCents: Math.max(0, Math.round(Number(settings.referrerCreditCents || 0))),
  };
}

/** Calculates instant store credit offer for a return, including optional bonus % (clamped 0-50). */
export function storeCreditReturnOffer(input: {
  refundCents: number;
  bonusPercent?: number;
}): { creditCents: number; bonusCents: number } {
  const base = Math.max(0, Math.round(Number(input.refundCents) || 0));
  const pct = Math.min(50, Math.max(0, Number(input.bonusPercent) || 0));
  const bonusCents = Math.round((base * pct) / 100);
  return { creditCents: base + bonusCents, bonusCents };
}

/** Splits an order total against available store credit in exact integer cents. */
export function applyStoreCredit(input: {
  orderTotalCents: number;
  creditBalanceCents: number;
}): { appliedCents: number; remainingOrderCents: number; remainingCreditCents: number } {
  const total = Math.max(0, Math.round(Number(input.orderTotalCents) || 0));
  const balance = Math.max(0, Math.round(Number(input.creditBalanceCents) || 0));
  const appliedCents = Math.min(total, balance);
  return {
    appliedCents,
    remainingOrderCents: total - appliedCents,
    remainingCreditCents: balance - appliedCents,
  };
}
