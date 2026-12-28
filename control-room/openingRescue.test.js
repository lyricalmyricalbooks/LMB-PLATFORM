import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createOpeningRescue } from "./openingRescue.js";
import { fakeSignupStores } from "../signup/fakes.js";
import { fakeRegistry } from "../setup/fakes.js";

describe("Control Room stuck-shop rescue (O2.3)", () => {
  it("only releases expired locks before resuming setup", async () => {
    const stores = fakeSignupStores();
    const registry = fakeRegistry();
    const email = { sent: [], async send(shopId, m) { this.sent.push({ shopId, ...m }); } };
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
    const earlier = createOpeningRescue({ signups: stores.signups, registry, now: () => new Date(nowMs - 3600000) });
    await assert.rejects(earlier.forceResume("moth-press"), /still running/);
    assert.equal((await stores.signups.get("moth-press")).status, "making");
    const resumed = await rescue.forceResume("moth-press");
    assert.equal(resumed.status, "queued");
    assert.equal((await stores.signups.get("moth-press")).status, "queued");
    assert.equal(await registry.readLock("moth-press"), null);
  });

  it("never queues a sign-up whose free trial hasn't started, and leaves its lock alone", async () => {
    const nowMs = Date.parse("2026-12-28T12:00:00Z");
    for (const status of ["starting", "in-line", "later"]) {
      const stores = fakeSignupStores();
      const registry = fakeRegistry();
      await registry.createShop("moth-press", { shopId: "moth-press" });
      await registry.takeLock("moth-press", { runId: "crashed-run", expiresAt: "2026-12-28T11:50:00Z" });
      const row = { shopId: "moth-press", ownerEmail: "owner@example.com", pressName: "Moth Press", status };
      await stores.signups.set("moth-press", row);
      const rescue = createOpeningRescue({ signups: stores.signups, registry, now: () => new Date(nowMs) });
      await assert.rejects(rescue.forceResume("moth-press"), { status: 409 }, status);
      assert.deepEqual(await stores.signups.get("moth-press"), row, status);
      assert.equal((await registry.readLock("moth-press")).runId, "crashed-run", status);
    }
  });

  it("resends welcome email only for ready shops", async () => {
    const stores = fakeSignupStores();
    const registry = fakeRegistry();
    const email = { sent: [], async send(shopId, m) { this.sent.push({ shopId, ...m }); } };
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
    assert.equal(email.sent[0].kind, "owner-welcome");
    assert.equal(email.sent[0].links.shopAdmin, "https://moth-press.shops.example/admin");
    assert.equal(email.sent[0].shopId, "moth-press");
  });
});
