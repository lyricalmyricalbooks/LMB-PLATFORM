// Referral & Instant Store Credit rules shared between storefront and Cloud Functions.
// Pure: no Firebase, no DOM, no network.

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 unambiguous Crockford-style chars

export type ReferralSettings = {
  on?: boolean;
  /** What the friend gets: one of FRIEND_REWARDS. */
  friendReward?: string;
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

/** What a shop can give the friend, and the sharer (Marketing › Tell a friend). */
export const FRIEND_REWARDS = ["percent5", "percent10", "percent15", "freeship"] as const;
export const SHARER_REWARD_CENTS = [300, 500, 1000] as const;
export type FriendReward = (typeof FRIEND_REWARDS)[number];

export type ReferralProgram = { on: boolean; friendReward: FriendReward; rewardCents: number };

/** The shop's saved choices, with anything unknown replaced by the usual ones (10% off, $5). Off unless switched on. */
export function referralProgram(saved?: ReferralSettings | null): ReferralProgram {
  const friendReward = FRIEND_REWARDS.find((r) => r === saved?.friendReward) || "percent10";
  const rewardCents = SHARER_REWARD_CENTS.find((c) => c === Number(saved?.referrerCreditCents)) || 500;
  return { on: saved?.on === true, friendReward, rewardCents };
}

/** The friend's saving as an automatic offer, so it is priced by the same rules as the shop's own offers. */
export function referralOffer(program: ReferralProgram) {
  const free = program.friendReward === "freeship";
  return {
    id: "referral",
    method: "automatic",
    type: free ? "freeship" : "percentage",
    value: free ? null : Number(program.friendReward.replace("percent", "")),
    title: "From a friend",
  };
}

const CODE_RE = /^REF-[23456789A-HJ-NP-Z]{6}$/;

/** A link's `ref` as a referral code, or "" when it isn't one. */
export function cleanReferralCode(value: unknown): string {
  const code = String(value || "").trim().toUpperCase();
  return CODE_RE.test(code) ? code : "";
}

/** The friend's goods must come to at least twice the sharer's reward, so a tiny order can't be used to mint credit. */
export function referralRewardEarned(goodsCents: number, rewardCents: number): boolean {
  return Math.round(Number(goodsCents) || 0) >= rewardCents * 2;
}
