import test from "node:test";
import assert from "node:assert/strict";
import { pauseReview, runBook } from "./runbook.js";
import { releaseSummary } from "../services/release-runner/run-shared.js";

const at = "2026-12-16T00:00:00Z";
const now = new Date("2026-12-16T01:00:00Z");
const pause = { paused: true, automatic: true, version: "v1", at };
const failing = ["fresh", "old", "missing"].map(shopId => ({ shopId, checks: ["pages", "api"] }));
const state = { get: async key => key === "releasePause" ? pause : { version: "v1", stoppedAt: at, failing } };
const registry = { async getShop(id) {
  if (id === "missing") throw Error("offline");
  return { release: { version: "v2" }, health: {
    checkedAt: id === "fresh" ? now.toISOString() : "2026-12-16T00:10:00Z",
    checks: { pages: { ok: true }, api: { ok: false }, unrelated: { ok: false } }
  }};
} };

test("review preserves the pause and distinguishes recovered, failed and unavailable evidence", async () => {
  const result = await runBook({ state, registry, now: () => now }).releasesPaused();
  assert.equal(result.paused, true);
  assert.deepEqual(result.review.shops.map(s => s.checks.map(c => c.status)),
    [["passing", "failing"], ["unknown", "unknown"], ["unknown", "unknown"]]);
  assert.equal(result.review.shops[0].version, "v2");
});

test("manual or unmatched pauses never inherit evidence", async () => {
  for (const patch of [{ automatic: false }, { version: "other" }, { at: now.toISOString() }])
    assert.equal(await pauseReview({ ...pause, ...patch }, state, registry, now), null);
});

test("Actions shows counts and next steps without shop details", () => {
  const summary = releaseSummary({ paused: { ...pause, review: { shops: failing }, counts: { passing: 1, failing: 1, unknown: 4 } } });
  assert.match(summary, /1 passing, 1 failing, 4 without recent evidence/);
  assert.match(summary, /resume updates/);
  assert.doesNotMatch(summary, /fresh/);
});
