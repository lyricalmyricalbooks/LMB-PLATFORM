// Marketing › Search › Climb higher: the searches where the shop comes just after the results most people look at, the
// page Google shows for each, and what on that page still helps it move up. Only things Google itself says it reads: the
// words in the title and description, the words on the page, links between pages, and described photos. No promises, no
// AI, and nothing is asked twice: a step ticks itself once the shop has it. Pure.
import { nearlyThere, searchedPlace } from "../../shared/searchedPages";
import { homeWords, type CheckItem } from "../../shared/searchCheck";
import { defaultBookTitle } from "../lib/bookSeo";
import { autoSeo, bookCreators, bookMetadata, pageBodyText, searchText } from "../../shared/searchWords";
import { footerLinkGroups } from "../features/site/footerNavigation";
import { headerNav } from "../features/site/navItems";
import { bookInCategory, normalizeCategories } from "../features/site/categoryMembership.mjs";
import { resolveHref, type MenuItem } from "../features/site/storeMenu";
import { insideCollection } from "./helper/seo";
import type { SearchConsoleAnswer, SearchRow } from "./googleAnalytics";
import { saysWords, type DeskRow } from "./searchOrder";

type Report = NonNullable<SearchConsoleAnswer["report"]>;
type Shop = { books: any[]; pages: any[]; places: any };
export type ClimbStep = { id: "words" | "page" | "link" | "photo"; text: string; done: boolean };
export type Climb = {
  words: string; seen: number; place: number; /** The place in the days before; missing when Google had none. */ was?: number;
  row: DeskRow; steps: ClimbStep[]; /** The first step still to do. */ next: ClimbStep | null;
};

/** "near me" is where the person is, never something a page should say. */
const askedFor = (words: string) => words.replace(/\b(near me|nearby)\b/gi, " ").replace(/\s+/g, " ").trim();
const live = (x: any) => (x?.status || "published") === "published";

function pageWordsOf(row: DeskRow, shop: Shop, settings: any): { google: string; page: string; source: any } {
  const { item } = row, by = (list: any[] | undefined) => (list || []).find((x) => String(x?.id) === item.id);
  if (item.kind === "home") { const home = homeWords(settings); return { google: `${home.title.replace(/\{name\}/g, home.name)} ${home.description}`, page: "", source: null }; }
  if (item.kind === "product") {
    const book = by(shop.books) || {}, meta = bookMetadata(book), title = meta.exactTitle ? meta.title : defaultBookTitle(book, (name, maker) => `${name} ${maker}`);
    return { google: `${title} ${meta.description}`, page: `${book.title || ""} ${bookCreators(book).join(" ")} ${pageBodyText(String(book.description || ""))}`, source: book };
  }
  if (item.kind === "page" || item.kind === "post") {
    const page = by(shop.pages) || {};
    return { google: `${searchText(page.seoTitle) || searchText(page.title)} ${searchText(page.metaDescription) || searchText(page.excerpt) || searchText(autoSeo(page).metaDescription)}`, page: `${page.title || ""} ${pageBodyText(String(page.body || ""))}`, source: page };
  }
  const x: any = by(item.kind === "collection" ? shop.places?.collections : item.kind === "service" ? shop.places?.services : shop.places?.events) || {};
  const name = String(x.name || x.title || ""), about = searchText(String(x.description || ""));
  // A service says where it happens at the end of the description it gets by itself (serviceWords.ts › serviceSearchWords).
  const where = item.kind === "service" && !x.atClient ? ` ${x.location || ""}` : "";
  return { google: `${x.seoTitle || x.searchTitle || name} ${x.seoDescription || x.searchDescription || about + where}`, page: `${name} ${about} ${x.location || x.venue || ""}`, source: x };
}

/** Every address the header, the phone menu and the footer really show, by the shop's own rules (hidden links left out). */
export function menuLinks(shop: Pick<Shop, "pages">, settings: any): string[] {
  const design = settings?.design || {}, nav = headerNav(design, [], shop.pages, "", false, true);
  const flat = (items: MenuItem[] | undefined): string[] => (items || []).filter((i) => !i?.hidden).flatMap((i) => [resolveHref(i), ...flat(i.children)]);
  return [
    ...[...nav.primary, ...nav.secondary].flatMap((i) => (i.kind === "page" ? [`/page/${i.page.slug}`] : i.kind === "own" ? flat([i.item]) : [])),
    ...(design.hideMenuLinks === true || design.navOneList === true ? [] : flat(design.menus?.header)),
    ...footerLinkGroups(settings, shop.pages).flatMap((g) => flat(g.items)),
  ];
}

const LINK = /\/(?:products|books|page)\/[^\s"'<>?#&\\)]+/g;
/** Every product and page address written in a piece of text. */
export const addressesIn = (text: string) => (text.match(LINK) || []).map((at) => { const clean = at.replace(/[/.,;:]+$/, ""); try { return decodeURIComponent(clean); } catch { return clean; } });

/**
 * Whether a page of the shop, a collection or its menus lead to a page. The whole shop is read once, so a long catalog is
 * asked about page by page at no cost. Links on the home page and in the banners count; the menus are read as they
 * show, so a hidden link doesn't.
 */
export function linkReader(shop: Shop, settings: any): (item: CheckItem) => boolean {
  const from = new Map<string, Set<string>>();
  const read = (text: string, by: string) => { for (const at of addressesIn(text)) from.set(at, (from.get(at) || new Set()).add(by)); };
  const books = shop.books.filter(live), grouped = new Set<string>();
  for (const p of shop.pages.filter(live)) read(`${p.body || ""} ${p.sections ? JSON.stringify(p.sections) : ""}`, `page:${p.id}`);
  for (const b of books) {
    read(String(b.description || ""), `product:${b.id}`);
    for (const id of [...(b.relatedBookIds || []), ...(b.bundleItems || []).map((x: any) => x?.bookId)]) if (id) grouped.add(String(id));
  }
  for (const to of menuLinks(shop, settings)) read(to, "menu");
  read(JSON.stringify({ ...settings?.design, menus: undefined, policies: settings?.policies }), "design");
  const inside = insideCollection(settings);
  for (const c of shop.places?.collections || []) if (c?.hidden !== true) for (const b of inside(c, books)) grouped.add(String(b.id));
  const categories = shownCategories(settings);
  for (const c of categories) for (const b of books) if (bookInCategory(b, c, categories)) grouped.add(String(b.id));
  return ({ kind, id, slug }) => {
    if (kind !== "product" && kind !== "page") return true; // always linked from their own list
    if (kind === "product" && grouped.has(id)) return true;
    // A product opens at its address and at its own id (findProduct.ts); a page only at its address.
    const at = kind === "product" ? ["/products/", "/books/"].flatMap((start) => [slug, id].filter(Boolean).map((name) => start + name)) : [`/page/${slug}`];
    return at.some((one) => [...(from.get(one) || [])].some((by) => by !== `${kind}:${id}`));
  };
}
/** The shop's categories a shopper can open from its menu. */
export const shownCategories = (settings: any): any[] => { const saved = settings?.design?.categories; return (Array.isArray(saved) ? normalizeCategories(saved) : []).filter((c: any) => c.showInNav !== false); };

function stepsFor(asked: string, row: DeskRow, shop: Shop, settings: any, linked: (item: CheckItem) => boolean): ClimbStep[] {
  const { item } = row, said = pageWordsOf(row, shop, settings), steps: ClimbStep[] = [];
  steps.push({ id: "words", text: "Say it in the Google title or description", done: saysWords(asked, said.google) });
  if (item.kind !== "home") steps.push({ id: "page", text: "Say it on the page, in your own words", done: saysWords(asked, said.page) });
  // Services, events, collections and posts are always linked from their own list.
  if (item.kind === "product") steps.push({ id: "link", text: "Put it in a collection, or link to it from a page", done: linked(item) });
  else if (item.kind === "page") steps.push({ id: "link", text: "Link to it from another page", done: linked(item) });
  if (item.kind === "product") steps.push({ id: "photo", text: "Describe its photos", done: !item.problems.some((p) => p.id === "photoAlt" || p.id === "noPhoto") });
  return steps;
}

/** The searches worth climbing for: the most searched first, one page at a time before a second search for the same page. */
export function climbs(report: Report | undefined, rows: DeskRow[], shop: Shop, settings: any, max = 12): Climb[] {
  if (!report?.pageWords?.length) return [];
  const linked = linkReader(shop, settings), byKey = new Map(rows.map((r) => [r.key, r])), before = new Map((report.queriesBefore || []).map((q) => [q.key, q.position]));
  const found = nearlyThere(report.queries, Infinity).flatMap((q): Climb[] => {
    const asked = askedFor(q.key);
    const at = report.pageWords!.filter((p) => p.words === q.key).sort((a, b) => b.impressions - a.impressions).map((p) => searchedPlace(p.page, shop)?.key).find((key) => key && byKey.has(key));
    // The shop's own name is found without help, and a page hidden from Google can't climb.
    if (!asked || !at || saysWords(asked, homeWords(settings).name)) return [];
    const row = byKey.get(at)!;
    if (row.item.problems.some((p) => p.id === "hidden")) return [];
    const steps = stepsFor(asked, row, shop, settings, linked);
    return [{ words: q.key, seen: q.impressions, place: q.position, was: before.get(q.key), row, steps, next: steps.find((s) => !s.done) || null }];
  });
  const seen = new Set<string>(), first = found.filter((c) => !seen.has(c.row.key) && !!seen.add(c.row.key));
  return [...first, ...found.filter((c) => !first.includes(c))].sort((a, b) => Number(!a.next) - Number(!b.next)).slice(0, max);
}

/** How many places a search moved up (below zero: down); 0 when it stayed or there is nothing to compare. */
export const movedUp = (now: number, was: number | undefined) => (was && now ? Math.round(was) - Math.round(now) : 0);
export const movedBy = (before: SearchRow[] | undefined) => { const by = new Map((before || []).map((q) => [q.key, q.position])); return (row: SearchRow) => movedUp(row.position, by.get(row.key)); };
