import { freeAddressPreview } from "../services/domains/freeAddress.js";

import { TIPS } from "../services/trial-tips/index.js";
import { sellsBooks, sellsOf } from "../shared/sells/sells.js";

// Preserve the shop guide's order and completion rules, including optional tasks.
// Never send the first-week document or merchant-supplied URLs to the dashboard.
export function savedSetup(start, profile) {
  const progress = start?.progress;
  if (!Array.isArray(progress?.steps) || !Array.isArray(progress.done)) return null;
  const done = new Set(progress.done);
  const steps = [...new Set(progress.steps)]
    .filter(id => typeof id === "string" && Object.hasOwn(TIPS, id))
    .map(id => ({ id, hash: TIPS[id].hash, done: done.has(id) }));
  return steps.length ? { books: sellsBooks(sellsOf(start, profile)), steps } : null;
}

export const ONBOARDING_STEPS = Object.freeze([
  { id: "add-first-product", label: "Add your first item or import your list", minutes: 5 },
  { id: "preview-website", label: "Preview your shop behind its staging address", minutes: 4 },
  { id: "run-test-checkout", label: "Try a practice order at checkout", minutes: 5 },
  { id: "connect-domain", label: "Connect your own web address when ready", minutes: 5 },
]);

/**
 * Builds the contextual first-48-hour onboarding plan for a new press.
 */
export function buildOnboardingPlan(
  press,
  { hasProducts = false, hasPreviewed = false, hasTestOrder = false, hasDomain = false, now = Date.now() } = {},
) {
  const doneMap = {
    "add-first-product": Boolean(hasProducts),
    "preview-website": Boolean(hasPreviewed),
    "run-test-checkout": Boolean(hasTestOrder),
    "connect-domain": Boolean(hasDomain),
  };

  const steps = ONBOARDING_STEPS.map((s) => ({ ...s, done: doneMap[s.id] }));
  const pending = steps.filter((s) => !s.done);
  const completedCount = steps.length - pending.length;
  const nextStep = pending[0] ?? null;

  const previewSteps = steps.slice(0, 3);
  const minutesToPreview = previewSteps
    .filter((s) => !s.done)
    .reduce((sum, s) => sum + s.minutes, 0);

  const startedMs = press?.createdAt ? Date.parse(press.createdAt) : now;
  const hoursSinceStart = Number.isFinite(startedMs)
    ? Math.max(0, Math.round(((now - startedMs) / 3600_000) * 10) / 10)
    : 0;
  const within48Hours = hoursSinceStart <= 48;
  const needsNudge = hoursSinceStart >= 24 && !hasPreviewed;

  return {
    steps,
    completedCount,
    totalSteps: steps.length,
    nextStep,
    minutesToPreview,
    hoursSinceStart,
    within48Hours,
    needsNudge,
    nextActionLabel: nextStep ? nextStep.label : "Your shop is ready for visitors.",
  };
}

/**
 * Builds parallel staging preview details so merchants can test everything safely before cutover.
 */
export function buildStagingPreview({
  pressName = "",
  freeName = "",
  shopDomain = "colophon.shop",
  customDomain = "",
  hasProducts = false,
  hasTestOrder = false,
} = {}) {
  const host = freeAddressPreview(pressName, shopDomain, freeName) || `preview.${shopDomain}`;
  const stagingUrl = `https://${host}`;
  const liveCustomDomain = String(customDomain || "").trim().toLowerCase() || null;

  const blockingChecks = [];
  if (!hasProducts) blockingChecks.push("Add at least one item to your shop.");
  if (!hasTestOrder) blockingChecks.push("Run one practice order to check your checkout.");
  if (!liveCustomDomain) blockingChecks.push("Add your own web address settings before switching over.");

  return {
    stagingUrl,
    liveCustomDomain,
    readyForCutover: blockingChecks.length === 0,
    blockingChecks,
  };
}
