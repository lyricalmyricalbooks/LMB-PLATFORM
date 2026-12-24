// The monthly restore drill (plan 13.5). A backup nobody has restored is a hope, not a backup. Once a month the platform
// takes one live shop, restores its latest backup into a scratch database, counts the shop's books, orders and reviews
// there and in the live shop, writes the result on the shop's row, and removes the scratch database.
//
//   runRestoreDrill({ registry, backups, firestore, notify, config: { alertTo }, now, print })
//
// - `backups.latest(shopId)` -> { name: "backups/<day>/" } | null; `backups.restoreScratch(shopId, { folder })` ->
//   { database }; `backups.removeScratch(shopId, database)`; `firestore.count(shopId, database, collection)` -> number.
// - The result is the row's `restoreDrill: { at, ok, folder, counts: { <collection>: { restored, live } }, detail? }` and
//   the health check `drill` (so the control room's list of shops with a problem shows it, and a failure sends the same
//   `health-alert` email as any other check). It runs once per calendar month in Toronto, not on every call.
// - Only a shop with a backup is picked. The shop whose last drill is oldest goes first, so every shop is tried in turn;
//   a shop whose last drill failed goes before that, and a month counts as done only once a drill passed in it.
// - A shop in the shared system (docs/shared-system.md) has no project of its own: the shared project's nightly export
//   (nightly.js) is restored, and the shop's own folder (`shops/<id>/…`) is counted there and in the live database.
// - Nothing in the live shop is written: the scratch database is the only thing created, and it is always removed.
import { notLive } from "../release-runner/rings.js";
import { HEALTH_ALERT, nextState } from "./runner.js";

export const DRILL_COLLECTIONS = ["books", "orders", "reviews"];

/** The month in Toronto, `YYYY-MM`: the drill runs once per calendar month (scheduled on the 1st, server/schedules.js). */
export const drillMonth = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit" }).format(date);

const message = (error) => (error instanceof Error ? error.message : String(error));

/** A restored count matches the live one when it is within 10% (at least 5 documents): the live shop moved on since the backup. */
export function countsMatch(restored, live) {
  if (live > 0 && restored === 0) return false;
  return Math.abs(live - restored) <= Math.max(5, Math.ceil(live * 0.1));
}

/** Where a shop's backup and data are: its own project, or its folder in the shared project. */
export const placeOf = (row) => (row.shared === true ? { project: row.projectId, parent: `shops/${row.shopId}` } : { project: row.shopId, parent: null });

export async function runRestoreDrill({ registry, backups, firestore, notify, config = {}, now = () => new Date(), print = () => {}, collections = DRILL_COLLECTIONS, sampleCheck = null, platformProjectId = null }) {
  if (!config.alertTo) throw new Error("the restore drill needs an address to send alerts to (HEALTH_ALERT_TO)");
  const rows = (await registry.listShops()).filter((row) => !notLive(row));
  const drilledAt = (row) => Date.parse(row.restoreDrill?.at ?? 0) || 0;
  const failed = (row) => row.restoreDrill?.ok === false;
  const last = Math.max(0, ...rows.filter((row) => !failed(row)).map(drilledAt));
  // A calendar month, not a count of days: 1 March comes 28 days after 1 February, a few seconds short in a run's time.
  if (last && drillMonth(new Date(last)) === drillMonth(now())) return { ran: false, reason: "a backup already passed this month" };

  const candidates = [];
  for (const row of [...rows].sort((a, b) => failed(b) - failed(a) || drilledAt(a) - drilledAt(b))) {
    const latest = await backups.latest(placeOf(row).project).catch(() => null);
    if (latest) { candidates.push({ row, folder: latest.name }); break; }
  }
  if (!candidates.length) return { ran: false, reason: "no live shop has a backup to test yet" };

  const { row, folder } = candidates[0];
  const { project, parent } = placeOf(row);
  const at = now().toISOString();
  const counts = {};
  let detail = "";
  let scratch = null;
  try {
    scratch = (await backups.restoreScratch(project, { folder })).database;
    const where = parent ? { parent } : {};
    for (const collection of collections) {
      counts[collection] = { restored: await firestore.count(project, scratch, collection, where), live: await firestore.count(project, "(default)", collection, where) };
    }
    const wrong = Object.entries(counts).filter(([, c]) => !countsMatch(c.restored, c.live));
    if (wrong.length) detail = wrong.map(([name, c]) => `${name}: ${c.restored} restored, ${c.live} live`).join("; ");
    if (!detail && typeof sampleCheck === "function") {
      const check = await sampleCheck(project, scratch, "(default)", collections, where);
      if (check && check.ok === false) detail = check.detail || "restored sample fields did not match live";
    }
    if (!detail && platformProjectId) {
      const platLatest = await backups.latest(platformProjectId).catch(() => null);
      if (platLatest) {
        let platScratch = null;
        try {
          platScratch = (await backups.restoreScratch(platformProjectId, { folder: platLatest.name })).database;
          const restoredShops = await firestore.count(platformProjectId, platScratch, "shops", {});
          const liveShops = await firestore.count(platformProjectId, "(default)", "shops", {});
          if (!countsMatch(restoredShops, liveShops)) detail = `platform shops: ${restoredShops} restored, ${liveShops} live`;
        } finally {
          if (platScratch) await backups.removeScratch(platformProjectId, platScratch).catch(() => {});
        }
      }
    }
  } catch (error) {
    detail = `couldn't restore: ${message(error)}`;
  } finally {
    if (scratch) {
      try { await backups.removeScratch(project, scratch); } catch (error) { detail = `${detail ? `${detail}; ` : ""}the scratch copy ${scratch} was not removed: ${message(error)}`; }
    }
  }
  const ok = detail === "";

  const before = row.health?.checks?.drill;
  const { state, alert } = nextState("drill", before, ok ? { ok: true } : { ok: false, detail }, at);
  if (alert) {
    try {
      await notify.sendPlatform({
        kind: HEALTH_ALERT, to: config.alertTo, shopId: row.shopId,
        idempotencyKey: `health-${row.shopId}-drill-${alert}-${state.since}-${at}`,
        data: { pressName: row.pressName ?? row.shopId, shopId: row.shopId, check: "drill", state: alert, detail: state.detail ?? "", since: state.since },
      });
      if (alert === "recovered") delete state.alertedAt; else state.alertedAt = at;
    } catch (error) {
      print(`${row.shopId}: couldn't send the drill alert: ${message(error)}`);
      if (alert === "recovered") state.recoveryUnsent = true;
    }
  }
  await registry.recordEvent(row.shopId, { id: `drill-${at}`, kind: "restore-drill", ok, folder, counts, ...(detail ? { detail } : {}), at });
  const health = row.health ?? { checkedAt: at, ok: true, checks: {} };
  const checks = { ...health.checks, drill: state };
  await registry.updateShop(row.shopId, {
    restoreDrill: { at, ok, folder, counts, ...(detail ? { detail } : {}) },
    health: { ...health, ok: Object.values(checks).every((c) => c.ok), checks },
  });
  print(`${row.shopId}: restore drill ${ok ? "passed" : `failed: ${detail}`}`);
  return { ran: true, shopId: row.shopId, ok, counts, detail };
}
