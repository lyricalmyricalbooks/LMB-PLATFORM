import { test } from "node:test";
import assert from "node:assert/strict";
import { controlRoomAdmins } from "./controlRoom.js";
import { createSecretsDesk, secretsRoutes } from "./secrets.js";

const NOW = Date.parse("2026-12-06T12:00:00Z");
const claims = { uid: "u1", email: "admin@example.com", email_verified: true, auth_time: Math.floor(NOW / 1000) - 30, firebase: { sign_in_provider: "google.com" } };
const admins = controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" });

test("secretsDesk returns rotation age metadata without secret values and blocks non-admins", async () => {
  const desk = createSecretsDesk({
    admins,
    metadataStore: {
      get: async () => [
        { name: "stripe-platform-live-key", rotatedAt: "2026-11-20T00:00:00Z" },
        { name: "trial-tips-secret", rotatedAt: "2026-01-01T00:00:00Z" },
      ],
    },
    now: () => new Date(NOW),
  });
  const routes = secretsRoutes(desk);
  const res = await routes["GET /api/control/secrets"](claims);
  assert.equal(res.secrets[0].stale, false);
  assert.equal(res.secrets[1].stale, true);
  assert.ok(res.secrets[1].ageDays > 90);
  await assert.rejects(() => routes["GET /api/control/secrets"]({ uid: "u2", email: "stranger@example.com", email_verified: true }), /control room/i);
});
