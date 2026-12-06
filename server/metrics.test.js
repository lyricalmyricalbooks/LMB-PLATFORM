import { test } from "node:test";
import assert from "node:assert/strict";
import { createMetrics } from "./metrics.js";

test("metrics records RED stats, computes percentiles, and prunes old minutes", () => {
  let clock = Date.parse("2026-12-06T12:00:00Z");
  const metrics = createMetrics({ now: () => clock });

  for (const ms of [10, 20, 30, 40, 50, 100, 200]) {
    metrics.record({ route: "/api/plans", status: 200, durationMs: ms });
  }
  metrics.record({ route: "/api/payments/pay123", status: 502, durationMs: 450 });
  metrics.record({ route: "/api/payments/pay456", status: 400, durationMs: 15 });

  const snap = metrics.snapshot();
  assert.equal(snap.total, 9);
  assert.equal(snap.errors5xx, 1);
  assert.equal(snap.errors4xx, 1);
  assert.equal(snap.availabilityPct, 88.89);
  assert.equal(snap.p95Ms, 450);
  assert.equal(snap.routes[0].route, "/api/payments/*");

  clock += 61 * 60 * 1000;
  const expired = metrics.snapshot();
  assert.equal(expired.total, 0);
  assert.equal(expired.availabilityPct, 100);
});
