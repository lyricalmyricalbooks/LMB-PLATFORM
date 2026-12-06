// GENERATED from src/shared/referrals.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Referral & Instant Store Credit rules shared between storefront and Cloud Functions.
// Pure: no Firebase, no DOM, no network.
Object.defineProperty(exports, "__esModule", { value: true });
exports.referralCodeFor = referralCodeFor;
exports.validateReferralClaim = validateReferralClaim;
exports.storeCreditReturnOffer = storeCreditReturnOffer;
exports.applyStoreCredit = applyStoreCredit;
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
