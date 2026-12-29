// Google Search Console's rows (functions/searchConsole.js op "report") as the shop's own pages: the ones seen often that
// hardly anyone opens, the ones opened much less than before, and the searches that nearly reach the first page. Shared:
// Marketing › Search, the Helper and its weekly look on the server read the same rules. Pure.
import { findProduct } from "./findProduct";

export type SearchRow = { key: string; clicks: number; impressions: number; ctr: number; position: number };
export type SearchRange = { startDate: string; endDate: string; prevStartDate: string; prevEndDate: string };

/** Google finishes counting a day two to three days later, so a period stops there: both halves are then full days. */
const LAG_DAYS = 3;
const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export function searchedRange(days: number, now = Date.now()): SearchRange {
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
  let parts: string[], event: string | null;
  try { const at = new URL(url); event = at.searchParams.get("event"); parts = at.pathname.split("/").filter(Boolean).map((p) => decodeURIComponent(p)); } catch { return null; }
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
  // One event lives at /events?event=<id> (sectionPages.ts).
  if (kind === "events" && !slug && event) return { key: `/events/${event}`, title: LISTS.events, place: null };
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


const MIN_LOST = 10; // fewer opens lost than this is a quiet week, not a fall
const MAX_KEPT = 0.6;

/** The pages opened far less than in the same number of days before, most missed first. */
export function openedLess(rows: SearchRow[], before: SearchRow[], shop: { books: any[]; pages: any[] }, max = 3): (SearchedPage & { before: number })[] {
  const add = (list: SearchRow[]) => {
    const byPage = new Map<string, SearchedPage>();
    for (const row of list) {
      const found = searchedPlace(row.key, shop);
      if (!found?.place) continue;
      const page = byPage.get(found.key) || { ...found, seen: 0, opened: 0 };
      page.seen += row.impressions; page.opened += row.clicks;
      byPage.set(found.key, page);
    }
    return byPage;
  };
  const now = add(rows);
  return [...add(before).values()].map((was) => ({ ...(now.get(was.key) || { ...was, seen: 0, opened: 0 }), before: was.opened }))
    .filter((p) => p.before - p.opened >= MIN_LOST && p.opened <= p.before * MAX_KEPT)
    .sort((a, b) => (b.before - b.opened) - (a.before - a.opened)).slice(0, max);
}

/** Searches where the shop comes just after the results most people look at (5th to 20th), most searched first. */
export function nearlyThere(rows: SearchRow[], max = 3): SearchRow[] {
  return rows.filter((r) => r.key.trim() && r.impressions >= MIN_SEEN && r.position >= 4.5 && r.position <= 20.5).sort((a, b) => b.impressions - a.impressions).slice(0, max);
}
