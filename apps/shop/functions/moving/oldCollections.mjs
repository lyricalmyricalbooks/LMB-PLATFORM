// GENERATED from services/moving/oldCollections.js by services/moving/sync.mjs. Edit the source, never this copy.
// The old shop's collections with the products inside each, for the bring-over page (23 December 2026), from shops that
// answer them as public lists: /collections.json, then each one's own product list. A shop that only names a category on
// each product is grouped from its products instead (oldShop.js `groupsOf`). Nothing is saved here.
import { getPublicJson } from "./safeFetch.mjs";
import { NOT_AN_ADDRESS, shopOrigin } from "./oldShop.mjs";
import { plainText } from "./productPages.mjs";

export const MAX_COLLECTIONS = 60;
const PAGE_SIZE = 250;
const PAGES_EACH = 4;
const AT_ONCE = 5;
const BUDGET_MS = 35_000;
/** Lists every such shop has that hold everything, or only dress its front page. */
const EVERYTHING = /^(all|frontpage|all-products|home-page|homepage)$/i;

const text = (v) => (typeof v === "string" ? v.trim() : "");
const photo = (v) => { const raw = text(v?.src ?? v); try { const u = new URL(raw.startsWith("//") ? `https:${raw}` : raw); return raw && u.protocol === "https:" ? u.href : ""; } catch { return ""; } };

/**
 * { ok: true, host, collections, more } (an empty list when the shop has none to give): each { name, slug, description,
 * photo, oldPath, products: [old product address] }. `more`: some couldn't be read in time.
 */
export async function readOldCollections(input, { getJson = (url) => getPublicJson(url), now = () => Date.now() } = {}) {
  const origin = shopOrigin(input);
  if (!origin) return { ok: false, message: NOT_AN_ADDRESS };
  const host = new URL(origin).hostname;
  const began = now();
  let list = null;
  try { list = await getJson(`${origin}/collections.json?limit=${PAGE_SIZE}`); } catch { list = null; }
  const found = (Array.isArray(list?.collections) ? list.collections : []).filter((c) => /^[a-z0-9][^\s/?#]{0,120}$/i.test(text(c?.handle)) && text(c?.title) && !EVERYTHING.test(c.handle) && c.products_count !== 0);
  const wanted = found.slice(0, MAX_COLLECTIONS);
  const collections = [];
  let unread = found.length - wanted.length;
  const one = async (c) => {
    const products = [];
    for (let page = 1; page <= PAGES_EACH; page++) {
      if (now() - began > BUDGET_MS) { if (page === 1) return null; break; }
      let read = null;
      try { read = await getJson(`${origin}/collections/${encodeURIComponent(c.handle)}/products.json?limit=${PAGE_SIZE}&page=${page}`); } catch { read = null; }
      if (!Array.isArray(read?.products)) { if (page === 1) return null; break; }
      for (const p of read.products) if (text(p?.handle)) products.push(`/products/${text(p.handle).toLowerCase()}`);
      if (read.products.length < PAGE_SIZE) break;
    }
    return { name: plainText(c.title).slice(0, 100), slug: c.handle.toLowerCase(), description: plainText(c.description ?? c.body_html ?? "").slice(0, 1000), photo: photo(c.image), oldPath: `/collections/${c.handle}`, products: [...new Set(products)] };
  };
  for (let i = 0; i < wanted.length; i += AT_ONCE) {
    for (const read of await Promise.all(wanted.slice(i, i + AT_ONCE).map(one))) {
      if (!read) unread += 1;
      else if (read.products.length) collections.push(read);
    }
  }
  return { ok: true, host, collections, more: unread > 0 };
}
