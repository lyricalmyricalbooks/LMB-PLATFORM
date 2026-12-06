// The nightly backup run (plan 4.3). A shop in its own project backs up its own database every night (its nightly backup
// function, systemStatus/backup); a shop in the shared system copies its folder once a week (17 November 2026, running
// cost cut 2), and the one export of the shared database below is its nightly backup. The platform adds:
// - the stockroom's own database (plan 1.20), which nothing in the stockroom backs up: exported every night;
// - a shared shop's database every night (one export of the shared project covers all its shops);
// - a single-project shop's database when its own backup has missed a night (no good one in STAND_IN_HOURS): a stand-in.
// Exports go to backups/<day>/ in the shop's bucket (clients/google.js `backups.run`), next to the shop's own. Each one
// is written on the registry row (`platformBackup: { shopAt?, stockroomAt? }`, read by the backup check in checks.js)
// and as a registry event. A failed export is an event too; the five-minute run's backup check then alerts on it.
// In the shared system (docs/shared-system.md) the export is of the shared project, made once for all its shops.
//
//   runNightlyBackups({ registry, backups, shopDb, now, print })
import { STOCKROOM_DATABASE } from "../../clients/shop.js";
import { appsOf } from "../../setup/later-steps.js";
import { notLive } from "../release-runner/rings.js";

export const STAND_IN_HOURS = 22;

const message = (error) => (error instanceof Error ? error.message : String(error));

export async function runNightlyBackups({ registry, backups, shopDb, now = () => new Date(), print = () => {}, stockroomDatabase = STOCKROOM_DATABASE, platformProjectId = null, platformState = null }) {
  const rows = (await registry.listShops()).filter((row) => !notLive(row));
  const results = [];
  // A shop in the shared system has no project of its own: one export of the shared project's database covers every
  // shop in it, so it runs once a night and each shop's row records it (a failure is each one's failure too).
  const exports = new Map();
  const exportOnce = (row, database) => {
    const project = row.shared === true ? row.projectId : row.shopId;
    const key = `${project} ${database}`;
    if (!exports.has(key)) exports.set(key, backups.run(project, { database }));
    return exports.get(key);
  };
  for (const row of rows) {
    const apps = appsOf(row);
    const done = {};
    const failed = [];
    const jobs = [];
    if (apps.includes("shop")) {
      // A shared shop copies its own folder only once a week (the shop's ownCopyDue), so the one export of the shared
      // database is every shared shop's nightly backup. A shop in its own project still gets it only as a stand-in.
      if (row.shared === true) jobs.push(["shopAt", "(default)"]);
      else {
        const own = await shopDb(row.shopId).get("systemStatus/backup").catch(() => null);
        const fresh = own?.lastSuccessAt && (now().getTime() - Date.parse(own.lastSuccessAt)) / 3_600_000 < STAND_IN_HOURS;
        if (!fresh) jobs.push(["shopAt", "(default)"]);
      }
    }
    if (apps.includes("stockroom")) jobs.push(["stockroomAt", stockroomDatabase]);
    for (const [field, database] of jobs) {
      const at = now().toISOString();
      try {
        const { name } = await exportOnce(row, database);
        done[field] = at;
        await registry.recordEvent(row.shopId, { id: `backup-${at}-${field}`, kind: "backup", database, ok: true, folder: name, at });
      } catch (error) {
        failed.push(database);
        await registry.recordEvent(row.shopId, { id: `backup-${at}-${field}`, kind: "backup", database, ok: false, error: message(error), at });
        print(`${row.shopId}: the ${database} backup failed: ${message(error)}`);
      }
    }
    if (Object.keys(done).length) await registry.updateShop(row.shopId, { platformBackup: { ...(row.platformBackup ?? {}), ...done } });
    results.push({ shopId: row.shopId, backedUp: Object.keys(done), failed });
  }
  let platformBackup = null;
  if (platformProjectId) {
    const at = now().toISOString();
    try {
      const { name } = await backups.run(platformProjectId, { database: "(default)" });
      platformBackup = { ok: true, at, folder: name };
    } catch (error) {
      platformBackup = { ok: false, at, error: message(error) };
      print(`${platformProjectId}: platform backup failed: ${message(error)}`);
    }
    if (platformState?.set) await platformState.set("platformBackup", platformBackup).catch(() => {});
  }
  return { shops: results, ok: results.every((r) => !r.failed.length) && (platformBackup ? platformBackup.ok : true), ...(platformBackup ? { platformBackup } : {}) };
}
