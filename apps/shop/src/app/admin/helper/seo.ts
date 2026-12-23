// "Get found on Google" in the chat (approved 22 December 2026, with AI writing): the same check as Marketing › Search
// (shared/searchCheck.ts), the few products whose Google words would help most, and what only the owner can do. The AI
// writes a title or description only where the check found a problem, or where Google shows the page and hardly anyone
// opens it; good words are left alone. What it writes becomes an ordinary change to say yes to (shopActions
// product.update). Pure: nothing here reads, asks or changes.
import { DESCRIPTION_MAX, TITLE_MAX, descriptionStart, homeWords, searchCheck, type CheckItem, type ProblemId, type SearchCheck } from "../../../shared/searchCheck";
import { rarelyOpened } from "../searchedWords";
import { shopNameFromSettings } from "../../features/site/shopIdentity";
import type { SearchRow } from "../googleAnalytics";
import type { Report, ReportRow } from "./reports";

/** How many products one round writes for: few enough to read each line before saying yes. */
export const SEO_AT_ONCE = 5;
const LISTED = 4;
/** Fewer words than this about a product and anything written would be made up. */
const ENOUGH_WORDS = 8;

export type SeoShop = { books: any[]; pages: any[]; settings: any; orders?: any[]; /** Google's own list of pages it showed; null when Google isn't connected. */ searched?: SearchRow[] | null };
export type SeoPick = { book: any; title: boolean; description: boolean; seen?: number };
export type SeoPlan = { check: SearchCheck; picks: SeoPick[]; more: number; siteName: string; /** Live products with too little said about them to write from. */ thin: CheckItem[] };

const has = (item: CheckItem, ...ids: ProblemId[]) => item.problems.some((p) => ids.includes(p.id));

export function seoPlan(shop: SeoShop, written: ReadonlySet<string> = new Set()): SeoPlan {
  const siteName = shopNameFromSettings(shop.settings);
  const check = searchCheck(shop.books, shop.pages, { siteName, servicesOnly: shop.settings?.shopKind === "services", home: homeWords(shop.settings) });
  const missed = new Map(rarelyOpened(shop.searched || [], shop, 50).flatMap((p) => (p.place?.kind === "product" ? [[p.place.id, p.seen] as const] : [])));
  const sold = new Map<string, number>();
  for (const order of shop.orders || []) {
    if (order.paymentStatus !== "paid" || order.isTest === true) continue;
    for (const line of order.items || []) sold.set(String(line.id), (sold.get(String(line.id)) || 0) + (Number(line.quantity) || 1));
  }
  const items = new Map(check.items.filter((i) => i.kind === "product").map((i) => [i.id, i]));
  const thin: CheckItem[] = [];
  const picks: SeoPick[] = [];
  for (const book of shop.books) {
    const id = String(book?.id);
    const item = items.get(id);
    const seen = missed.get(id);
    if (!item && seen === undefined) continue;
    if (item && has(item, "hidden")) continue;
    const pick = {
      book, ...(seen === undefined ? {} : { seen }),
      title: seen !== undefined || (!!item && has(item, "longTitle", "sameTitle")),
      description: seen !== undefined || (!!item && has(item, "noDescription", "longDescription", "shortDescription")),
    };
    if (!pick.title && !pick.description) continue;
    if (descriptionStart(book).split(/\s+/).filter(Boolean).length < ENOUGH_WORDS) { if (item && has(item, "noDescription")) thin.push(item); continue; }
    if (!written.has(id)) picks.push(pick);
  }
  // The most missed on Google first, then what sells: better words help most where people already look.
  picks.sort((a, b) => (b.seen || 0) - (a.seen || 0) || (sold.get(String(b.book.id)) || 0) - (sold.get(String(a.book.id)) || 0));
  return { check, picks: picks.slice(0, SEO_AT_ONCE), more: Math.max(0, picks.length - SEO_AT_ONCE), siteName, thin };
}

const STOCK_NOW = /\b(?:sold out|in stock|out of stock|low stock|(?:few|\d+) left|while (?:it|they|stocks?|supplies))\b/i;
const figures = (words: string) => (words.match(/\d+(?:[.,]\d+)?/g) || []);
/**
 * The AI's words as the change to propose, or null when none can be used: too long, too short, the same as now, or
 * holding a number the product's own facts don't have (a size or price it made up). Words about today's stock don't
 * last either: Google shows them for weeks.
 */
export function seoItem(pick: SeoPick, out: { metaTitle?: unknown; metaDescription?: unknown }, facts: unknown) {
  const known = new Set(figures(JSON.stringify(facts)));
  const good = (value: unknown, now: unknown, min: number, max: number) => {
    const words = String(value ?? "").trim();
    return words.length >= min && words.length <= max && words !== String(now ?? "").trim() && !STOCK_NOW.test(words) && figures(words).every((n) => known.has(n)) ? words : "";
  };
  const set = {
    ...(pick.title && good(out.metaTitle, pick.book.metaTitle, 3, TITLE_MAX) ? { metaTitle: String(out.metaTitle).trim() } : {}),
    ...(pick.description && good(out.metaDescription, pick.book.metaDescription, 50, DESCRIPTION_MAX) ? { metaDescription: String(out.metaDescription).trim() } : {}),
  };
  return Object.keys(set).length ? { productId: String(pick.book.id), set } : null;
}

/** What only the owner can do, each line opening its page; the free fill-in and everything else is Marketing › Search. */
export function seoReport({ check, more, thin }: SeoPlan): Report {
  const row = (item: CheckItem, detail: string): ReportRow => ({ title: item.title, detail, open: item.kind === "product" ? `products/${item.id}` : "searchCheck" });
  const home = check.items.find((i) => i.kind === "home" && i.problems.some((p) => p.level === "fix"));
  const noPhoto = check.items.filter((i) => i.kind === "product" && has(i, "noPhoto"));
  const words = thin.filter((i) => !has(i, "noPhoto"));
  const pages = check.items.filter((i) => (i.kind === "page" || i.kind === "post") && has(i, "noDescription", "longDescription", "longTitle", "sameTitle"));
  const rows: ReportRow[] = [
    ...(home ? [row(home, has(home, "startingTitle", "startingDescription") ? "Google still shows the words your shop started with." : "Its Google words are too long to show in full.")] : []),
    ...noPhoto.slice(0, LISTED).map((i) => row(i, "Add a photo.")),
    ...words.slice(0, LISTED).map((i) => row(i, "Say a little more about it, then I can write its Google words.")),
    ...(noPhoto.length > LISTED || words.length > LISTED ? [{ title: `${Math.max(0, noPhoto.length - LISTED) + Math.max(0, words.length - LISTED)} more products`, detail: "They need a photo or a few words too.", open: "searchCheck" }] : []),
    ...(pages.length ? [{ title: pages.length === 1 ? pages[0].title : `${pages.length} pages and posts`, detail: "The words Google shows need a look.", open: "searchCheck" }] : []),
    ...(check.counts.photoAlt ? [{ title: `${check.counts.photoAlt} ${check.counts.photoAlt === 1 ? "photo has" : "photos have"} no description`, detail: "Search can fill these in from your own words, free.", open: "searchCheck" }] : []),
  ];
  return {
    title: `${check.ready} of ${check.checked} ${check.checked === 1 ? "page" : "pages"} ready for Google`,
    groups: rows.length ? [{ heading: "Only you can do these", rows }] : [],
    next: [...(more ? [{ label: `Write ${more === 1 ? "the last one" : `the next ${Math.min(more, SEO_AT_ONCE)}`}`, does: "seo" as const }] : []), { label: "Open Search", open: "searchCheck" }],
  };
}
