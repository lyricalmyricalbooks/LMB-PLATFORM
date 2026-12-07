import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { LEAVING_REASONS } from "./leaving.js";
import {
  DUNNING_SCHEDULE_DAYS,
  isSeasonalPauseActive,
  nextDunningStep,
  planSeasonalPause,
  saveOfferForLeavingReason,
  SEASONAL_PAUSE_MONTHS,
  shouldAutoResumePause,
} from "./retention.js";

describe("merchant churn prevention & dunning (BB 13.3)", () => {
  it("plans 1-3 month seasonal pauses and detects auto-resume", () => {
    assert.deepEqual(SEASONAL_PAUSE_MONTHS, [1, 2, 3]);
    const now = new Date("2026-12-01T00:00:00Z");
    const plan = planSeasonalPause({ status: "active", months: 2, monthlyCents: 2900, now });
    assert.equal(plan.hibernationFeeCents, 580);
    assert.deepEqual(plan.keepsAlive, ["domain", "catalog", "search-listings"]);
    assert.equal(isSeasonalPauseActive(plan, new Date("2026-12-15T00:00:00Z")), true);
    assert.equal(shouldAutoResumePause(plan, new Date("2027-02-02T00:00:00Z")), true);

    assert.throws(() => planSeasonalPause({ status: "canceled", months: 1, monthlyCents: 2900 }));
    assert.throws(() => planSeasonalPause({ status: "active", months: 6, monthlyCents: 2900 }));
  });

  it("progresses through 4 dunning steps and pauses after the last attempt", () => {
    assert.deepEqual(DUNNING_SCHEDULE_DAYS, [1, 3, 7, 14]);
    const failedAt = "2026-12-01T00:00:00Z";
    const s1 = nextDunningStep({ failedAt, attemptCount: 0, now: new Date("2026-12-02T01:00:00Z") });
    assert.equal(s1.tone, "gentle");
    assert.equal(s1.dueNow, true);
    assert.equal(s1.shouldPause, false);

    const s4 = nextDunningStep({ failedAt, attemptCount: 3, now: new Date("2026-12-15T01:00:00Z") });
    assert.equal(s4.tone, "final");
    assert.equal(s4.shouldPause, false);

    const exhausted = nextDunningStep({ failedAt, attemptCount: 4, now: new Date("2026-12-16T00:00:00Z") });
    assert.equal(exhausted.shouldPause, true);
    assert.equal(exhausted.graceOpen, false);
  });

  it("provides a tailored save offer for every leaving reason", () => {
    for (const reason of Object.keys(LEAVING_REASONS)) {
      const offer = saveOfferForLeavingReason(reason);
      assert.ok(offer.offer);
      assert.ok(offer.headline);
    }
    assert.equal(saveOfferForLeavingReason("price").offer, "pause-shop");
  });
});
