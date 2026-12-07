import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { planActivationNudge } from "./activationNudges.js";

describe("first-48-hour activation nudges (O6.2)", () => {
  it("picks the single next unfinished milestone and stops once live or already sent", () => {
    const start = "2026-12-05T00:00:00Z";
    const t15h = Date.parse("2026-12-05T15:00:00Z");
    const first = planActivationNudge({ shopId: "moth-press" }, { createdAt: start, hasProducts: false, now: t15h });
    assert.equal(first?.milestone, "add-first-item");

    const alreadySent = planActivationNudge(
      { shopId: "moth-press" },
      { createdAt: start, hasProducts: false, sentMilestones: ["add-first-item"], now: t15h },
    );
    assert.equal(alreadySent, null);

    const t26h = Date.parse("2026-12-06T02:00:00Z");
    const second = planActivationNudge(
      { shopId: "moth-press" },
      { createdAt: start, hasProducts: true, hasPracticeOrder: false, now: t26h },
    );
    assert.equal(second?.milestone, "try-practice-order");

    const live = planActivationNudge(
      { shopId: "moth-press" },
      { createdAt: start, hasProducts: true, hasPracticeOrder: false, isLive: true, now: t26h },
    );
    assert.equal(live, null);
  });
});
