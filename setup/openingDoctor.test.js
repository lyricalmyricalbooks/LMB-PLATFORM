import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { diagnoseShopOpening } from "./openingDoctor.js";

describe("Shop Opening Doctor (O2.1)", () => {
  it("flags missing platform config, stale making rows, and expired locks", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    const report = diagnoseShopOpening({
      env: {},
      nudgeOk: false,
      now,
      signups: [
        { shopId: "moth-press", status: "making", lastTryAt: "2026-12-06T11:40:00Z" },
        { shopId: "owl-books", status: "queued", createdAt: "2026-12-06T11:50:00Z" },
      ],
      locks: [{ shopId: "moth-press", expiresAt: "2026-12-06T11:55:00Z" }],
    });

    assert.equal(report.healthy, false);
    assert.equal(report.stuckSignups.length, 2);
    assert.equal(report.checks.find(c => c.id === "jobs-nudge").ok, false);
    assert.equal(report.checks.find(c => c.id === "platform-email").ok, true);
    assert.match(diagnoseShopOpening().checks.find(c => c.id === "jobs-nudge").summary, /not been checked/);
    assert.equal(report.expiredLocks.length, 1);
    assert.ok(report.checks.some((c) => c.id === "shared-project" && c.severity === "block"));
  });

  it("reports healthy when config, nudge, signups, and locks are clean", () => {
    const report = diagnoseShopOpening({
      env: { SHARED_SHOPS_PROJECT: "lmb-shared-shops", SHARED_SHOPS_DOMAIN: "shops.example", PLATFORM_SENDER_EMAIL: "hello@example.com" },
      nudgeOk: true,
      signups: [{ shopId: "moth-press", status: "ready" }],
      locks: [],
    });

    assert.equal(report.healthy, true);
    assert.deepEqual(report.stuckSignups, []);
  });
});
