// Marketing › SEO, "Can Google find you?": what stands between a page and Google. Three plain answers: which pages Google
// lists and why it left the others out (functions/searchFinding.js asks it at night), which addresses lead nowhere, and
// which pages nothing in the shop links to. The last two need no Google. Pure.
import { missedPlaces, forwards, type MissedPage } from "../../shared/missedPages";
import { productBase } from "../../shared/shopSells";
import { searchedPlace } from "../../shared/searchedPages";
import { pageInFooter, footerLinkGroups } from "../features/site/footerNavigation";
import { redirectIndex, redirectProblemIn, normalizePath, normalizeTarget, addToIndex, type Redirect } from "../features/site/redirects";
import { servicePath } from "../../shared/servicePages";
import { findProduct } from "../features/site/productRoutes";
import { checkOldLinks } from "./oldLinks";
import type { FoundPage } from "./googleAnalytics";
import { linkReader, addressesIn, menuLinks, shownCategories } from "./searchClimb";
import type { DeskRow } from "./searchOrder";

type Shop = { books: any[]; pages: any[]; places?: any };
export type LeftOutFix = "show" | "words" | "link" | "open" | "wait";
export type LeftOut = { row: DeskRow; why: string; fix: LeftOutFix };

const path = (url: string) => { try { const at = new URL(url); return `${at.pathname.replace(/\/$/, "")}${at.searchParams.get("event") || ""}`.toLowerCase(); } catch { return ""; } };

/** Google's reason in plain words, and what helps. `twin`: the page Google shows in its place. */
export function whyLeftOut(state: string, twin = ""): { why: string; fix: LeftOutFix } {
  const said = state.toLowerCase();
  if (/duplicate|alternate/.test(said)) return { why: `Google thinks it’s the same as ${twin || "another page"}. Give it its own words.`, fix: "words" };
  if (/crawled/.test(said)) return { why: "Google read it and hasn’t listed it yet. A fuller title and description help.", fix: "words" };
  if (/discovered/.test(said)) return { why: "Google knows the address and hasn’t visited yet. A link from another page helps it get there.", fix: "link" };
  if (!said || /unknown/.test(said)) return { why: "Google hasn’t come across it yet. A link from another page helps.", fix: "link" };
  if (/noindex/.test(said)) return { why: "When Google last looked, this page asked not to be shown.", fix: "wait" };
  return { why: "Google couldn’t open it the last time it looked. It tries again by itself.", fix: "open" };
}

export type OnGoogle = { on: number; out: LeftOut[]; /** Pages Google hasn't been asked about. */ waiting: number };
/** Which pages Google lists. One page can have several addresses: listed at any of them counts. */
export function onGoogle(rows: DeskRow[], found: FoundPage[], shop: Shop): OnGoogle {
  const by = new Map<string, FoundPage[]>();
  for (const f of found) { const key = searchedPlace(f.url, shop)?.key; if (key) by.set(key, [...(by.get(key) || []), f]); }
  const out: LeftOut[] = [];
  let on = 0, waiting = 0;
  for (const row of rows) {
    if (row.item.problems.some((p) => p.id === "hidden")) { out.push({ row, why: "You asked Google not to show this one.", fix: "show" }); continue; }
    const said = by.get(row.key);
    if (!said) { waiting += 1; continue; }
    const listed = (f: FoundPage) => f.verdict === "PASS" || f.verdict === "PARTIAL"
      // The same page under its other address (/books/ and /products/): Google lists it, only there.
      || (!!f.as && path(f.as) !== path(f.url) && searchedPlace(f.as, shop)?.key === row.key);
    if (said.some(listed)) { on += 1; continue; }
    const twin = said[0].as && path(said[0].as) !== path(said[0].url) ? searchedPlace(said[0].as, shop)?.title : "";
    out.push({ row, ...whyLeftOut(said[0].state, twin) });
  }
  const first: LeftOutFix[] = ["words", "link", "show", "open", "wait"];
  return { on, out: out.sort((a, b) => first.indexOf(a.fix) - first.indexOf(b.fix)), waiting };
}

/** Pages nothing in the shop links to. A shop with no collection or category has only its full list, so its products aren't counted. */
export function hardToReach(rows: DeskRow[], shop: Shop, settings: any): DeskRow[] {
  const linked = linkReader({ ...shop, places: shop.places || {} }, settings);
  const grouped = (shop.places?.collections || []).some((c: any) => c?.hidden !== true) || shownCategories(settings).length > 0;
  return rows.filter(({ item }) => (item.kind === "page" || (item.kind === "product" && grouped)) && !item.problems.some((p) => p.id === "hidden") && !linked(item));
}

/** The footer would show this page once it is ticked "in the footer" (an older footer with links typed by hand doesn't). */
export function footerTakes(slug: string, pages: any[], settings: any): boolean {
  const page = pages.find((p) => p?.slug === slug);
  if (!page || pageInFooter(page)) return false;
  return footerLinkGroups(settings, pages.map((p) => (p === page ? { ...p, showInFooter: true } : p))).some((g) => g.items.some((i) => i.type === "page" && i.value === slug));
}

export type BrokenLink = { path: string; /** How often it was asked for, at least; 0 for a link found in the shop itself. */ times: number; from?: string; to?: string };
/** The shop's own pages that no list of products or pages names (App.tsx), a file, or a page in another language. */
const SHOPS_OWN = /^\/(?:admin|book|classes|events|journal|links|membership|rentals|sets|support)(?:\/|$)|\.[a-z0-9]{2,5}$|^\/[a-z]{2}(?:-[a-z]{2})?(?:\/|$)/;
/** Every link to this shop in a page's text, whatever its address looks like. */
const linksIn = (body: unknown) => { const text = String(body || ""); return [...addressesIn(text), ...[...text.matchAll(/href=["'](\/(?!\/)[^"']*)["']/gi)].map((m) => m[1].replace(/&amp;/g, "&"))]; };
/** Addresses that lead nowhere: what people asked for, and links in the shop's own menus and pages. */
export function brokenLinks(missed: MissedPage[], redirects: Redirect[], shop: Shop, settings: any): BrokenLink[] {
  const state = (paths: string[]) => new Map(checkOldLinks(paths, { books: shop.books, pages: shop.pages, settings, redirects }).map((l) => [l.path, l.state]));
  const live = (x: any) => (x?.status || "published") === "published";
  // Two products with one name are linked by their ids, where capitals count: a link that opens as it is written is never broken.
  const opens = (to: string) => { const [, slug] = /^\/(?:books|products)\/([^/?#]+)\/?(?:[?#]|$)/.exec(to) || []; return !!slug && live(findProduct(shop.books, slug, true) ?? { status: "gone" }); };
  const own = [...new Set([...menuLinks(shop, settings).filter((to) => /^\/(?!\/)/.test(to)), ...shop.pages.filter(live).flatMap((p) => linksIn(p.body)), ...shop.books.filter(live).flatMap((b) => linksIn(b.description))]
    .filter((to) => !opens(to)).map(normalizePath).filter((at) => at && !SHOPS_OWN.test(at)))];
  const states = state([...own, ...missed.map((m) => m.path)]);
  const lost = new Map(missed.filter((m) => { const s = states.get(normalizePath(m.path)); return !s || s === "missing"; }).map((m) => [normalizePath(m.path), m]));
  const found = own.filter((at) => states.get(at) === "missing");
  const all: MissedPage[] = [...lost.values(), ...found.filter((at) => !lost.has(at)).map((at) => ({ path: at, times: 0, last: "", from: "own" }))];
  // Asked for once is as likely a slip of the finger; a link in the shop itself counts from the start.
  const near = new Map(forwards(all.map((m) => ({ ...m, times: m.times + 2 })), { ...shop, settings }).map((f) => [f.path, f.to]));
  const mine = new Set(found);
  return all.filter((m) => m.times >= 2 || mine.has(normalizePath(m.path)))
    .map((m) => ({ path: m.path, times: m.times, ...(mine.has(normalizePath(m.path)) ? { from: "own" } : m.from ? { from: m.from } : {}), ...(near.get(m.path) ? { to: near.get(m.path) } : {}) }))
    .sort((a, b) => b.times - a.times);
}

export type Place = { to: string; name: string };
export type PlaceGroup = { label: string; places: Place[] };
/** Everywhere an old address can lead. */
export function placesToSend(shop: Shop, settings: any, services: { slug: string; name: string }[] = []): PlaceGroup[] {
  const all = missedPlaces({ ...shop, settings }), of = (start: RegExp) => all.filter((p) => start.test(p.to)).map(({ to, name }) => ({ to, name })).sort((a, b) => a.name.localeCompare(b.name));
  const selling = settings?.shopKind !== "services";
  return [
    { label: "Your shop", places: [{ to: "/", name: "Home page" }, ...(selling ? [{ to: "/collections/all", name: "Everything you sell" }] : [])] },
    { label: "Collections", places: of(/^\/collections\//) },
    { label: "Products", places: of(new RegExp(`^/${productBase(settings?.sells)}/`)) },
    { label: "Services", places: services.map((s) => ({ to: servicePath(s.slug), name: s.name })) },
    { label: "Pages", places: of(/^\/page\//) },
  ].filter((g) => g.places.length);
}

/** The redirect list with these sent on; `problem` says why one of them can't be. */
export function sendOn(list: Redirect[], items: Redirect[]): { list: Redirect[]; problem: string } {
  const moved = new Set(items.map((i) => normalizePath(i.from))), rest = list.filter((r) => !moved.has(normalizePath(r.from))), index = redirectIndex(rest);
  for (const item of items) {
    const problem = redirectProblemIn(item, index);
    if (problem) return { list, problem };
    addToIndex(index, item);
  }
  return { list: [...rest, ...items.map((i) => ({ from: normalizePath(i.from), to: normalizeTarget(i.to) }))], problem: "" };
}

/** Where people go who still have the link of a product about to be deleted: the first collection or category it is in, or the full list. */
export function placeAfter(book: any, shop: Shop, settings: any): (Place & { why: string }) | null {
  const id = String(book?.id || "");
  const collection = (settings?.collections || []).find((c: any) => c?.name && c.hidden !== true && (c.productIds || []).map(String).includes(id));
  const places = missedPlaces({ ...shop, settings });
  if (collection) { const at = places.find((p) => p.name === String(collection.name) && p.to.startsWith("/collections/")); if (at) return { to: at.to, name: at.name, why: "The collection it was in" }; }
  const category = shownCategories(settings).find((c: any) => (book?.categories || []).includes(c.name));
  if (category) return { to: `/collections/${String(category.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`, name: String(category.name), why: "The category it was in" };
  return settings?.shopKind === "services" ? null : { to: "/collections/all", name: "Everything you sell", why: "Your full list" };
}

/** What is wrong with an address typed by hand: "" when it leads somewhere, or to another website. */
export function typedProblem(to: string, shop: Shop, settings: any, redirects: Redirect[] = []): string {
  if (!to.startsWith("/") || SHOPS_OWN.test(normalizePath(to))) return "";
  return checkOldLinks([to], { books: shop.books, pages: shop.pages, settings, redirects })[0]?.state === "missing" ? `There is no page at ${to}. Check the address, or pick one from the list.` : "";
}

/** The redirect list once a page is gone: every address it had, and every older one that led to it, go to the new place. */
export function afterGone(list: Redirect[], from: string | string[], to: string): { list: Redirect[]; problem: string } {
  const gone = [...new Set([from].flat().map(normalizePath))];
  return sendOn(list.map((r) => (gone.includes(normalizePath(r.to)) ? { ...r, to } : r)).filter((r) => normalizePath(r.to) !== normalizePath(r.from)), gone.map((at) => ({ from: at, to })));
}
