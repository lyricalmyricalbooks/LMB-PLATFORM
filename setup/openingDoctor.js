import { DEFAULT_SETTINGS } from "../services/settings.js";
import { isStaleMaking } from "../signup/shopMaker.js";

const STALLED_QUEUE_MS = 5 * 60_000;
const LONG_SSL_WAIT_MS = 2 * 3600_000;

/**
 * Operator-facing pre-flight diagnostic for the shop-opening pipeline:
 * checks required platform configuration, nudge health, stuck signups, and stale locks.
 */
export function diagnoseShopOpening({
  env = {},
  signups = [],
  locks = [],
  nudgeOk = null,
  now = Date.now(),
} = {}) {
  const checks = [];

  const hasSharedProject = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(String(env.SHARED_SHOPS_PROJECT || "").trim());
  checks.push({
    id: "shared-project",
    ok: hasSharedProject,
    severity: hasSharedProject ? "ok" : "block",
    summary: hasSharedProject
      ? "Shared shops project is configured."
      : "SHARED_SHOPS_PROJECT is missing or malformed — new shops cannot open.",
    fix: "Set SHARED_SHOPS_PROJECT on the platform server.",
  });

  const hasSharedDomain = /\./.test(String(env.SHARED_SHOPS_DOMAIN || "").trim());
  checks.push({
    id: "shared-domain",
    ok: hasSharedDomain,
    severity: hasSharedDomain ? "ok" : "block",
    summary: hasSharedDomain
      ? "Shared shops domain is configured."
      : "SHARED_SHOPS_DOMAIN is missing — new shops cannot get a free web address.",
    fix: "Set SHARED_SHOPS_DOMAIN on the platform server.",
  });

  checks.push({
    id: "jobs-nudge",
    ok: nudgeOk === true,
    severity: nudgeOk === true ? "ok" : "warn",
    summary: nudgeOk === null ? "Immediate job start has not been checked on this server yet." : nudgeOk === true
      ? "Jobs server immediate nudge is reachable."
      : "Jobs server immediate nudge failed — signups fall back to the 5-minute schedule.",
    fix: "Check Cloud Run invoker permission on the jobs server for shop-maker.",
  });

  const hasEmail = Boolean(String(env.PLATFORM_SENDER_EMAIL ?? DEFAULT_SETTINGS.senderEmail).trim());
  checks.push({
    id: "platform-email",
    ok: hasEmail,
    severity: hasEmail ? "ok" : "warn",
    summary: hasEmail
      ? "Platform email sender is configured."
      : "Platform sender email is missing — sign-in codes and welcome emails may not send.",
    fix: "Set PLATFORM_SENDER_EMAIL and email provider settings.",
  });

  const nowMs = typeof now === "number" ? now : Date.parse(now);
  const stuckSignups = [];

  for (const row of signups) {
    if (!row || row.status === "ready" || row.status === "needs-help") continue;
    if (isStaleMaking(row, nowMs)) {
      const ageMinutes = Math.round((nowMs - Date.parse(row.lastTryAt)) / 60_000);
      stuckSignups.push({ shopId: row.shopId, status: row.status, ageMinutes, reason: "stale-making" });
    } else if (row.status === "queued" && row.createdAt && nowMs - Date.parse(row.createdAt) >= STALLED_QUEUE_MS) {
      const ageMinutes = Math.round((nowMs - Date.parse(row.createdAt)) / 60_000);
      stuckSignups.push({ shopId: row.shopId, status: row.status, ageMinutes, reason: "stalled-queue" });
    } else if (row.status === "waiting" && row.waitingSince && nowMs - Date.parse(row.waitingSince) >= LONG_SSL_WAIT_MS) {
      const ageMinutes = Math.round((nowMs - Date.parse(row.waitingSince)) / 60_000);
      stuckSignups.push({ shopId: row.shopId, status: row.status, ageMinutes, reason: "long-securing" });
    }
  }

  const expiredLocks = (locks || []).filter((l) => l?.expiresAt && Date.parse(l.expiresAt) <= nowMs);
  checks.push({
    id: "stuck-signups",
    ok: stuckSignups.length === 0,
    severity: stuckSignups.length === 0 ? "ok" : "warn",
    summary: stuckSignups.length === 0
      ? "No stuck signups."
      : `${stuckSignups.length} signup(s) need attention.`,
    fix: "Run shop-maker sweep or rescue the stuck shop in Control Room.",
  });

  checks.push({
    id: "stale-locks",
    ok: expiredLocks.length === 0,
    severity: expiredLocks.length === 0 ? "ok" : "warn",
    summary: expiredLocks.length === 0
      ? "No expired setup locks."
      : `${expiredLocks.length} expired setup lock(s) found.`,
    fix: "Clear expired locks or re-run the shop maker.",
  });

  const healthy = checks.every((c) => c.severity !== "block") && stuckSignups.length === 0;
  return { healthy, checks, stuckSignups, expiredLocks };
}
