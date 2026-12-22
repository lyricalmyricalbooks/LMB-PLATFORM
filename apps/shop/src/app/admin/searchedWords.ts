// Marketing › Search › What people searched (Julian's pick, 22 December 2026): turns Google Search Console's rows
// (functions/searchConsole.js op "report") into the shop's own page names, and picks the pages Google shows often that
// hardly anyone opens. Pure, so the rules are tested without Google.
import type { Ga4Range, SearchRow, SearchTotals } from "./googleAnalytics";
import { findProduct } from "../features/site/productRoutes";

export const SEARCHED_PERIODS = [
  { days: 7, label: "Last 7 days", before: "the 7 days before" },
  { days: 28, label: "Last 28 days", before: "the 28 days before" },
  { days: 90, label: "Last 90 days", before: "the 90 days before" },
  { days: 365, label: "Last 12 months", before: "the year before" },
] as const;
export type SearchedDays = (typeof SEARCHED_PERIODS)[number]["days"];

/** Google finishes counting a day two to three days later, so a period stops there: both halves are then full days. */
const LAG_DAYS = 3;
const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export function searchedRange(days: number, now = Date.now()): Ga4Range {
  const at = (back: number) => dayKey(now - back * 86_400_000);
  return { startDate: at(LAG_DAYS + days - 1), endDate: at(LAG_DAYS), prevStartDate: at(LAG_DAYS + days * 2 - 1), prevEndDate: at(LAG_DAYS + days) };
}

/** Where "Improve" goes: the product's or page's own title and description, the home page's, or the services. */
export type SearchedPlace = { kind: "product"; id: string } | { kind: "page"; slug: string } | { kind: "home" } | { kind: "services" };
export type SearchedPage = { key: string; title: string; seen: number; opened: number; place: SearchedPlace | null };

const LISTS: Record<string, string> = { events: "Events", classes: "Classes", support: "Support", membership: "Membership", rentals: "Rentals", journal: "Blog", artists: "People" };
const fromSlug = (slug: string) => { const words = slug.replace(/[-_]+/g, " ").trim(); return words.charAt(0).toUpperCase() + words.slice(1); };

/** A page's address on Google → its name in the shop. Null for a page that isn't in the shop any more. */
export function searchedPlace(url: string, shop: { books: any[]; pages: any[] }): { key: string; title: string; place: SearchedPlace | null } | null {
  let parts: string[];
  try { parts = new URL(url).pathname.split("/").filter(Boolean).map((p) => decodeURIComponent(p)); } catch { return null; }
  const [kind, slug] = parts;
  if (!kind) return { key: "/", title: "Home page", place: { kind: "home" } };
  const key = `/${parts.join("/")}`;
  if ((kind === "books" || kind === "products") && slug) {
    const product = findProduct(shop.books, slug);
    return product ? { key: `product:${product.id}`, title: String(product.title || slug), place: { kind: "product", id: String(product.id) } } : null;
  }
  if ((kind === "page" || kind === "journal") && slug) {
    const page = shop.pages.find((p) => p?.slug === slug);
    return page ? { key: `page:${slug}`, title: String(page.title || slug), place: { kind: "page", slug } } : null;
  }
  if (kind === "book") return { key, title: slug ? fromSlug(slug) : "Book a time", place: { kind: "services" } };
  return { key, title: slug ? fromSlug(slug) : LISTS[kind] || fromSlug(kind), place: null };
}

const MIN_SEEN = 30; // fewer than this says nothing yet
const MAX_OPENED = 0.02; // opened less than twice in a hundred
const MAX_PLACE = 20; // further down than the second page, the place is the reason, not the words

/** The pages seen often and rarely opened, most missed first. One shop page can have several addresses on Google. */
export function rarelyOpened(rows: SearchRow[], shop: { books: any[]; pages: any[] }, max = 5): SearchedPage[] {
  const byPage = new Map<string, SearchedPage & { places: number }>();
  for (const row of rows) {
    const found = searchedPlace(row.key, shop);
    if (!found?.place) continue;
    const page = byPage.get(found.key) || { ...found, seen: 0, opened: 0, places: 0 };
    page.seen += row.impressions; page.opened += row.clicks; page.places += row.position * row.impressions;
    byPage.set(found.key, page);
  }
  return [...byPage.values()]
    .filter((p) => p.seen >= MIN_SEEN && p.opened / p.seen < MAX_OPENED && p.places / p.seen <= MAX_PLACE)
    .sort((a, b) => b.seen - a.seen).slice(0, max)
    .map(({ places: _, ...page }) => page);
}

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
