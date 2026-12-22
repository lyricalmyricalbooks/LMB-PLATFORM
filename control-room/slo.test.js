import { test } from "node:test";
import assert from "node:assert/strict";
import { createSloDesk, sloRoutes } from "./slo.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { createMetrics } from "../server/metrics.js";

const NOW = Date.parse("2026-12-06T12:00:00Z");
const claims = { uid: "u1", email: "admin@example.com", email_verified: true, auth_time: Math.floor(NOW / 1000) - 60, firebase: { sign_in_provider: "google.com" } };
const admins = controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" });

test("sloDesk returns RED snapshot for admins and blocks non-admins", async () => {
  const metrics = createMetrics({ now: () => NOW });
  metrics.record({ route: "/api/plans", status: 200, durationMs: 25 });
  const desk = createSloDesk({ admins, metrics, now: () => new Date(NOW) });
  const routes = sloRoutes(desk);

  const snap = await routes["GET /api/control/slo"](claims);
  assert.equal(snap.total, 1);
  assert.equal(snap.p95Ms, 25);

  await assert.rejects(() => routes["GET /api/control/slo"]({ uid: "u2", email: "stranger@example.com", email_verified: true }), /control room/i);
});
