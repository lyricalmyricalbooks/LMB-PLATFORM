import { DEFAULT_SETTINGS } from "../services/settings.js";
import { isStaleMaking } from "../signup/shopMaker.js";

const STALLED_QUEUE_MS = 5 * 60_000;
const LONG_SSL_WAIT_MS = 2 * 3600_000;

/** The sign-ups that stopped half way: [{ shopId, status, ageMinutes, reason }]. */
export function stuckNow(signups, now = Date.now()) {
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
  return stuckSignups;
}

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
      ? "The server knows where to put new shops."
      : "New shops can't be made yet: the server hasn't been told where to put them.",
    fix: "Switch shop making on (ask Claude to do it).",
  });

  const hasSharedDomain = /\./.test(String(env.SHARED_SHOPS_DOMAIN || "").trim());
  checks.push({
    id: "shared-domain",
    ok: hasSharedDomain,
    severity: hasSharedDomain ? "ok" : "block",
    summary: hasSharedDomain
      ? "New shops get a free web address."
      : "New shops can't get a free web address yet: no address has been picked for them.",
    fix: "Pick the address new shops start on (ask Claude to set it).",
  });

  checks.push({
    id: "jobs-nudge",
    ok: nudgeOk === true,
    severity: nudgeOk === true ? "ok" : "warn",
    summary: nudgeOk === null ? "Whether a new shop starts right away has not been checked yet." : nudgeOk === true
      ? "A new shop starts being made right away."
      : "A new shop waits up to 5 minutes before it starts being made.",
    fix: "Ask Claude to check why new shops don't start right away.",
  });

  const hasEmail = Boolean(String(env.PLATFORM_SENDER_EMAIL ?? DEFAULT_SETTINGS.senderEmail).trim());
  checks.push({
    id: "platform-email",
    ok: hasEmail,
    severity: hasEmail ? "ok" : "warn",
    summary: hasEmail
      ? "Colophon's email is set up."
      : "Sign-in codes and welcome emails may not send: no sending address is set.",
    fix: "Set the address Colophon sends from (ask Claude to do it).",
  });

  const nowMs = typeof now === "number" ? now : Date.parse(now);
  const stuckSignups = stuckNow(signups, nowMs);

  const expiredLocks = (locks || []).filter((l) => l?.expiresAt && Date.parse(l.expiresAt) <= nowMs);
  checks.push({
    id: "stuck-signups",
    ok: stuckSignups.length === 0,
    severity: stuckSignups.length === 0 ? "ok" : "warn",
    summary: stuckSignups.length === 0
      ? "No sign-up is stuck."
      : stuckSignups.length === 1 ? "1 sign-up is stuck." : `${stuckSignups.length} sign-ups are stuck.`,
    fix: "Try it again from the list below.",
  });

  checks.push({
    id: "stale-locks",
    ok: expiredLocks.length === 0,
    severity: expiredLocks.length === 0 ? "ok" : "warn",
    summary: expiredLocks.length === 0
      ? "No shop setup was left half-finished."
      : expiredLocks.length === 1 ? "1 shop setup stopped part way." : `${expiredLocks.length} shop setups stopped part way.`,
    fix: "Try it again from the list below.",
  });

  const healthy = checks.every((c) => c.severity !== "block") && stuckSignups.length === 0;
  return { healthy, checks, stuckSignups, expiredLocks };
}
