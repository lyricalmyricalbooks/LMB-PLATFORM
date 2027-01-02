// A moment as the shop's owner reads it: the shop's own clock, whatever computer or country the admin is open in, with
// no seconds and no all-number dates (10/11 reads two ways). A plain day ("2026-12-26") is a day, not a moment: it never shifts.
import { dateFormat } from "../../shared/dateFormats";
import { shopTimeZone } from "../../shared/shopTimeZone";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
type When = string | number | Date | null | undefined;

function shown(at: When, options: Intl.DateTimeFormatOptions): string {
  if (at == null || at === "") return "";
  const plain = typeof at === "string" && DAY.test(at);
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? "" : dateFormat(undefined, { ...options, timeZone: plain ? "UTC" : shopTimeZone() }).format(d);
}

/** "Dec 26, 2026, 4:16 AM" */
export const shopMoment = (at: When) => shown(at, { dateStyle: "medium", timeStyle: "short" });
/** "4:16 AM" */
export const shopClock = (at: When) => shown(at, { hour: "numeric", minute: "2-digit" });
/** "Dec 26, 2026" */
export const shopDay = (at: When) => shown(at, { month: "short", day: "numeric", year: "numeric" });
/** "Dec 26", with the year only when it isn't this one. */
export const shopShortDay = (at: When, now: Date = new Date()) =>
  shown(at, { year: "numeric" }) === shown(now, { year: "numeric" }) ? shown(at, { month: "short", day: "numeric" }) : shopDay(at);
/** "Dec 26" within half a year either side, so a narrow column stays on one line in January; older days keep their year. */
export const shopNearDay = (at: When, now: Date = new Date()) =>
  Math.abs(new Date(at || NaN).getTime() - now.getTime()) < 182 * 86_400_000 ? shown(at, { month: "short", day: "numeric" }) : shopShortDay(at, now);
