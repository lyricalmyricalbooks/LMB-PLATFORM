// Nightly backup status and monthly restore-drill compliance radar (P2).

import { BACKUP_MAX_HOURS } from "../services/health/checks.js";
import { drillOnItsWay } from "../services/health/drillRequest.js";
import { drillMonth } from "../services/health/restoreDrill.js";
import { appsOf } from "../setup/later-steps.js";

export const STALE_BACKUP_HOURS = BACKUP_MAX_HOURS;
const HOUR_MS = 3_600_000;

/** Summarizes backup freshness and monthly restore-drill status across live non-deleted shops. */
export function summarizeBackupRadar({ rows = [], drillRequest = null, now = new Date() } = {}) {
  const nowMs = now.getTime();
  const shops = [];
  let lastDrill = null;

  for (const row of rows) {
    if (!row || row.status !== "live" || row.closing?.stage === "deleted") continue;
    const backup = row.health?.checks?.backup ?? null;
    const drill = row.restoreDrill ?? null;
    // The health probe runs more often than backups. Its timestamp is not evidence of a copy.
    const valid = at => typeof at === "string" && Date.parse(at) <= nowMs;
    const copies = appsOf(row).map(app => {
      const stamp = backup?.memo?.[app + "At"];
      const at = valid(stamp) ? stamp : null;
      return { app, at, stale: !at || nowMs - Date.parse(at) > STALE_BACKUP_HOURS * HOUR_MS };
    });
    // Older rows can carry a single explicit backup timestamp.
    const backupAt = copies.length && backup?.memo
      ? copies.every(copy => copy.at) ? copies.map(copy => copy.at).sort((a, b) => Date.parse(a) - Date.parse(b))[0] : null
      : valid(backup?.at) ? backup.at : null;
    const age = backupAt ? (nowMs - Date.parse(backupAt)) / HOUR_MS : null;
    const ageHours = age === null ? null : Math.floor(age * 10) / 10;
    const backupStale = age === null || age > STALE_BACKUP_HOURS;
    const backupOk = backup?.ok === true && !backupStale;
    const drillAt = valid(drill?.at) ? drill.at : null;

    if (drillAt && (!lastDrill || Date.parse(drill.at) > Date.parse(lastDrill.at))) {
      lastDrill = {
        shopId: row.shopId,
        pressName: row.pressName ?? row.shopId,
        at: drill.at,
        ok: drill.ok === true,
        folder: drill.folder ?? null,
        detail: drill.detail ?? null,
      };
    }

    shops.push({
      shopId: row.shopId,
      pressName: row.pressName ?? row.shopId,
      testShop: row.testShop === true,
      backupOk,
      backupStale,
      backupAt, copies, checkedAt: valid(row.health?.checkedAt) ? row.health.checkedAt : null,
      backupAgeHours: ageHours,
      backupDetail: backup?.detail ?? null,
      drillAt,
      drillOk: drill ? Boolean(drillAt && drill.ok === true) : null,
      drillCounts: drill?.counts ?? {},
      drillDetail: drill?.detail ?? null,
    });
  }

  const rank = (s) => (!s.backupOk ? 0 : s.drillOk === false ? 1 : !s.drillAt ? 2 : 3);
  shops.sort((a, b) => rank(a) - rank(b) || a.pressName.localeCompare(b.pressName));

  const passed = shops.filter((s) => s.drillOk).map((s) => drillMonth(new Date(s.drillAt)));
  return {
    lastDrill,
    // Asked for and not back yet, or already passed this month (one a month is enough): no button then.
    drillAsked: drillOnItsWay(drillRequest, { lastAt: lastDrill?.at, now }),
    drillDone: passed.includes(drillMonth(now)),
    asOf: now.toISOString(),
    maxHours: STALE_BACKUP_HOURS,
    counts: {
      needsReview: shops.filter(s => !s.backupOk || s.drillOk === false).length,
      totalLive: shops.length,
      healthyBackups: shops.filter((s) => s.backupOk).length,
      failingOrStale: shops.filter((s) => !s.backupOk).length,
      drilledCount: shops.filter((s) => Boolean(s.drillAt)).length,
      neverDrilled: shops.filter((s) => !s.drillAt).length,
    },
    shops,
  };
}
