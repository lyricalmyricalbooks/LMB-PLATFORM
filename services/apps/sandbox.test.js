import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { alertSignature } from "./alerts.js";
import { buildSampleAlertEvent, createSandboxShop, planAlertReplay, SANDBOX_TTL_DAYS } from "./sandbox.js";

describe("developer sandbox & alert replay (BB 13.6)", () => {
  it("creates an isolated 14-day sandbox shop with live payments disabled", () => {
    const now = new Date("2026-12-01T00:00:00Z");
    const sbx = createSandboxShop({ makerId: "maker_1", label: "Zine Sync Dev", now });
    assert.ok(sbx.sandboxId.startsWith("sbx_"));
    assert.equal(sbx.isolated, true);
    assert.equal(sbx.livePaymentsDisabled, true);
    assert.equal(sbx.seededProducts, 12);
    const diffDays = (Date.parse(sbx.expiresAt) - Date.parse(sbx.createdAt)) / 86_400_000;
    assert.equal(diffDays, SANDBOX_TTL_DAYS);
  });

  it("builds signed sample alert events and validates topic names", () => {
    const fingerprint = "a".repeat(64);
    const sample = buildSampleAlertEvent({
      topic: "orders/paid",
      shopId: "shop_1",
      secretFingerprintHex: fingerprint,
    });
    assert.equal(sample.headers["X-Colophon-Topic"], "orders/paid");
    assert.equal(sample.headers["X-Colophon-Signature"], alertSignature(fingerprint, sample.body));
    assert.throws(() => buildSampleAlertEvent({ topic: "not/a_topic" }));
  });

  it("replays failed and given_up alerts while leaving delivered alerts untouched", () => {
    const alerts = [
      { id: "a1", status: "delivered", tries: 1 },
      { id: "a2", status: "failed", tries: 3 },
      { id: "a3", status: "given_up", tries: 7 },
    ];
    const plan = planAlertReplay(alerts, { maxBatch: 25, now: new Date("2026-12-06T12:00:00Z") });
    assert.equal(plan.replayed.length, 2);
    assert.equal(plan.replayed[0].status, "waiting");
    assert.equal(plan.replayed[0].tries, 0);
    assert.equal(plan.untouched.length, 1);
    assert.equal(plan.untouched[0].id, "a1");
  });
});
