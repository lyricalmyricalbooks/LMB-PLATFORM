import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildStuckSignupAlert, findStuckSignups } from "./stuckSignups.js";

describe("stuck-signup alerting (O6.1)", () => {
  it("detects stale queued/making/waiting signups and formats an operator alert", () => {
    const now = Date.parse("2026-12-06T15:00:00Z");
    const stuck = findStuckSignups(
      [
        { shopId: "ready-shop", status: "ready", createdAt: "2026-12-06T12:00:00Z" },
        { shopId: "fresh-shop", status: "queued", createdAt: "2026-12-06T14:58:00Z" },
        { shopId: "crashed-shop", status: "making", lastTryAt: "2026-12-06T14:40:00Z", failedStep: 4 },
        { shopId: "ssl-shop", status: "waiting", waitingSince: "2026-12-06T12:30:00Z", failedStep: 8 },
      ],
      now,
    );

    assert.equal(stuck.length, 2);
    assert.equal(stuck[0].shopId, "ssl-shop");
    assert.equal(stuck[1].severity, "urgent");

    const alert = buildStuckSignupAlert(stuck);
    assert.ok(alert);
    assert.match(alert.title, /2 shop openings need attention/);
    assert.equal(buildStuckSignupAlert([]), null);
  });
});
