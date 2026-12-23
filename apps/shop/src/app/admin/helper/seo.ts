// "Get found on Google" in the chat (approved 22 December 2026; every kind of page since the platform search plan, 23
// December 2026): the same check as Marketing › Search (shared/searchCheck.ts), the few pages whose Google words would
// help most, and what only the owner can do. The AI writes a title or description only where the check found a problem,
// or where Google shows the page and hardly anyone opens it; good words are left alone. What it writes becomes an
// ordinary change to say yes to, line by line (functions/shopDo/search.js "search.words"). Pure: nothing here reads,
// asks or changes.
import { DESCRIPTION_MAX, TITLE_MAX, descriptionStart, homeWords, livePlaces, searchCheck, type CheckItem, type CheckKind, type OtherPlaces, type ProblemId, type SearchCheck } from "../../../shared/searchCheck";
import { pageBodyText, searchText } from "../../../shared/searchWords";
import { bookInCategory, shopCollections } from "../../features/site/categoryMembership.mjs";
import { collectionCategoryFor, orderCollection } from "../../features/site/collectionRules";
import { rarelyOpened } from "../searchedWords";
import { shopNameFromSettings } from "../../features/site/shopIdentity";
import type { SearchRow } from "../googleAnalytics";
import type { Report, ReportRow } from "./reports";

/** How many pages one round writes for: few enough to read each line before saying yes. */
export const SEO_AT_ONCE = 8;
/** Told to the window when new Google words are in, or put back. */
export const SEARCH_WORDS_CHANGED = "colophon:search-words";
const LISTED = 4;
/** Fewer words than this about a page and anything written would be made up. */
const ENOUGH_WORDS = 8;

export type SeoShop = { books: any[]; pages: any[]; settings: any; orders?: any[]; places?: OtherPlaces; /** Google's own list of pages it showed; null when Google isn't connected. */ searched?: SearchRow[] | null };
/** An event's page shows only its own words, so those stay the owner's to write. */
export type WriteKind = Exclude<CheckKind, "event">;
export type SeoPick = {
  kind: WriteKind; id: string; name: string; title: boolean; description: boolean; seen?: number;
  now: { title: string; description: string };
  /** A product, whose facts are the ones its own writing buttons send. */ book?: any;
  /** Any other page: what it says, for the AI to write from. */ text?: string;
};
export type SeoPlan = { check: SearchCheck; picks: SeoPick[]; more: number; siteName: string; /** Live pages with too little said about them to write from. */ thin: CheckItem[] };

const has = (item: CheckItem | undefined, ...ids: ProblemId[]) => !!item?.problems.some((p) => ids.includes(p.id));
const enough = (words: string) => words.split(/\s+/).filter(Boolean).length >= ENOUGH_WORDS;
export const seoKey = (it: { kind: string; id: string }) => `${it.kind}:${it.id}`;
const names = (list: any[], key: string, max: number) => list.map((x) => searchText(String(x?.[key] ?? ""))).filter(Boolean).slice(0, max).join(", ");

export function seoPlan(shop: SeoShop, written: ReadonlySet<string> = new Set(), now = new Date().toISOString(), atOnce = SEO_AT_ONCE): SeoPlan {
  const siteName = shopNameFromSettings(shop.settings);
  const servicesOnly = shop.settings?.shopKind === "services";
  const home = homeWords(shop.settings);
  const check = searchCheck(shop.books, shop.pages, { siteName, servicesOnly, home, places: shop.places, now });
  const missed = new Map<string, number>(rarelyOpened(shop.searched || [], shop, 50).flatMap((p): [string, number][] => {
    if (p.place?.kind === "product") return [[`product:${p.place.id}`, p.seen]];
    if (p.place?.kind === "home") return [["home:home", p.seen]];
    const slug = p.place?.kind === "page" ? p.place.slug : "", page = slug && shop.pages.find((x) => x?.slug === slug);
    return page ? [[`${page.kind === "post" ? "post" : "page"}:${page.id}`, p.seen]] : [];
  }));
  const sold = new Map<string, number>();
  for (const order of shop.orders || []) {
    if (order.paymentStatus !== "paid" || order.isTest === true) continue;
    for (const line of order.items || []) sold.set(String(line.id), (sold.get(String(line.id)) || 0) + (Number(line.quantity) || 1));
  }
  const soldOf = (book: any) => sold.get(String(book?.id)) || 0;
  const items = new Map(check.items.map((i) => [seoKey(i), i]));
  const live = livePlaces(shop.places || {}, now);
  const inShop = shop.books.filter((b) => b?.status === "published").sort((a, b) => soldOf(b) - soldOf(a));
  const city = searchText(String(shop.settings?.location?.city || ""));
  const starting = has(items.get("home:home"), "startingDescription");
  type Place = Omit<SeoPick, "title" | "description" | "seen">;
  const collections = new Map(shopCollections(live.collections).map((c) => [c.id, c]));
  const all: Place[] = [
    { kind: "home", id: "home", name: "Home page", now: home, text: [
      starting ? "" : home.description, city ? `The shop is in ${city}.` : "",
      servicesOnly ? "" : names(inShop, "title", 12) && `It sells: ${names(inShop, "title", 12)}.`,
      live.services.length ? `People can book: ${names(live.services, "name", 10)}.` : "",
    ].filter(Boolean).join("\n") },
    ...shop.books.map((book): Place => ({ kind: "product", id: String(book?.id), name: String(book?.title || ""), now: { title: String(book?.metaTitle || ""), description: String(book?.metaDescription || "") }, book })),
    ...live.collections.map((c): Place => {
      const col = collections.get(String(c.id));
      const inside = col ? orderCollection(inShop.filter((b) => bookInCategory(b, collectionCategoryFor(col, shop.settings?.design?.categories))), col) : [];
      return { kind: "collection", id: String(c.id), name: String(c.name), now: { title: String(c.seoTitle || ""), description: String(c.seoDescription || "") }, text: [searchText(String(c.description || "")), inside.length ? `${inside.length} products in it, such as: ${names(inside, "title", 10)}.` : ""].filter(Boolean).join("\n") };
    }),
    ...live.services.map((s): Place => ({ kind: "service", id: String(s.id), name: String(s.name), now: { title: String(s.searchTitle || ""), description: String(s.searchDescription || "") }, text: searchText(String(s.description || "")) && [searchText(String(s.description || "")), `It lasts ${s.minutes} minutes.`, s.atClient ? "It is done at the client's place." : s.location ? `Where: ${s.location}.` : city ? `The shop is in ${city}.` : ""].filter(Boolean).join("\n") })),
    ...shop.pages.map((p): Place => ({ kind: p?.kind === "post" ? "post" : "page", id: String(p?.id), name: String(p?.title || ""), now: { title: String(p?.seoTitle || ""), description: String(p?.metaDescription || "") }, text: pageBodyText(String(p?.body || "")).slice(0, 4000) })),
  ];
  const thin: CheckItem[] = [];
  const picks: SeoPick[] = [];
  for (const place of all) {
    const key = seoKey(place), item = items.get(key), seen = missed.get(key);
    if (!item && seen === undefined) continue;
    if (has(item, "hidden")) continue;
    const pick: SeoPick = {
      ...place, ...(seen === undefined ? {} : { seen }),
      title: seen !== undefined || has(item, "startingTitle", "longTitle", "sameTitle"),
      description: seen !== undefined || has(item, "startingDescription", "noDescription", "longDescription", "shortDescription"),
    };
    if (!pick.title && !pick.description) continue;
    if (!enough(place.book ? descriptionStart(place.book) : place.text || "")) { if (item && has(item, "noDescription", "startingDescription", "startingTitle")) thin.push(item); continue; }
    if (!written.has(key)) picks.push(pick);
  }
  // The home page first, then the most missed on Google, then what sells: better words help most where people already look.
  picks.sort((a, b) => Number(b.kind === "home") - Number(a.kind === "home") || (b.seen || 0) - (a.seen || 0) || soldOf(b.book) - soldOf(a.book));
  return { check, picks: picks.slice(0, atOnce), more: Math.max(0, picks.length - atOnce), siteName, thin };
}

const STOCK_NOW = /\b(?:sold out|in stock|out of stock|low stock|(?:few|\d+) left|while (?:it|they|stocks?|supplies))\b/i;
const figures = (words: string) => (words.match(/\d+(?:[.,]\d+)?/g) || []);
/**
 * The AI's words as one item of the change to propose, or null when none can be used: too long, too short, the same as
 * now, or holding a number the page's own facts don't have (a size or price it made up). Words about today's stock don't
 * last either: Google shows them for weeks. A home page's title has to name the shop.
 */
export function seoItem(pick: SeoPick, out: { title?: unknown; description?: unknown }, facts: unknown, siteName = "") {
  const known = new Set(figures(JSON.stringify(facts)));
  const good = (value: unknown, now: string, min: number, max: number) => {
    const words = String(value ?? "").trim();
    return words.length >= min && words.length <= max && words !== now.trim() && !STOCK_NOW.test(words) && figures(words).every((n) => known.has(n)) ? words : "";
  };
  const title = pick.title && good(out.title, pick.now.title, 3, TITLE_MAX);
  const named = pick.kind !== "home" || !siteName || (title && title.toLocaleLowerCase().includes(siteName.toLocaleLowerCase()));
  const description = pick.description && good(out.description, pick.now.description, 50, DESCRIPTION_MAX);
  const set = { ...(title && named ? { title } : {}), ...(description ? { description } : {}) };
  return Object.keys(set).length ? { kind: pick.kind, id: pick.id, ...set } : null;
}

const WHERE: Partial<Record<CheckKind, string>> = { collection: "collections", service: "bookings", event: "events", page: "studio/pages", post: "studio/pages" };
/** What only the owner can do, each line opening its page; the free fill-in and everything else is Marketing › Search. */
export function seoReport({ check, more, thin }: SeoPlan): Report {
  const row = (item: CheckItem, detail: string): ReportRow => ({ title: item.title, detail, open: item.kind === "product" ? `products/${item.id}` : WHERE[item.kind] || "searchCheck" });
  const noPhoto = check.items.filter((i) => has(i, "noPhoto"));
  const words = [...thin, ...check.items.filter((i) => i.kind === "event" && has(i, "noDescription"))].filter((i) => !has(i, "noPhoto"));
  const rest = Math.max(0, noPhoto.length - LISTED) + Math.max(0, words.length - LISTED);
  const rows: ReportRow[] = [
    ...noPhoto.slice(0, LISTED).map((i) => row(i, "Add a photo.")),
    ...words.slice(0, LISTED).map((i) => row(i, i.kind === "home" ? "Say what your shop is about in Settings, then I can write this." : i.kind === "event" ? "Say what happens at it: that is what Google shows." : "Say a little more about it, then I can write its Google words.")),
    ...(rest ? [{ title: `${rest} more`, detail: "They need a photo or a few words too.", open: "searchCheck" }] : []),
    ...(check.counts.photoAlt ? [{ title: `${check.counts.photoAlt} ${check.counts.photoAlt === 1 ? "photo has" : "photos have"} no description`, detail: "Search can fill these in from your own words, free.", open: "searchCheck" }] : []),
  ];
  return {
    title: `${check.ready} of ${check.checked} ${check.checked === 1 ? "page" : "pages"} ready for Google`,
    groups: rows.length ? [{ heading: "Only you can do these", rows }] : [],
    next: [...(more ? [{ label: `Write ${more === 1 ? "the last one" : `the next ${Math.min(more, SEO_AT_ONCE)}`}`, does: "seo" as const }] : []), { label: "Open Search", open: "searchCheck" }],
  };
}
