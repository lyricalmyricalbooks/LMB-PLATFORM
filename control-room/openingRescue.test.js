import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createOpeningRescue } from "./openingRescue.js";
import { fakeSignupStores } from "../signup/fakes.js";
import { fakeRegistry } from "../setup/fakes.js";

describe("Control Room stuck-shop rescue (O2.3)", () => {
  it("inspects stale making rows, releases locks, and force-resumes to queued", async () => {
    const stores = fakeSignupStores();
    const registry = fakeRegistry();
    const email = { sent: [], async sendPlatform(m) { this.sent.push(m); } };
    const nowMs = Date.parse("2026-12-06T12:00:00Z");

    await registry.createShop("moth-press", { shopId: "moth-press" });
    await registry.takeLock("moth-press", { runId: "crashed-run", expiresAt: "2026-12-06T11:50:00Z" });
    await stores.signups.set("moth-press", {
      shopId: "moth-press",
      ownerEmail: "owner@example.com",
      pressName: "Moth Press",
      status: "making",
      lastTryAt: "2026-12-06T11:40:00Z",
    });

    const rescue = createOpeningRescue({ signups: stores.signups, registry, email, now: () => new Date(nowMs) });
    const inspected = await rescue.inspectStuck("moth-press");
    assert.equal(inspected.staleMaking, true);
    assert.equal(inspected.lockExpired, true);
    assert.equal(inspected.recommendedAction, "force-resume");

    const resumed = await rescue.forceResume("moth-press");
    assert.equal(resumed.status, "queued");
    assert.equal((await stores.signups.get("moth-press")).status, "queued");
    assert.equal(await registry.readLock("moth-press"), null);
  });

  it("resends welcome email only for ready shops", async () => {
    const stores = fakeSignupStores();
    const registry = fakeRegistry();
    const email = { sent: [], async sendPlatform(m) { this.sent.push(m); } };
    await stores.signups.set("moth-press", {
      shopId: "moth-press",
      ownerEmail: "owner@example.com",
      pressName: "Moth Press",
      openUrl: "https://moth-press.shops.example/admin",
      status: "ready",
    });

    const rescue = createOpeningRescue({ signups: stores.signups, registry, email });
    const sent = await rescue.resendWelcome("moth-press");
    assert.equal(sent.ok, true);
    assert.equal(email.sent.length, 1);
  });
});
