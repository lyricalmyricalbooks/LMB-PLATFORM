// Marketing › Newsletter › When should it go?: the times on offer, always on the shop's own clock (features/site/shopTime.ts),
// whatever clock the owner's computer is on. Pure.
import { isoToTorontoLocal, SHOP_TZ, torontoLocalToIso } from "../features/site/shopTime";
import { addDays, shopDayKey } from "../lib/shopDay";

export type WhenId = "now" | "tomorrow" | "weekend" | "other";
export type WhenChoice = { id: WhenId; label: string; at: string };

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TZ, ...opts }).format(new Date(iso));
const at = (day: string, time: string) => torontoLocalToIso(`${day}T${time}`) || "";
/** 0 Sunday to 6 Saturday, of a day key. */
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

export const clock = (iso: string) => fmt(iso, { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\.\s?/g, "").replace(/\s+/g, "\u00a0").toUpperCase();
/** "Wednesday, May 5", the way every other admin page writes a day. */
export const longDay = (iso: string) => `${fmt(iso, { weekday: "long" })}, ${fmt(iso, { month: "long" })} ${fmt(iso, { day: "numeric" })}`;
const shortDay = (iso: string) => `${fmt(iso, { weekday: "short" }).replace(".", "")}, ${fmt(iso, { month: "short" }).replace(".", "")} ${fmt(iso, { day: "numeric" })}`;

/** "Toronto time" */
export const zoneName = () => `${(SHOP_TZ.split("/").pop() || "").replace(/_/g, " ")} time`;

/** "today at 4:00 PM", "tomorrow at 9:00 AM", "on Saturday, May 8 at 10:00 AM". */
export function whenWords(iso: string, now = Date.now()): string {
  const day = shopDayKey(Date.parse(iso)), today = shopDayKey(now);
  return `${day === today ? "today" : day === addDays(today, 1) ? "tomorrow" : `on ${longDay(iso)}`} at ${clock(iso)}`;
}
/** `dayNamed`: the words beside it already name the day, so "Dec 26, 10:00 AM" is enough. */
export const shortWhen = (iso: string, dayNamed = false) => `${dayNamed ? shortDay(iso).replace(/^\S+\s/, "") : shortDay(iso)}, ${clock(iso)}`;

/** Now, tomorrow morning, and the next good morning after that: Saturday, or Monday when Saturday is today or tomorrow. */
export function whenChoices(now = Date.now()): WhenChoice[] {
  const today = shopDayKey(now);
  const toSaturday = (6 - weekday(today) + 7) % 7;
  const saturday = toSaturday > 1;
  const later = addDays(today, saturday ? toSaturday : toSaturday + 2);
  return [
    { id: "now", label: "Now", at: new Date(now).toISOString() },
    { id: "tomorrow", label: "Tomorrow morning", at: at(addDays(today, 1), "09:00") },
    { id: "weekend", label: saturday ? "Saturday morning" : "Monday morning", at: at(later, saturday ? "10:00" : "09:00") },
  ];
}

/** The next seven days, for the strip above the choices. */
export function weekDays(now = Date.now()): { key: string; name: string; number: string }[] {
  const today = shopDayKey(now);
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i);
    const noon = at(key, "12:00");
    return { key, name: fmt(noon, { weekday: "short" }).replace(".", ""), number: fmt(noon, { day: "numeric" }) };
  });
}

/** What the date box holds for a day tapped in the strip: that day, keeping the time already chosen (9:00 at first). */
export const onDay = (day: string, local: string) => `${day}T${/T(\d{2}:\d{2})$/.exec(local)?.[1] || "09:00"}`;
export const toLocal = isoToTorontoLocal;
export const fromLocal = torontoLocalToIso;
export const dayOf = (iso: string) => shopDayKey(Date.parse(iso));
