// When a launch is, in the shop's own time and in words (pure, tested). Used by Products › Launches.
import { isoToTorontoLocal, SHOP_TZ, torontoLocalToIso } from "../../features/site/shopTime";

const DAY = 86400000;
const parts = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, ...opts }).formatToParts(new Date(iso)).map((p) => [p.type, p.value]));

/** "10 am", "2:30 pm", kept on one line. */
export function clockWords(iso: string): string {
  const p = parts(iso, { hour: "numeric", minute: "2-digit", hour12: true });
  return `${p.hour}${p.minute === "00" ? "" : `:${p.minute}`}\u00a0${String(p.dayPeriod).toLowerCase()}`;
}
/** "Friday, January 15", with the year when it isn't this one's or the next few months'. */
export function dayWords(iso: string, now = Date.now()): string {
  const far = Math.abs(Date.parse(iso) - now) > 300 * DAY;
  return new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, weekday: "long", month: "long", day: "numeric", ...(far ? { year: "numeric" } : {}) }).format(new Date(iso));
}
/** "Dec 3" */
export const shortDay = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, month: "short", day: "numeric" }).format(new Date(iso));

const dayNumber = (ms: number) => Math.floor(Date.parse(`${isoToTorontoLocal(new Date(ms).toISOString()).slice(0, 10)}T00:00Z`) / DAY);
/** Whole days on the shop's calendar from now until then: 0 is today. */
export const daysUntil = (iso: string, now = Date.now()) => dayNumber(Date.parse(iso)) - dayNumber(now);
/** "in 22 days", "tomorrow", "today" */
export function untilWords(iso: string, now = Date.now()): string {
  const days = daysUntil(iso, now);
  return days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
}
/** "Today", "Yesterday", "3 days ago", "Nov 2" */
export function agoWords(iso: string, now = Date.now()): string {
  if (!Number.isFinite(Date.parse(iso))) return "";
  const days = -daysUntil(iso, now);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 14 ? `${days} days ago` : shortDay(iso);
}
/** What the date box starts with: three weeks from now at 10 in the morning, in the shop's time. */
export const suggestedLocal = (now = Date.now()) => `${isoToTorontoLocal(new Date(now + 21 * DAY).toISOString()).slice(0, 10)}T10:00`;
/** Why this date can't be used, or "" when it can. */
export function dateProblem(local: string, now = Date.now()): string {
  const iso = torontoLocalToIso(local);
  if (!iso) return "Pick a day and a time.";
  return Date.parse(iso) > now ? "" : "Pick a time that's still ahead.";
}
