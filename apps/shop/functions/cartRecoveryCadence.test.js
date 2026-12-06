import { describe, it, expect } from "vitest";
const { nextRecoveryStep, HOUR_MS } = require("./cartRecoveryCadence");

describe("cartRecoveryCadence", () => {
  const baseTime = Date.parse("2026-12-01T12:00:00Z");

  it("stays single-step by default for backwards compatibility", () => {
    const cart1 = { updatedAt: new Date(baseTime - 2 * HOUR_MS).toISOString(), recovered: false };
    expect(nextRecoveryStep(cart1, { enabled: true }, baseTime)?.step).toBe(1);

    const cartSent = { ...cart1, notified: true, recoveryStepSent: 1 };
    expect(nextRecoveryStep(cartSent, { enabled: true }, baseTime + 30 * HOUR_MS)).toBeNull();
  });

  it("advances through 1h -> 24h -> 72h steps when multiStep is enabled and attaches incentive on step 3", () => {
    const cartCreated = new Date(baseTime).toISOString();
    const step1 = nextRecoveryStep({ updatedAt: cartCreated }, { multiStep: true, incentiveCode: "COMEBACK10" }, baseTime + 2 * HOUR_MS);
    expect(step1).toMatchObject({ step: 1, template: "abandoned_cart", includeIncentive: false });

    const afterStep1 = {
      updatedAt: cartCreated,
      recoveryStepSent: 1,
      notifiedAt: new Date(baseTime + 2 * HOUR_MS).toISOString(),
    };
    // Too soon after step 1 (< 18h gap / < 24h age)
    expect(nextRecoveryStep(afterStep1, { multiStep: true }, baseTime + 10 * HOUR_MS)).toBeNull();

    const step2 = nextRecoveryStep(afterStep1, { multiStep: true, incentiveCode: "COMEBACK10" }, baseTime + 25 * HOUR_MS);
    expect(step2).toMatchObject({ step: 2, template: "abandoned_cart_step2", includeIncentive: false });

    const afterStep2 = {
      updatedAt: cartCreated,
      recoveryStepSent: 2,
      notifiedAt: new Date(baseTime + 25 * HOUR_MS).toISOString(),
    };
    const step3 = nextRecoveryStep(afterStep2, { multiStep: true, incentiveCode: "COMEBACK10" }, baseTime + 73 * HOUR_MS);
    expect(step3).toMatchObject({
      step: 3,
      template: "abandoned_cart_step3",
      includeIncentive: true,
      incentiveCode: "COMEBACK10",
    });
  });

  it("never schedules recovery for recovered carts or carts older than 7 days", () => {
    expect(nextRecoveryStep({ updatedAt: new Date(baseTime).toISOString(), recovered: true }, { multiStep: true }, baseTime + 2 * HOUR_MS)).toBeNull();
    expect(nextRecoveryStep({ updatedAt: new Date(baseTime - 8 * 24 * HOUR_MS).toISOString() }, { multiStep: true }, baseTime)).toBeNull();
  });
});
