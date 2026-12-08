// Nightly backup status and monthly restore-drill compliance radar (P2).

export const STALE_BACKUP_HOURS = 48;
const HOUR_MS = 3_600_000;

/** Summarizes backup freshness and monthly restore-drill status across live non-deleted shops. */
export function summarizeBackupRadar({ rows = [], now = new Date() } = {}) {
  const nowMs = now.getTime();
  const shops = [];
  let lastDrill = null;

  for (const row of rows) {
    if (!row || row.status !== "live" || row.closing?.stage === "deleted") continue;
    const backup = row.health?.checks?.backup ?? null;
    const drill = row.restoreDrill ?? null;
    const backupAtMs = backup?.at ? Date.parse(backup.at) : NaN;
    const ageHours = Number.isFinite(backupAtMs) ? Math.max(0, Math.round((nowMs - backupAtMs) / HOUR_MS)) : null;
    const backupStale = ageHours === null || ageHours > STALE_BACKUP_HOURS;
    const backupOk = backup?.ok === true && !backupStale;

    if (drill?.at && (!lastDrill || Date.parse(drill.at) > Date.parse(lastDrill.at))) {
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
      backupAt: backup?.at ?? null,
      backupAgeHours: ageHours,
      backupDetail: backup?.detail ?? null,
      drillAt: drill?.at ?? null,
      drillOk: drill ? drill.ok === true : null,
      drillDetail: drill?.detail ?? null,
    });
  }

  const rank = (s) => (!s.backupOk ? 0 : s.drillOk === false ? 1 : !s.drillAt ? 2 : 3);
  shops.sort((a, b) => rank(a) - rank(b) || a.pressName.localeCompare(b.pressName));

  return {
    lastDrill,
    counts: {
      totalLive: shops.length,
      healthyBackups: shops.filter((s) => s.backupOk).length,
      failingOrStale: shops.filter((s) => !s.backupOk).length,
      drilledCount: shops.filter((s) => Boolean(s.drillAt)).length,
      neverDrilled: shops.filter((s) => !s.drillAt).length,
    },
    shops,
  };
}
