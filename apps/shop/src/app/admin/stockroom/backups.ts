// Settings › Backups: the one place for backups, downloads and exports in the combined admin. Pure words for its rows.
import type { BackupDay, BackupRecord } from "../backupStatus";
import type { LocalMeta } from "../localBackup";
import { dateFormat } from "../../../shared/dateFormats";
import { shopCalendarDay, shopTimeZone } from "../../../shared/shopTimeZone";
import { shopClock, shopShortDay } from "../shopMoments";

const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const DAY = 24 * 60 * 60 * 1000;
const hourOf = (t: number) => Number(dateFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: shopTimeZone() }).format(t));

/** "Today, 10:42", "Last night, 03:17", "Yesterday, 14:05" or "12 Nov, 03:17" (the shop's own clock). */
export function whenWords(iso: string | null | undefined, now = Date.now()): string {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "";
  const hour = hourOf(t);
  if (shopCalendarDay(t) === shopCalendarDay(now)) return `${hour < 6 ? "Last night" : "Today"}, ${shopClock(t)}`;
  if (shopCalendarDay(t) === shopCalendarDay(now - DAY)) return `${hour >= 20 ? "Last night" : "Yesterday"}, ${shopClock(t)}`;
  return `${shopShortDay(t, new Date(now))}, ${shopClock(t)}`;
}

/** The words for how often the downloadable copy runs: weekly in the shared system, with Colophon's copy every night. */
export function backupCadence(weekly: boolean) {
  return weekly
    ? { name: "Every week", sub: "Every week · kept 30 days · Colophon also backs up every night", card: "Weekly at 3:17 am. Kept 30 days. Colophon also backs up your shop every night.", drawer: "Every week. Kept 30 days. Colophon also backs up your shop every night." }
    : { name: "Every night", sub: "Every night · kept 30 days", card: "Nightly at 3:17 am. Kept 30 days.", drawer: "Every night. Kept 30 days." };
}

/** The backup's row: when it last worked, and what it holds. */
export function nightlyRow(record: BackupRecord | null | undefined, now = Date.now(), weekly = false) {
  const last = whenWords(record?.lastSuccessAt, now);
  const words = backupCadence(weekly);
  return { name: last || words.name, sub: last ? words.sub : "The first one runs tonight" };
}

/** The folder row: where the last copy went on this computer, or what it does. */
export function folderRow(meta: Pick<LocalMeta, "lastAt" | "folder">, supported: boolean, now = Date.now()) {
  if (!supported) return { sub: "Works in Chrome and Edge", tone: "neutral" as const, label: "Not here" };
  if (!meta.lastAt) return { sub: "A second copy on this computer", tone: "neutral" as const, label: "Off" };
  return { sub: `${meta.folder ? `${meta.folder} · ` : ""}last copy ${lower(whenWords(meta.lastAt, now))}`, tone: "success" as const, label: "On" };
}

/**
 * One mark per backup that should be there, oldest first: the last 14 days, or the last 5 weeks in the shared system,
 * where a shop's own copy is weekly. A good copy, one that didn't finish, or none (the shop may be newer than that).
 */
export function backupMarks(days: BackupDay[] | null, weekly = false, now = new Date()): Array<{ key: string; state: "ok" | "bad" | "none"; tip: string; axis: string }> {
  if (!days?.length) return [];
  const step = weekly ? 7 : 1, count = weekly ? 5 : 14;
  const noon = (back: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - back, 12));
  const good = (d: BackupDay) => d.complete === true || (d.complete === null && d.hasExport);
  const short = (at: Date) => at.toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
  return Array.from({ length: count }, (_, i) => {
    const back = (count - 1 - i) * step;
    const from = noon(back + step - 1), to = noon(back);
    const inside = days.filter((d) => d.day >= from.toISOString().slice(0, 10) && d.day <= to.toISOString().slice(0, 10));
    const best = inside.find(good) || inside[0];
    const state = !best ? "none" : good(best) ? "ok" : "bad";
    const name = best ? short(new Date(`${best.day}T12:00:00Z`)) : weekly ? `Week of ${short(from)}` : short(to);
    return { key: to.toISOString().slice(0, 10), state, tip: `${name}: ${state === "ok" ? "backed up" : state === "bad" ? "didn't finish" : "no backup"}`, axis: weekly ? short(best ? new Date(`${best.day}T12:00:00Z`) : from) : String(to.getUTCDate()) };
  });
}
