// Marketing › Search › What people searched (Julian's pick, 22 December 2026): turns Google Search Console's rows
// (functions/searchConsole.js op "report") into the shop's own page names, and picks the pages Google shows often that
// hardly anyone opens. Pure, so the rules are tested without Google.
import type { Ga4Range, SearchRow, SearchTotals } from "./googleAnalytics";

export const SEARCHED_PERIODS = [
  { days: 7, label: "Last 7 days", before: "the 7 days before" },
  { days: 28, label: "Last 28 days", before: "the 28 days before" },
  { days: 90, label: "Last 90 days", before: "the 90 days before" },
  { days: 365, label: "Last 12 months", before: "the year before" },
] as const;
export type SearchedDays = (typeof SEARCHED_PERIODS)[number]["days"];

export { rarelyOpened, searchedPlace, searchedRange, type SearchedPage, type SearchedPlace } from "../../shared/searchedPages";

/** The words people typed: those that brought people in first, then the most seen. */
export const wordsTyped = (rows: SearchRow[]): SearchRow[] => rows.filter((r) => r.key.trim()).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);

/** 1st, 2nd, 3rd, 8th, 11th, 21st: the usual place in the results, rounded. "" when Google gave none. */
export function placeText(position: number): string {
  const n = Math.round(position);
  if (n < 1) return "";
  const end = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th";
  return `${n}${end}`;
}

/** "31 more than the 28 days before", "the same as…"; "" when there was nothing before to compare with. */
export function comparedText(now: SearchTotals, before: SearchTotals, period: string): string {
  if (!before.impressions) return "";
  const by = now.clicks - before.clicks;
  return by === 0 ? `The same as ${period}` : `${Math.abs(by).toLocaleString("en-CA")} ${by > 0 ? "more" : "fewer"} than ${period}`;
}
