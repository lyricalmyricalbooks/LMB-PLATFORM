// Multi-step abandoned-cart recovery cadence (1h -> 24h -> 72h).
// Preserves 100% backwards compatibility when `settings.multiStep !== true` (1 reminder per address).

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MIN_GAP_BETWEEN_STEPS_MS = 18 * HOUR_MS;
const MAX_CART_AGE_MS = 7 * DAY_MS;

const CART_RECOVERY_STEPS = Object.freeze([
  Object.freeze({ step: 1, delayMs: 1 * HOUR_MS, template: "abandoned_cart", includeIncentive: false }),
  Object.freeze({ step: 2, delayMs: 24 * HOUR_MS, template: "abandoned_cart_step2", includeIncentive: false }),
  Object.freeze({ step: 3, delayMs: 72 * HOUR_MS, template: "abandoned_cart_step3", includeIncentive: true }),
]);

/**
 * Determines the next recovery email step due for `cartDoc` at `nowMs`, or `null` if none is due.
 */
function nextRecoveryStep(cartDoc, settings = {}, nowMs = Date.now()) {
  if (!cartDoc || cartDoc.recovered === true) return null;
  if (settings && settings.enabled === false) return null;

  const updatedAtMs = Date.parse(cartDoc.updatedAt || cartDoc.createdAt || "");
  if (!Number.isFinite(updatedAtMs)) return null;
  const ageMs = nowMs - updatedAtMs;
  if (ageMs < 0 || ageMs > MAX_CART_AGE_MS) return null;

  const sentStep = Math.max(0, Math.floor(Number(cartDoc.recoveryStepSent || (cartDoc.notified ? 1 : 0))));
  const multiStep = Boolean(settings && settings.multiStep === true);
  if (!multiStep && sentStep >= 1) return null;

  const targetStep = CART_RECOVERY_STEPS.find((s) => s.step === sentStep + 1);
  if (!targetStep) return null;
  if (ageMs < targetStep.delayMs) return null;

  if (sentStep > 0 && cartDoc.notifiedAt) {
    const lastSentMs = Date.parse(cartDoc.notifiedAt);
    if (Number.isFinite(lastSentMs) && nowMs - lastSentMs < MIN_GAP_BETWEEN_STEPS_MS) {
      return null;
    }
  }

  return {
    ...targetStep,
    ...(targetStep.includeIncentive && settings?.incentiveCode ? { incentiveCode: String(settings.incentiveCode).trim() } : {}),
  };
}

module.exports = {
  CART_RECOVERY_STEPS,
  nextRecoveryStep,
  HOUR_MS,
  MIN_GAP_BETWEEN_STEPS_MS,
  MAX_CART_AGE_MS,
};
