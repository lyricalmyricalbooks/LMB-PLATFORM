// Reads everything an old shop's address can tell us, for the bring-over page: the parts that don't wait for each other
// together, then the rest of a big catalog, its pages and its posts. Nothing is saved, and one part that can't be read
// never stops the others.
import { copyOldPictures, readOldCollections, readOldDetails, readOldLinks, readOldPages, readOldPosts, readOldShopPart, type OldGroup } from "../oldShopApi";
import type { OldPage } from "../oldLinks";
import { oldShopOf } from "./oldShops";
import type { Found } from "./moveTypes";

const PAGES_AT_ONCE = 20, MAX_PAGES = 60;
/** The server reads up to 10,000 products; this only stops a shop that answers the same part for ever. */
const MAX_PARTS = 40;

/** Addresses that are the shop, its listings, its account or its posts, never one of its own pages (as services/moving/oldPages.js). */
const NOT_A_PAGE = /^\/(cart|checkout|account|login|register|search|shop|store|products?|collections?|categor(y|ies)|product-category|product-tag|tags?|blogs?|news|journal|feed|policies|wp-[a-z-]+|sitemap[^/]*|robots\.txt|cdn|apps|tools|admin|password|home)(\/|$)/i;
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

export const NO_PRODUCTS = "We couldn't read the products there. Your old shop's product file brings them.";
const worded = (host: string) => host.replace(/^www\./, "");

/** `onProducts` hears how many products have been read so far; `stop()` true leaves it where it is. */
export async function readOld(address: string, { onProducts, stop = () => false }: { onProducts?: (n: number) => void; stop?: () => boolean } = {}): Promise<Found> {
  const at = address.trim();
  const [details, links, first, collections] = await Promise.allSettled([readOldDetails(at), readOldLinks(at), readOldShopPart(at), readOldCollections(at)]);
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
    let part = first.value;
    found.host = part.host || found.host;
    for (let n = 1; ; n++) {
      found.csvs.push(part.csv);
      found.notes.push(...part.notes);
      keepGroups(part.groups);
      if (!part.next || n >= MAX_PARTS || stop()) break;
      // A part is about 1,000 products; a shop read in one go has nothing to count.
      onProducts?.(n * 1000);
      const cursor = part.next;
      try { part = await readOldShopPart(at, cursor); }
      catch { found.notes.push("Your old shop stopped answering part way, so some products are missing. Its product file has them all."); break; }
      if (part.next === cursor) break;
    }
  } else if (!marketplace) found.notes.push(NO_PRODUCTS);
  found.groups = [...groups.values()];
  if (!stop()) {
    const wanted = found.links.filter(isPage).slice(0, MAX_PAGES);
    const pages = async () => {
      const out: OldPage[] = [];
      for (let i = 0; i < wanted.length && !stop(); i += PAGES_AT_ONCE) {
        const got = await readOldPages(at, wanted.slice(i, i + PAGES_AT_ONCE)).catch(() => null);
        if (got) out.push(...got.pages);
      }
      return out;
    };
    const [p, posts] = await Promise.all([pages(), marketplace ? [] : readOldPosts(at, blogsIn(found.links), found.details?.feeds || []).catch(() => [])]);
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
