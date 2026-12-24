// How often a repeat delivery goes, in the shop's own words (Text & labels), and a delivery day as a date.
import { getCopy } from "../../storeCopy";

const read = (every: string) => ({ n: Number.parseInt(every, 10) || 1, unit: every.endsWith("w") ? "Week" : "Month" });
/** "Every 2 weeks". */
export const everyWith = (copy: (key: string, vars?: Record<string, string | number>) => string, every: string): string => {
  const { n, unit } = read(every);
  return copy(`repeatEvery${unit}${n === 1 ? "" : "s"}`, { n });
};
export const everyWords = (design: any, every: string): string => everyWith((key, vars) => getCopy(design, key, vars), every);
/** "2 weeks", "Month". */
export function shortWords(design: any, every: string): string {
  const { n, unit } = read(every);
  return getCopy(design, `repeat${unit}${n === 1 ? "" : "s"}`, { n });
}

/** Today where the shopper is, as YYYY-MM-DD. */
export const todayHere = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
/** A delivery day (YYYY-MM-DD) in words: "Monday, January 25", or "January 25" without the weekday. */
export function dayWords(day: string, weekday = true, now = new Date(), month: "long" | "short" = "long"): string {
  const at = Date.parse(`${day}T12:00:00Z`);
  if (!Number.isFinite(at)) return "";
  const lang = typeof document !== "undefined" ? document.documentElement.lang : "";
  return new Intl.DateTimeFormat(/^fr/i.test(lang) ? "fr-CA" : lang || undefined, { timeZone: "UTC", month, day: "numeric", ...(weekday ? { weekday: "long" } : {}), ...(Number(day.slice(0, 4)) > now.getFullYear() + 1 ? { year: "numeric" } : {}) }).format(at);
}
/** "Jan 25": where several stand on one line. */
export const dayShort = (day: string) => dayWords(day, false, new Date(), "short");
