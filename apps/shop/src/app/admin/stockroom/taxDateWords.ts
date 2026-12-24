// How the Tax centre says a tax date: "Feb 1", and why it isn't the day everyone knows. Pure.
import { dateFormat } from "../../../shared/dateFormats";

const noon = (day: string) => new Date(`${day}T12:00:00Z`);
export const shortDay = (day: string, thisYear?: string) => dateFormat("en-US", { month: "short", day: "numeric", ...(thisYear && !day.startsWith(thisYear) ? { year: "numeric" } : {}), timeZone: "UTC" }).format(noon(day));
/** "Jan 31 is a Sunday", or "" when the date is the one the rule names. */
export function movedWords(due: string, named?: string): string {
  if (!named || named === due) return "";
  const day = noon(named).getUTCDay();
  return `${shortDay(named)} is a ${day === 0 || day === 6 ? dateFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(noon(named)) : "holiday"}`;
}
export const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : n < 45 ? `in ${n} days` : `in ${Math.round(n / 30.4)} months`);
