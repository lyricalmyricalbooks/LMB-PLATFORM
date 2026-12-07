export const STUCK_THRESHOLDS_MS = Object.freeze({
  queued: 10 * 60_000,
  making: 10 * 60_000,
  waiting: 2 * 3600_000,
});

/**
 * Finds signups stuck in queued, making, or waiting past their alert thresholds.
 */
export function findStuckSignups(signups = [], now = Date.now()) {
  const nowMs = typeof now === "number" ? now : Date.parse(now);
  const stuck = [];

  for (const row of signups) {
    if (!row || row.status === "ready") continue;
    let sinceIso = null;
    let threshold = 0;

    if (row.status === "queued") {
      sinceIso = row.createdAt || row.admittedAt;
      threshold = STUCK_THRESHOLDS_MS.queued;
    } else if (row.status === "making") {
      sinceIso = row.lastTryAt || row.createdAt;
      threshold = STUCK_THRESHOLDS_MS.making;
    } else if (row.status === "waiting") {
      sinceIso = row.waitingSince || row.lastTryAt;
      threshold = STUCK_THRESHOLDS_MS.waiting;
    } else if (row.status === "needs-help") {
      sinceIso = row.lastTryAt || row.createdAt;
      threshold = 0;
    } else {
      continue;
    }

    const sinceMs = Date.parse(sinceIso ?? "");
    const ageMs = Number.isFinite(sinceMs) ? Math.max(0, nowMs - sinceMs) : 0;
    if (row.status !== "needs-help" && (!Number.isFinite(sinceMs) || ageMs < threshold)) continue;

    const ageMinutes = Math.round(ageMs / 60_000);
    const severity = row.status === "needs-help" || row.status === "making" ? "urgent" : "warn";
    stuck.push({
      shopId: row.shopId,
      pressName: row.pressName || row.shopId,
      ownerEmail: row.ownerEmail || "",
      status: row.status,
      failedStep: row.failedStep ?? null,
      error: row.error ?? null,
      ageMinutes,
      severity,
      summary: `${row.shopId} (${row.status}${row.failedStep ? ` at step ${row.failedStep}` : ""}) stuck for ${ageMinutes}m`,
    });
  }

  return stuck.sort((a, b) => b.ageMinutes - a.ageMinutes);
}

/**
 * Formats an operator alert summary for stuck signups, or null when none are stuck.
 */
export function buildStuckSignupAlert(stuckList = []) {
  if (!stuckList.length) return null;
  const urgent = stuckList.filter((s) => s.severity === "urgent").length;
  return {
    title: `${stuckList.length} shop opening${stuckList.length === 1 ? "" : "s"} need attention${urgent ? ` (${urgent} urgent)` : ""}`,
    items: stuckList.map((s) => s.summary),
  };
}
