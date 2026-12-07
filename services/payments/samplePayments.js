// Sandboxed payments onboarding state override for the platform's own test shops (Pillar T3).
// When `row.testShop === true` and `row.samplePaymentsState` is set to a non-"live" state,
// `accountStatus` returns that simulated onboarding state without altering real Stripe test-card checkout.

export const SAMPLE_PAYMENT_STATES = Object.freeze(["not_started", "needs_details", "payouts_paused", "live"]);

/** Returns a simulated `accountStatus` payload when `row` is a test shop in a non-live sample state; else null. */
export function samplePaymentsStatus(row, fee = null) {
  if (row?.testShop !== true) return null;
  const state = row.samplePaymentsState;
  if (!state || state === "live" || !SAMPLE_PAYMENT_STATES.includes(state)) return null;

  const base = {
    accountId: row.payments?.accountId ?? "acct_sample_test",
    mode: "test",
    payoutSchedule: { interval: "daily", delayDays: 2 },
    platformFee: fee ?? null,
    sample: true,
  };

  if (state === "not_started") {
    return {
      ...base,
      chargesEnabled: false,
      payoutsEnabled: false,
      detailsSubmitted: false,
      requirementsDue: 3,
      needs: [
        { words: "Add your business details", pastDue: false },
        { words: "Add your bank account for payouts", pastDue: false },
        { words: "Confirm your identity", pastDue: false },
      ],
      deadline: null,
      pastDue: false,
      disabledReason: "requirements.past_due",
    };
  }
  if (state === "needs_details") {
    return {
      ...base,
      chargesEnabled: true,
      payoutsEnabled: false,
      detailsSubmitted: true,
      requirementsDue: 1,
      needs: [{ words: "Confirm your bank account or ID document", pastDue: false }],
      deadline: null,
      pastDue: false,
      disabledReason: null,
    };
  }
  // payouts_paused
  return {
    ...base,
    chargesEnabled: true,
    payoutsEnabled: false,
    detailsSubmitted: true,
    requirementsDue: 1,
    needs: [{ words: "Update your payout bank details", pastDue: true }],
    deadline: null,
    pastDue: true,
    disabledReason: "requirements.past_due",
  };
}
