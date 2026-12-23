// Which pages' Google words are worth writing, and what comes back from the AI as a change to say yes to. The same check as
// Marketing › Search (searchCheck.ts): a title or description is written only where the check found a problem, or where
// Google shows the page and hardly anyone opens it; good words are left alone. Shared: the Helper's chat
// (admin/helper/seo.ts) and its weekly look on the server (functions/searchLook.js). Pure.
import { DESCRIPTION_MAX, TITLE_MAX, descriptionStart, homeWords, livePlaces, searchCheck, type CheckItem, type CheckKind, type OtherPlaces, type ProblemId, type SearchCheck } from "./searchCheck";
import { pageBodyText, searchText } from "./searchWords";
import { rarelyOpened, type SearchRow } from "./searchedPages";
import { shopNameFromSettings } from "./shopIdentity";

/** How many pages one round writes for: few enough to read each line before saying yes. */
export const SEO_AT_ONCE = 8;
/** Fewer words than this about a page and anything written would be made up. */
const ENOUGH_WORDS = 8;

export type SeoShop = { books: any[]; pages: any[]; settings: any; orders?: any[]; places?: OtherPlaces; /** The live products in a collection, in its order (features/site/collectionRules.ts). Left out: only hand-picked ones are named. */ inside?: (collection: any, inShop: any[]) => any[]; /** Google's own list of pages it showed; null when Google isn't connected. */ searched?: SearchRow[] | null };
/** An event's page shows only its own words, so those stay the owner's to write. */
export type WriteKind = Exclude<CheckKind, "event">;
export type SeoPick = {
  kind: WriteKind; id: string; name: string; title: boolean; description: boolean; seen?: number;
  now: { title: string; description: string };
  /** A product, whose facts are the ones its own writing buttons send. */ book?: any;
  /** Any other page: what it says, for the AI to write from. */ text?: string;
};
export type SeoPlan = { check: SearchCheck; picks: SeoPick[]; more: number; siteName: string; /** Live pages with too little said about them to write from. */ thin: CheckItem[] };

export const has = (item: CheckItem | undefined, ...ids: ProblemId[]) => !!item?.problems.some((p) => ids.includes(p.id));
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
  const all: Place[] = [
    { kind: "home", id: "home", name: "Home page", now: home, text: [
      starting ? "" : home.description, city ? `The shop is in ${city}.` : "",
      servicesOnly ? "" : names(inShop, "title", 12) && `It sells: ${names(inShop, "title", 12)}.`,
      live.services.length ? `People can book: ${names(live.services, "name", 10)}.` : "",
    ].filter(Boolean).join("\n") },
    ...shop.books.map((book): Place => ({ kind: "product", id: String(book?.id), name: String(book?.title || ""), now: { title: String(book?.metaTitle || ""), description: String(book?.metaDescription || "") }, book })),
    ...live.collections.map((c): Place => {
      const inside = shop.inside ? shop.inside(c, inShop) : inShop.filter((b) => (c.productIds || []).includes(b.id));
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
