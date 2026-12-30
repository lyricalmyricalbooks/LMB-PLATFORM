import type { Book } from "./types";
import { shelfPrice, showsSale } from "./displayPrice";
import { preorderActive } from "./preorder";
import { bookInCategory, catName, categoryNames, normalizeCategories, parentOf } from "./categoryMembership.mjs";
import { bookSlug } from "./staffNotes";
import { inShopOrder } from "./shopOrder";

/**
 * "Goes well with" (products round two, step 12): the owner's picks (`relatedBookIds`, in their order; an empty list
 * means none on purpose), else filled by itself: products sharing a hand-picked collection with this one first (in the
 * collection's order), then the same category, then the rest. `collections` is the shop's list (`shopCollections`).
 */
export function recommendedBooks(book: any, catalog: Book[], limit = 4, collections: { productIds?: string[]; rules?: unknown }[] = []): Book[] {
  const eligible = (candidate: Book) => candidate.id !== book?.id && candidate.status === "published";
  const published = catalog.filter(eligible);
  if (Array.isArray(book?.relatedBookIds)) {
    return [...new Set<string>(book.relatedBookIds)].flatMap(id => {
      const found = published.find(b => b.id === id);
      return found ? [found] : [];
    }).slice(0, limit);
  }
  const byId = new Map(published.map(b => [b.id, b]));
  const together = collections
    .filter(c => !c?.rules && Array.isArray(c?.productIds) && c.productIds.includes(book?.id))
    .flatMap(c => (c.productIds || []).flatMap(id => (byId.has(id) ? [byId.get(id)!] : [])));
  const categories = book?.categories || book?.genres || [];
  const same = published.filter(b => ((b as any).categories || (b as any).genres || []).some((c: string) => categories.includes(c)));
  return [...new Set([...together, ...same, ...published])].slice(0, limit);
}
export function editionFacts(book: any): { key: string; value: string }[] {
  return [
    { key: "specEdition", value: book?.edition },
    { key: "specPages", value: Number(book?.pageCount) > 0 ? String(book.pageCount) : undefined },
    { key: "specPublisher", value: book?.publisher },
    { key: "specPublished", value: book?.publishDate },
  ].flatMap(row => typeof row.value === "string" && row.value.trim().length > 0 ? [{ key: row.key, value: row.value }] : []);
}

// ─────────────────────────────────────────────────────────────────────────────
// Catalog sources — which books a catalog section shows (Studio › section › Content ›
// "Which books"). One rule for every catalog section (Product grid, Product showcase grid,
// Cover carousel, Featured product), so the preview and the shop always agree.
//
// Saved designs keep their meaning: no `productSource` = "all", "manual" still reads the
// comma-separated `manualSlugs` text, and without a `productSort` books keep shop order.
// Display only — prices, stock and what checkout charges are untouched.
// ─────────────────────────────────────────────────────────────────────────────

export const BOOK_SOURCES = ["all", "featured", "manual", "category", "newest", "onSale", "preorder", "turn"] as const;
export type BookSource = (typeof BOOK_SOURCES)[number];
export const BOOK_SORTS = ["", "picked", "newest", "title", "priceLow", "priceHigh"] as const;
export type BookSort = (typeof BOOK_SORTS)[number];

export type BookQuery = {
  /** Unknown or missing values mean "all", exactly as before sources existed. */
  source?: string;
  /** Picked books: storefront slugs, as an array or the saved comma-separated text. */
  manual?: string[] | string;
  /** Shop category name for source "category" (its sub-categories count too). */
  category?: string;
  /** The shop's categories (design.categories), for parent → sub-category membership. */
  categories?: any[];
  /** "" keeps shop order ("newest" source defaults to newest first). */
  sort?: string;
  limit?: number;
};

/** "a, b ,c" → ["a", "b", "c"]; arrays pass through trimmed. Blank entries are dropped. */
export function parseSlugList(value: unknown): string[] {
  const parts = Array.isArray(value) ? value : String(value ?? "").split(",");
  return parts.map((s) => String(s ?? "").trim()).filter(Boolean);
}

/** The text a Studio books picker saves: the same comma-separated form typed by hand before. */
export const joinSlugList = (slugs: string[]): string => parseSlugList(slugs).join(", ");

const isFeatured = (book: any) => (book?.isFeatured ?? book?.featured) === true;

/** When a book arrived, for "Newest": publication date, then release date, then when it was added. */
export function bookDateMs(book: any): number {
  for (const value of [book?.publishDate, book?.scheduleDate, book?.createdAt]) {
    if (!value) continue;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") { const at = Date.parse(value); if (Number.isFinite(at)) return at; continue; }
    if (typeof value?.toMillis === "function") { const at = Number(value.toMillis()); if (Number.isFinite(at)) return at; continue; }
    if (typeof value?.seconds === "number") return value.seconds * 1000;
  }
  return 0;
}

function inCategory(book: any, name: string, categories: any[] = []): boolean {
  const all = normalizeCategories(categories);
  const cat = all.find((c: any) => categoryNames(c).includes(name));
  return bookInCategory(book, cat || name, all);
}

/**
 * Where a book sits in a picked list: by its storefront slug (what older designs and the pickers save)
 * or by its immutable id (what the picker saves when two books share a slug).
 */
export function pickedIndex(picked: string[], book: any): number {
  const bySlug = picked.indexOf(bookSlug(book) || "");
  return bySlug !== -1 ? bySlug : book?.id ? picked.indexOf(String(book.id)) : -1;
}

function sortBooks(list: any[], sort: string, manual: string[]): any[] {
  const indexed = list.map((book, index) => ({ book, index }));
  const by = (score: (b: any) => number | string, direction = 1) => (a: any, b: any) => {
    const x = score(a.book), y = score(b.book);
    return (x < y ? -1 : x > y ? 1 : 0) * direction || a.index - b.index;
  };
  if (sort === "picked") {
    const rank = (b: any) => { const at = pickedIndex(manual, b); return at === -1 ? Number.MAX_SAFE_INTEGER : at; };
    indexed.sort(by(rank));
  } else if (sort === "newest") indexed.sort(by(bookDateMs, -1));
  else if (sort === "title") indexed.sort(by((b) => String(b?.title || "").toLocaleLowerCase()));
  else if (sort === "priceLow") indexed.sort(by((b) => shelfPrice(b)));
  else if (sort === "priceHigh") indexed.sort(by((b) => shelfPrice(b), -1));
  else return inShopOrder(list);
  return indexed.map((x) => x.book);
}

/**
 * The books a catalog section shows, in order. `books` is what the page already shows shoppers
 * (live books only, outside the Studio preview), so a source never reveals a draft.
 */
export function selectBooks<T = any>(books: T[] | null | undefined, query: BookQuery = {}): T[] {
  const list = (books || []) as any[];
  const source: BookSource = (BOOK_SOURCES as readonly string[]).includes(String(query.source)) ? (query.source as BookSource) : "all";
  const manual = parseSlugList(query.manual);
  const category = String(query.category || "").trim();
  const chosen = list.filter((book) => {
    if (source === "featured") return isFeatured(book);
    if (source === "manual") return pickedIndex(manual, book) !== -1;
    // No category chosen yet: show the whole shop rather than an empty section.
    if (source === "category") return !category || inCategory(book, category, query.categories);
    if (source === "onSale") return showsSale(book);
    if (source === "preorder") return preorderActive(book);
    return true;
  });
  const sort = String(query.sort || (source === "newest" ? "newest" : ""));
  const ordered = sortBooks(chosen, sort, manual);
  const limit = Number(query.limit);
  return (query.limit != null && Number.isFinite(limit) ? ordered.slice(0, Math.max(0, limit)) : ordered) as T[];
}

/** A catalog section's saved settings as a query (`productSource`, `manualSlugs`, `productCategory`, `productSort`). */
export function sectionBookQuery(settings: any, categories?: any[]): BookQuery {
  return {
    source: settings?.productSource,
    manual: settings?.manualSlugs,
    category: settings?.productCategory,
    sort: settings?.productSort,
    categories,
  };
}

/** A row that asks for four across looks half empty with two: up to three products share the width instead. */
export function fittedColumns(count: number, columns: number, on = true): number {
  return on && count > 0 && count < columns && count <= 3 ? count : columns;
}

/** Sections that put the shop's products on a page. */
const PRODUCT_ROWS = new Set(["ProductShowcaseGridSection", "ProductGridHeaderSection", "ProductCoverCarouselSection"]);

/**
 * A website's rows ask for its sample shop's categories ("Candles"), which the shop that chose it may not have. When that
 * leaves the home page with none of the shop's products, its first row shows the newest ones until a category matches.
 * The same goes for a row of hand-picked samples ("snapper, strawberry") in a shop that never had them.
 * `__standIn` carries the category it was waiting for ("the starter's picks" as true), so Studio can say so. In the designer the starter's samples
 * (`sample`) fill rows too, but only the shop's own products decide, so the row is the one shoppers will get.
 */
export function withProductsOnHome(sections: any[], books: any[] | null | undefined, categories: any[] | undefined, words: { title: string; link: string }): any[] {
  const own = (books || []).filter((b) => !b?.sample);
  if (!own.length) return sections;
  const rows = sections.filter((s) => PRODUCT_ROWS.has(s.type));
  const waiting = rows.find((s) => s.type === "ProductShowcaseGridSection" && (s.settings?.productSource === "category" || (s.settings?.productSource === "manual" && parseSlugList(s.settings.manualSlugs).length > 0)));
  if (!waiting || rows.some((s) => selectBooks(own, sectionBookQuery(s.settings, categories)).length)) return sections;
  return sections.map((s) => (s !== waiting ? s : { ...s, settings: { ...s.settings, productSource: "newest", productCategory: "", productSort: "", eyebrow: "", title: words.title, linkText: words.link, linkUrl: "/collections/all", __standIn: s.settings.productSource === "category" ? s.settings.productCategory : true, ...(own.length < books!.length ? { __samples: true } : {}) } }));
}

/**
 * "One category each, in turn": the first such row on a page shows the shop's first category that has products, the second its
 * second, and each takes the category's name as its title until the owner writes one. So a page built from a row for each category
 * works for any shop, whatever its categories are called. A shop with fewer than two shares its products out between the rows
 * instead. A row left with nothing is empty, which shoppers never see. `__turn` is that row's place, for a colour of its own.
 */
export function withTurns(sections: any[], books: any[] | null | undefined, categories: any[] | undefined, shopName = ""): any[] {
  const takes = (s: any) => PRODUCT_ROWS.has(s.type) && s.settings?.productSource === "turn";
  if (!sections.some(takes)) return sections;
  const list = selectBooks(books || []), all = normalizeCategories(categories), held = (name: string) => list.some((b) => inCategory(b, name, all));
  const own = all.filter((c: any) => !parentOf(c, all)).map((c: any) => String(catName(c))).filter((n: string) => n && n !== "ALL" && held(n));
  // A shop that wrote categories on its products only, or a new one still looking at the starter's samples.
  const names: string[] = own.length > 1 ? own : [...new Set(list.map((b) => String(b?.categories?.[0] ?? b?.category ?? "").trim()).filter(Boolean))];
  let turn = 0, used = 0;
  return sections.map((s) => {
    if (!takes(s)) return s;
    const at = turn++, set = s.settings, place = own.length > 1 ? {} : { __turn: at };
    if (names.length > 1) return { ...s, settings: { ...set, ...place, title: set.title || names[at] || "", ...(names[at] ? { productSource: "category", productCategory: names[at] } : { productSource: "manual", manualSlugs: "" }) } };
    const share = list.slice(used, used += Math.max(1, Number(set.productLimit) || 3)), word = at ? String(share[0]?.title || "").trim().split(/\s+/)[0] : shopName;
    return { ...s, settings: { ...set, ...place, title: set.title || word, productSource: "manual", manualSlugs: share.map((b) => bookSlug(b) || b.id) } };
  });
}

/** Featured product: the saved book id, else its slug (or an id the picker saved there), else the first book. */
export function pickBook<T = any>(books: T[] | null | undefined, settings: { productId?: string; productSlug?: string } = {}): T | undefined {
  const list = (books || []) as any[];
  return list.find((b) => b.id === settings.productId) || list.find((b) => b.slug === settings.productSlug)
    || (settings.productSlug ? list.find((b) => b.id === settings.productSlug) : undefined) || list[0];
}
