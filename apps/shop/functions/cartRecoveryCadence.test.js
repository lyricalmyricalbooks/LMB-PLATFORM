import { describe, it, expect } from "vitest";
const { nextRecoveryStep, anyReminderOn, HOUR_MS } = require("./cartRecoveryCadence");

const now = Date.parse("2026-12-10T12:00:00Z");
const ago = (hours) => new Date(now - hours * HOUR_MS).toISOString();
const ALL_ON = { abandoned_cart: {}, abandoned_cart_step2: { enabled: true }, abandoned_cart_step3: { enabled: true } };
const step = (cart, settings = ALL_ON) => nextRecoveryStep(cart, settings, now)?.step ?? null;

describe("which cart reminder is due", () => {
  it("a shop that never touched the page sends one, an hour after they leave", () => {
    expect(step({ updatedAt: ago(0.5) }, {})).toBeNull();
    expect(step({ updatedAt: ago(2) }, {})).toBe(1);
    expect(step({ updatedAt: ago(100), notified: true, notifiedAt: ago(99) }, {})).toBeNull();
    expect(step({ updatedAt: ago(2) }, { abandoned_cart: { enabled: false } })).toBeNull();
  });

  it("goes on to the second and the last once those are on, never two within 18 hours", () => {
    const one = { updatedAt: ago(25), recoveryStepSent: 1, notifiedAt: ago(24) };
    expect(nextRecoveryStep(one, ALL_ON, now)).toEqual({ step: 2, template: "abandoned_cart_step2" });
    expect(step({ ...one, notifiedAt: ago(5) })).toBeNull();
    expect(step({ ...one, updatedAt: ago(20) })).toBeNull();
    expect(step({ updatedAt: ago(73), recoveryStepSent: 2, notifiedAt: ago(48) })).toBe(3);
    expect(step({ updatedAt: ago(160), recoveryStepSent: 3, notifiedAt: ago(80) })).toBeNull();
  });

  it("skips one that is off", () => {
    expect(step({ updatedAt: ago(73), recoveryStepSent: 1, notifiedAt: ago(72) }, { ...ALL_ON, abandoned_cart_step2: { enabled: false } })).toBe(3);
    expect(step({ updatedAt: ago(30) }, { ...ALL_ON, abandoned_cart: { enabled: false } })).toBe(2);
    expect(anyReminderOn({ abandoned_cart: { enabled: false } })).toBe(false);
  });

  it("waits as long as the owner chose, and a wait that makes no sense is the usual one", () => {
    expect(step({ updatedAt: ago(4) }, { abandoned_cart: { waitHours: 6 } })).toBeNull();
    expect(step({ updatedAt: ago(7) }, { abandoned_cart: { waitHours: 6 } })).toBe(1);
    expect(step({ updatedAt: ago(2) }, { abandoned_cart: { waitHours: 999 } })).toBe(1);
  });

  it("never about a cart that was bought, passed over, or is older than 7 days", () => {
    expect(step({ updatedAt: ago(2), recovered: true })).toBeNull();
    expect(step({ updatedAt: ago(30), notified: true, notifySkipped: "throttled", notifiedAt: ago(28) })).toBeNull();
    expect(step({ updatedAt: ago(8 * 24) })).toBeNull();
    expect(step({ updatedAt: "nonsense" })).toBeNull();
  });
});
