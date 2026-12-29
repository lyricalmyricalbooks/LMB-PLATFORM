// Marketing › Search › Climb higher: the searches where the shop comes just after the results most people look at, the
// page Google shows for each, and what on that page still helps it move up. Only things Google itself says it reads: the
// words in the title and description, the words on the page, links between pages, and described photos. No promises, no
// AI, and nothing is asked twice: a step ticks itself once the shop has it. Pure.
import { nearlyThere, searchedPlace } from "../../shared/searchedPages";
import { homeWords } from "../../shared/searchCheck";
import { defaultBookTitle } from "../lib/bookSeo";
import { autoSeo, bookCreators, bookMetadata, pageBodyText, searchText } from "../../shared/searchWords";
import { footerLinkGroups } from "../features/site/footerNavigation";
import { headerNav } from "../features/site/navItems";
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
function menuLinks(shop: Shop, settings: any): string[] {
  const design = settings?.design || {}, nav = headerNav(design, [], shop.pages, "", false, true);
  const flat = (items: MenuItem[] | undefined): string[] => (items || []).filter((i) => !i?.hidden).flatMap((i) => [resolveHref(i), ...flat(i.children)]);
  return [
    ...[...nav.primary, ...nav.secondary].flatMap((i) => (i.kind === "page" ? [`/page/${i.page.slug}`] : i.kind === "own" ? flat([i.item]) : [])),
    ...(design.hideMenuLinks === true || design.navOneList === true ? [] : flat(design.menus?.header)),
    ...footerLinkGroups(settings, shop.pages).flatMap((g) => flat(g.items)),
  ];
}

/** Another page, a collection or the shop's menus lead here. */
function isLinked(row: DeskRow, shop: Shop, settings: any): boolean {
  const { item } = row;
  if (item.kind === "product" && (shop.places?.collections || []).some((c: any) => c?.hidden !== true && insideCollection(settings)(c, shop.books.filter(live)).some((b: any) => String(b.id) === item.id))) return true;
  // A product opens at its address and at its own id (findProduct.ts); a page only at its address.
  const names = (item.kind === "product" ? [item.slug, item.id] : [item.slug]).filter(Boolean);
  // The whole address, so a collection or a longer address that shares the word isn't taken for this page.
  const addresses = (item.kind === "product" ? ["/products/", "/books/"] : ["/page/"]).flatMap((start) => names.map((name) => start + name));
  const leads = (text: string) => addresses.some((at) => { for (let i = text.indexOf(at); i >= 0; i = text.indexOf(at, i + 1)) if (!/[\w-]/.test(text[i + at.length] || "")) return true; return false; });
  return shop.pages.some((p) => live(p) && String(p.id) !== item.id && leads(String(p.body || "")))
    || shop.books.some((b) => live(b) && String(b.id) !== item.id && leads(String(b.description || "")))
    || menuLinks(shop, settings).some(leads)
    // Links on the home page and in the banners; the menus are read above, so a hidden one doesn't count.
    || leads(JSON.stringify({ ...settings?.design, menus: undefined }));
}

function stepsFor(asked: string, row: DeskRow, shop: Shop, settings: any): ClimbStep[] {
  const { item } = row, said = pageWordsOf(row, shop, settings), steps: ClimbStep[] = [];
  steps.push({ id: "words", text: "Say it in the Google title or description", done: saysWords(asked, said.google) });
  if (item.kind !== "home") steps.push({ id: "page", text: "Say it on the page, in your own words", done: saysWords(asked, said.page) });
  // Services, events, collections and posts are always linked from their own list.
  if (item.kind === "product") steps.push({ id: "link", text: "Put it in a collection, or link to it from a page", done: isLinked(row, shop, settings) });
  else if (item.kind === "page") steps.push({ id: "link", text: "Link to it from another page", done: isLinked(row, shop, settings) });
  if (item.kind === "product") steps.push({ id: "photo", text: "Describe its photos", done: !item.problems.some((p) => p.id === "photoAlt" || p.id === "noPhoto") });
  return steps;
}

/** The searches worth climbing for: the most searched first, one page at a time before a second search for the same page. */
export function climbs(report: Report | undefined, rows: DeskRow[], shop: Shop, settings: any, max = 12): Climb[] {
  if (!report?.pageWords?.length) return [];
  const byKey = new Map(rows.map((r) => [r.key, r])), before = new Map((report.queriesBefore || []).map((q) => [q.key, q.position]));
  const found = nearlyThere(report.queries, Infinity).flatMap((q): Climb[] => {
    const asked = askedFor(q.key);
    const at = report.pageWords!.filter((p) => p.words === q.key).sort((a, b) => b.impressions - a.impressions).map((p) => searchedPlace(p.page, shop)?.key).find((key) => key && byKey.has(key));
    // The shop's own name is found without help, and a page hidden from Google can't climb.
    if (!asked || !at || saysWords(asked, homeWords(settings).name)) return [];
    const row = byKey.get(at)!;
    if (row.item.problems.some((p) => p.id === "hidden")) return [];
    const steps = stepsFor(asked, row, shop, settings);
    return [{ words: q.key, seen: q.impressions, place: q.position, was: before.get(q.key), row, steps, next: steps.find((s) => !s.done) || null }];
  });
  const seen = new Set<string>(), first = found.filter((c) => !seen.has(c.row.key) && !!seen.add(c.row.key));
  return [...first, ...found.filter((c) => !first.includes(c))].sort((a, b) => Number(!a.next) - Number(!b.next)).slice(0, max);
}

/** How many places a search moved up (below zero: down); 0 when it stayed or there is nothing to compare. */
export const movedUp = (now: number, was: number | undefined) => (was && now ? Math.round(was) - Math.round(now) : 0);
export const movedBy = (before: SearchRow[] | undefined) => { const by = new Map((before || []).map((q) => [q.key, q.position])); return (row: SearchRow) => movedUp(row.position, by.get(row.key)); };
