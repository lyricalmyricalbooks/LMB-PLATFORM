// GENERATED from src/shared/referrals.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Referral & Instant Store Credit rules shared between storefront and Cloud Functions.
// Pure: no Firebase, no DOM, no network.
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHARER_REWARD_CENTS = exports.FRIEND_REWARDS = void 0;
exports.referralCodeFor = referralCodeFor;
exports.validateReferralClaim = validateReferralClaim;
exports.storeCreditReturnOffer = storeCreditReturnOffer;
exports.applyStoreCredit = applyStoreCredit;
exports.referralProgram = referralProgram;
exports.referralOffer = referralOffer;
exports.cleanReferralCode = cleanReferralCode;
exports.referralRewardEarned = referralRewardEarned;
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 unambiguous Crockford-style chars
/** Deterministic 6-character referral code prefixed with REF- from email or UID + optional salt. */
function referralCodeFor(emailOrUid, salt = "") {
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
function validateReferralClaim(input) {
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
function storeCreditReturnOffer(input) {
    const base = Math.max(0, Math.round(Number(input.refundCents) || 0));
    const pct = Math.min(50, Math.max(0, Number(input.bonusPercent) || 0));
    const bonusCents = Math.round((base * pct) / 100);
    return { creditCents: base + bonusCents, bonusCents };
}
/** Splits an order total against available store credit in exact integer cents. */
function applyStoreCredit(input) {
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
exports.FRIEND_REWARDS = ["percent5", "percent10", "percent15", "freeship"];
exports.SHARER_REWARD_CENTS = [300, 500, 1000];
/** The shop's saved choices, with anything unknown replaced by the usual ones (10% off, $5). Off unless switched on. */
function referralProgram(saved) {
    const friendReward = exports.FRIEND_REWARDS.find((r) => r === saved?.friendReward) || "percent10";
    const rewardCents = exports.SHARER_REWARD_CENTS.find((c) => c === Number(saved?.referrerCreditCents)) || 500;
    return { on: saved?.on === true, friendReward, rewardCents };
}
/** The friend's saving as an automatic offer, so it is priced by the same rules as the shop's own offers. */
function referralOffer(program) {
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
function cleanReferralCode(value) {
    const code = String(value || "").trim().toUpperCase();
    return CODE_RE.test(code) ? code : "";
}
/** The friend's goods must come to at least twice the sharer's reward, so a tiny order can't be used to mint credit. */
function referralRewardEarned(goodsCents, rewardCents) {
    return Math.round(Number(goodsCents) || 0) >= rewardCents * 2;
}
