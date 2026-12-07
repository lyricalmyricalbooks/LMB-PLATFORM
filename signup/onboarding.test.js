import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildOnboardingPlan, buildStagingPreview, ONBOARDING_STEPS } from "./onboarding.js";

describe("first-48-hour onboarding & parallel staging (BB 13.2)", () => {
  it("estimates <= 15 minutes to preview for a fresh signup and nudges at 24 hours", () => {
    const start = Date.parse("2026-12-05T12:00:00Z");
    const fresh = buildOnboardingPlan({ createdAt: "2026-12-05T12:00:00Z" }, { now: start + 3600_000 });
    assert.equal(ONBOARDING_STEPS.length, 4);
    assert.ok(fresh.minutesToPreview <= 15);
    assert.equal(fresh.within48Hours, true);
    assert.equal(fresh.needsNudge, false);
    assert.equal(fresh.nextStep?.id, "add-first-product");

    const dayLater = buildOnboardingPlan(
      { createdAt: "2026-12-05T12:00:00Z" },
      { hasProducts: true, hasPreviewed: false, now: start + 26 * 3600_000 },
    );
    assert.equal(dayLater.needsNudge, true);
    assert.equal(dayLater.nextStep?.id, "preview-website");
  });

  it("builds staging preview URL and cutover readiness checklist", () => {
    const blocked = buildStagingPreview({
      pressName: "Moth Press",
      shopDomain: "colophon.shop",
      hasProducts: true,
      hasTestOrder: false,
    });
    assert.equal(blocked.stagingUrl, "https://moth-press.colophon.shop");
    assert.equal(blocked.readyForCutover, false);
    assert.equal(blocked.blockingChecks.length, 2);

    const ready = buildStagingPreview({
      pressName: "Moth Press",
      shopDomain: "colophon.shop",
      customDomain: "mothpress.ca",
      hasProducts: true,
      hasTestOrder: true,
    });
    assert.equal(ready.readyForCutover, true);
    assert.deepEqual(ready.blockingChecks, []);
  });
});
