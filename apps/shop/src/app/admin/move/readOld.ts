// Reads everything an old shop's address can tell us, for the bring-over page: the parts that don't wait for each other
// together, then the rest of a big catalog, its pages and its posts. Nothing is saved, and one part that can't be read
// never stops the others.
import { copyOldPictures, readOldCollections, readOldDetails, readOldLinks, readOldPagesAndShelves, readOldPosts, readOldShopPart, type OldGroup, type OldShelf } from "../oldShopApi";
import { readProductExport } from "../shopMove";
import type { OldPage } from "../oldLinks";
import { oldShopOf } from "./oldShops";
import type { Found } from "./moveTypes";

const PAGES_AT_ONCE = 20, MAX_PAGES = 60;
/** The server reads up to 10,000 products; this only stops a shop that answers the same part for ever. */
const MAX_PARTS = 40;

/** Addresses that are the shop, its listings, its account or its posts, never one of its own pages (the same list as services/moving/oldPages.js; readOld.test.ts compares them). */
const NOT_A_PAGE = /^\/(cart|checkout|account|login|register|search|shop|store|products?|collections?|categor(y|ies)|product-category|product-tag|tags?|blogs?|news|journal|feed|policies|wp-[a-z-]+|sitemap[^/]*|robots\.txt|cdn|apps|tools|admin|password|my-account|members?|member-area|log-?in|sign-?(in|up)|lost-password|order-(tracking|confirmation|received|status)|track-(my-)?order|wishlist|thank-?-?you[^/]*|payment-(confirmation|failed)|404|coming-soon|maintenance|sample-page|hello-world|blank(-page)?|new-page|copy-of-[^/]*|[^/]*-(bak|backup)|(cart|checkout|my-account|shop|store)-\d+|cart-page|checkout-page|home|homepage|home-?\d+|full-?screen-page|popup-[^/]*|test(-page)?|demo(-page)?)(\/|$)/i;
export const isPage = (p: string) => /^\/pages\/[^/]+$/i.test(p)
  || (/^\/[^/]+$/.test(p) && !NOT_A_PAGE.test(p) && !/^\/[a-z]{2}([_-][a-z]{2})?$/i.test(p) && !/\.(?!html?$)[a-z0-9]{2,4}$/i.test(p));

/** The lists its posts are in: "/blogs/news/opening-night" → "/blogs/news", "/journal/hello" → "/journal". */
export function blogsIn(paths: string[]): string[] {
  const out = new Set<string>();
  for (const p of paths) {
    const m = /^(\/blogs\/[^/]+)\/[^/]+/.exec(p) || /^(\/(?:blog|journal|news|stories|posts))\/[^/]+/.exec(p);
    if (m) out.add(m[1]);
  }
  return [...out].slice(0, 5);
}

/** An address that can only be a shelf of products ("/category/kitchen"). */
const SHELF_PATH = /^\/(category|categories|collections?|shop|store)\/[^/]+$/i;

const plainPath = (p: string) => { let at = p; try { at = decodeURI(p); } catch { /* as written */ } return at.toLowerCase().replace(/\/+$/, ""); };

/**
 * What the old shop's product pages really are: a shelf holding two or more of the products that came is a collection;
 * one that holds nearly all of them, or none, stays the page it was.
 */
export function sortShelves(shelves: OldShelf[], known: Set<string>, hasGroups: boolean): { collections: NonNullable<Found["shelves"]>; pages: OldPage[] } {
  const collections: NonNullable<Found["shelves"]> = [], pages: OldPage[] = [];
  for (const { name, products, ...page } of shelves) {
    const here = products.filter((p) => known.has(plainPath(p)));
    const everything = known.size > 5 && here.length >= known.size * 0.9;
    if (here.length >= 2 && !(everything && hasGroups)) collections.push({ name, slug: page.slug, description: "", photo: "", oldPath: page.path, products: here });
    else if (page.body && !SHELF_PATH.test(page.path)) pages.push(page);
  }
  return { collections, pages };
}

/** What has been found so far, told while a shop is being read: undefined until that part has answered. */
export interface SoFar { name?: string; /** The first products, to show on the way. */ csv?: string; logo?: string; products?: { n: number; of: number; done: boolean }; collections?: number; pages?: number; pagesDone?: boolean; posts?: number }

export const NO_PRODUCTS = "We couldn't read the products there. Your old shop's product file brings them.";
const worded = (host: string) => host.replace(/^www\./, "");

/**
 * `onFound` hears what has been found so far. `stop()` true leaves it where it is; `enough()` true reads no more
 * products, but still the pages and posts.
 */
export async function readOld(address: string, { onFound, stop = () => false, enough = () => false }: { onFound?: (so: SoFar) => void; stop?: () => boolean; enough?: () => boolean } = {}): Promise<Found> {
  const at = address.trim();
  const so: SoFar = {};
  const hear = (more: SoFar) => { Object.assign(so, more); onFound?.({ ...so }); };
  const [details, links, first, collections] = await Promise.allSettled([
    readOldDetails(at).then((d) => { hear({ name: d.name, logo: d.logo }); return d; }), readOldLinks(at),
    readOldShopPart(at).then((p) => { hear({ csv: p.csv, products: { n: p.products, of: p.of, done: !p.next } }); return p; }), readOldCollections(at),
  ]);
  const marketplace = oldShopOf(at) === "etsy";
  if (details.status === "rejected" && links.status === "rejected" && first.status === "rejected" && !marketplace) throw first.reason;
  const found: Found = {
    address: at, host: at.replace(/^https?:\/\//, "").replace(/\/.*$/, ""), name: "", marketplace, details: null, csvs: [], groups: [], collections: [], pages: [], posts: [], links: [], notes: [],
  };
  if (details.status === "fulfilled") { found.details = details.value; found.host = details.value.host || found.host; found.name = details.value.name; }
  if (links.status === "fulfilled") found.links = links.value.paths.filter((p) => p !== "/");
  if (collections.status === "fulfilled") found.collections = collections.value;
  const groups = new Map<string, OldGroup>();
  const keepGroups = (list: OldGroup[]) => list.forEach((g) => { const was = groups.get(g.name); groups.set(g.name, { name: g.name, products: [...new Set([...(was?.products || []), ...g.products])] }); });
  if (first.status === "fulfilled") {
    let part = first.value, read = part.products;
    const currencies = new Set<string>();
    found.host = part.host || found.host;
    for (let n = 1; ; n++) {
      found.csvs.push(part.csv);
      found.notes.push(...part.notes);
      keepGroups(part.groups);
      if (part.currency) currencies.add(part.currency);
      if (!part.next || n >= MAX_PARTS || stop()) break;
      if (enough()) { found.notes.push("You stopped part way, so the rest of your old shop's products stay behind."); break; }
      const cursor = part.next;
      try { part = await readOldShopPart(at, cursor); }
      catch { found.notes.push("Your old shop stopped answering part way, so some products are missing. Its product file has them all."); break; }
      read += part.products;
      hear({ products: { n: read, of: Math.max(first.value.of, read), done: !part.next } });
      if (part.next === cursor) break;
    }
    hear({ products: { n: read, of: read, done: true } });
    // Prices in two currencies can't be told apart, so nothing is said about either.
    if (currencies.size === 1) found.currency = [...currencies][0];
  } else if (!marketplace) found.notes.push(NO_PRODUCTS);
  found.groups = [...groups.values()];
  // None yet isn't none: its pages may turn out to be shelves.
  const told = found.collections.length || found.groups.length;
  if (told) hear({ collections: told });
  if (!stop()) {
    const grouped = found.collections.length > 0 || found.groups.length > 0;
    const wanted = [...found.links.filter(isPage).slice(0, MAX_PAGES), ...(grouped ? [] : found.links.filter((p) => SHELF_PATH.test(p)).slice(0, MAX_PAGES))];
    const shelves: OldShelf[] = [];
    const pages = async () => {
      const out: OldPage[] = [];
      for (let i = 0; i < wanted.length && !stop(); i += PAGES_AT_ONCE) {
        const got = await readOldPagesAndShelves(at, wanted.slice(i, i + PAGES_AT_ONCE)).catch(() => null);
        if (got) { out.push(...got.pages); shelves.push(...got.shelves); hear({ pages: out.length }); }
      }
      hear({ pages: out.length, pagesDone: true });
      return out;
    };
    const [p, posts] = await Promise.all([pages(), marketplace ? [] : readOldPosts(at, blogsIn(found.links), found.details?.feeds || []).catch(() => []).then((list) => { hear({ posts: list.length }); return list; })]);
    const known = new Set(found.csvs.flatMap((c) => readProductExport(c)?.books.flatMap((b) => b.oldPaths.map(plainPath)) ?? []));
    const sorted = sortShelves(shelves, known, grouped);
    found.shelves = sorted.collections;
    hear({ collections: told || sorted.collections.length });
    p.push(...sorted.pages);
    const postPaths = new Set(posts.map((x) => x.oldPath));
    found.pages = p.filter((x) => !postPaths.has(x.path));
    found.posts = posts;
  }
  found.name ||= worded(found.host);
  found.notes = [...new Set(found.notes)];
  return found;
}

/** The old addresses' copies in this shop's own files, twenty at a time. A picture that can't be read is simply missing. */
export async function copyPictures(urls: string[]): Promise<Record<string, string>> {
  const list = [...new Set(urls.filter((u) => /^https:\/\//i.test(u)))];
  const out: Record<string, string> = {};
  for (let i = 0; i < list.length; i += 20) Object.assign(out, await copyOldPictures(list.slice(i, i + 20)).catch(() => ({})));
  return out;
}
