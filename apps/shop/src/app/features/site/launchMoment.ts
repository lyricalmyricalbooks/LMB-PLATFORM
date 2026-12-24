// A launch moment in words for a shopper, in the shop's own time (pure, tested): { day: "Friday", time: "10 am" }.
// A date a week or more away is said in full. A shopper whose clock reads something else is told whose time it is.
import { SHOP_TZ } from "./shopTime";

const WEEK = 6 * 86400000;

export function launchMoment(at: number, { now = Date.now(), lang = "en", zone = SHOP_TZ, theirs, near = false }: { near?: boolean; now?: number; lang?: string; zone?: string; theirs?: string } = {}): { day: string; time: string } {
  const french = lang.toLowerCase().startsWith("fr"), locale = french ? "fr-CA" : "en-US", when = new Date(at);
  const day = new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: "long", ...(at - now > WEEK ? { month: "long", day: "numeric" } : {}) } as Intl.DateTimeFormatOptions).format(when);
  // `near`: "today" and "tomorrow" by the shop's own calendar.
  const date = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date(ms));
  const days = near ? Math.round((Date.parse(date(at)) - Date.parse(date(now))) / 86400000) : NaN;
  const close = days === 0 ? (french ? "aujourd'hui" : "today") : days === 1 ? (french ? "demain" : "tomorrow") : "";
  const read = (timeZone?: string) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { ...(timeZone ? { timeZone } : {}), hour: "numeric", minute: "2-digit", hour12: true, day: "numeric" }).formatToParts(when).map((p) => [p.type, p.value]));
  const p = read(zone), t = read(theirs), sharp = p.minute === "00";
  const hour24 = Number(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", hourCycle: "h23" }).format(when));
  const clock = french ? `${hour24} h${sharp ? "" : ` ${p.minute}`}` : `${p.hour}${sharp ? "" : `:${p.minute}`} ${p.dayPeriod.toLowerCase()}`;
  const same = ["day", "hour", "minute", "dayPeriod"].every((k) => p[k] === t[k]);
  const name = same ? "" : new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "short" }).formatToParts(when).find((x) => x.type === "timeZoneName")?.value || "";
  return { day: close || day, time: name ? `${clock} ${name}` : clock };
}
