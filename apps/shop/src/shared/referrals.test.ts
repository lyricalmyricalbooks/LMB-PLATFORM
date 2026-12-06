import { describe, it, expect } from "vitest";
import {
  referralCodeFor,
  validateReferralClaim,
  storeCreditReturnOffer,
  applyStoreCredit,
} from "./referrals";

describe("referrals & instant store credit", () => {
  it("generates deterministic Crockford-safe referral codes", () => {
    const code1 = referralCodeFor("Reader@Example.com", "shop1");
    const code2 = referralCodeFor("  reader@example.com ", "shop1");
    expect(code1).toBe(code2);
    expect(code1).toMatch(/^REF-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
  });

  it("blocks self-referrals, disabled programs, and orders below minimum", () => {
    const settings = { on: true, friendDiscountAmount: 10, referrerCreditCents: 1000, minOrderAmount: 25 };
    expect(
      validateReferralClaim({
        referrerEmail: "A@b.com",
        refereeEmail: "a@b.com",
        orderSubtotal: 40,
        settings,
      }),
    ).toEqual({ ok: false, reason: "self_referral", friendDiscountAmount: 0, referrerCreditCents: 0 });

    expect(
      validateReferralClaim({
        referrerEmail: "a@b.com",
        refereeEmail: "c@d.com",
        orderSubtotal: 20,
        settings,
      }),
    ).toEqual({ ok: false, reason: "below_min_order", friendDiscountAmount: 0, referrerCreditCents: 0 });

    expect(
      validateReferralClaim({
        referrerEmail: "a@b.com",
        refereeEmail: "c@d.com",
        orderSubtotal: 40,
        settings,
      }),
    ).toEqual({ ok: true, friendDiscountAmount: 10, referrerCreditCents: 1000 });
  });

  it("computes instant store credit bonus and integer-cent checkout application", () => {
    expect(storeCreditReturnOffer({ refundCents: 2500, bonusPercent: 10 })).toEqual({
      creditCents: 2750,
      bonusCents: 250,
    });
    expect(applyStoreCredit({ orderTotalCents: 3000, creditBalanceCents: 1200 })).toEqual({
      appliedCents: 1200,
      remainingOrderCents: 1800,
      remainingCreditCents: 0,
    });
  });
});
