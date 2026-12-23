// GENERATED from services/moving/oldShop.js by services/moving/sync.mjs. Edit the source, never this copy.
// Bring a shop over from its web address (code plan 23.2). The press types its old shop's address; this reads the
// product list the common shop builders publish for everyone (no sign-in, no key) and writes it as a product file in
// the one-line-per-edition layout the shop's importer already reads (apps/shop/src/app/admin/shopMove.ts
// "handle-rows", the layout Backups & export also writes). The press's browser then previews that file exactly as if
// it had been downloaded and dropped in, so the preview, the safety rules and the old-link redirects are the same.
//
// Four public lists are tried, in order, each page by page: a `products` list at /products.json, a list of products
// with permalinks and options at the same address, the store list under /wp-json/wc/store/v1/products, and a store
// page read with ?format=json (the page the press typed, else /shop, /store, /products or /shop-1; plan 23.10). Only
// that last one shows stock counts; the others only say "sold out" (0). A shop whose front page points at a product
// address of its own (siteStore.js) is read there. When none answers, the old shop's site map is read for its product
// pages: a store page found there is read as above, else each product page's own data (pageData.js) or description of
// the product (productPages.js). Press-facing words never name another shop system.
//
// Each read also says which currency the old shop's prices are in, when it tells (`currency`), so the bring-over page
// can say so rather than carry the same numbers into another currency without a word.
//
// A big shop is read in parts (the bring-over page, 23 December 2026): each answer says where the next part starts
// (`next`), and the caller asks again with it as `cursor`, up to MAX_CATALOG products in all.
import { getPublicJson, getPublicPage, getPublicText } from "./safeFetch.mjs";
import { readOldLinks } from "./oldLinks.mjs";
import { MAX_PAGE_PRODUCTS, productPaths, readProductPages } from "./productPages.mjs";
import { SITE_PAGE, fromSiteStore, siteStoreAt, siteStorePage } from "./siteStore.mjs";
import { decode, largePhoto, plainText } from "./words.mjs";

export const MAX_PRODUCTS = 2000;
const PAGE_SIZE = 100;
/** One part of a big shop, small enough to answer well inside the server's time limit. */
export const PART = 1000;
/** The most products one move brings over. */
export const MAX_CATALOG = 10_000;
/** A part stops starting new reads here and says where to carry on. */
const PART_MS = 35_000;

export const NOT_AN_ADDRESS = "Type your old shop's web address, like yourshop.com.";
export const NOTHING_FOUND = "We couldn't read the products at that address. Download the product file from your old shop instead, and choose it here.";
export const UNREACHABLE = "We couldn't reach that address. Check it and try again, or choose your old shop's product file instead.";
export const MARKETPLACE = "Big marketplaces don't let other sites read your shop. Download your listings file there and choose it here instead.";
/** Marketplaces that refuse every outside read: the press is sent to their file straight away. */
const MARKETPLACES = /(^|\.)(etsy\.com|ebay\.[a-z.]+|amazon\.[a-z.]+|faire\.com|redbubble\.com|society6\.com|depop\.com|vinted\.[a-z.]+)$/i;
export const isMarketplace = (host) => MARKETPLACES.test(String(host));

/** The old shop's address as an https origin, from whatever the press typed ("yourshop.com", "http://…/shop"). */
export function shopOrigin(input) {
  const typed = String(input ?? "").trim();
  if (!typed || typed.length > 200 || /\s/.test(typed)) return null;
  let u;
  try { u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || !u.hostname.includes(".")) return null;
  return `https://${u.hostname.toLowerCase()}`;
}

/** The page the press typed after the address ("/shop" from "yourshop.com/shop/"), or "" for none. */
export function shopPath(input) {
  const typed = String(input ?? "").trim();
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
    const path = u.pathname.replace(/\/+$/, "");
    return /^(\/[A-Za-z0-9._~-]+){1,3}$/.test(path) ? path : "";
  } catch { return ""; }
}

const HEADINGS = ["Handle", "Title", "Body (HTML)", "Type", "Tags", "Option1 Name", "Option1 Value", "Option2 Name", "Option2 Value",
  "Option3 Name", "Option3 Value", "Variant SKU", "Variant Grams", "Variant Inventory Qty", "Variant Price", "Variant Compare At Price",
  "Image Src", "Image Position", "Old page address"];

const cell = (v) => { const s = String(v ?? ""); return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; };
const csvCell = (v) => { const s = cell(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const text = (v) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const https = (v, origin) => {
  const s = text(v).trim();
  if (!s) return "";
  try { const u = new URL(s.startsWith("//") ? `https:${s}` : s, origin); return u.protocol === "https:" || u.protocol === "http:" ? largePhoto(`https://${u.host}${u.pathname}${u.search}`) : ""; } catch { return ""; }
};
const pathOf = (v, origin) => { try { const u = new URL(text(v), origin); return u.pathname !== "/" ? u.pathname : ""; } catch { return ""; } };
const money = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? String(Math.round(n * 100) / 100) : ""; };

/**
 * One product in this shop's words: { handle, title, html, type, tags[], options[] (names), versions: [{ picks[],
 * sku, grams, stock (0 or ""), price, was }], photos[], oldPath }.
 */
function rowsOf(p) {
  const rows = [];
  const versions = p.versions.length ? p.versions : [{ picks: [], sku: "", grams: "", stock: "", price: "", was: "" }];
  const lines = Math.max(versions.length, p.photos.length);
  for (let i = 0; i < lines; i++) {
    const v = versions[i];
    const row = Object.fromEntries(HEADINGS.map((h) => [h, ""]));
    row.Handle = p.handle;
    if (i === 0) {
      Object.assign(row, { Title: p.title, "Body (HTML)": p.html, Type: p.type, Tags: p.tags.join(", "), "Old page address": p.oldPath });
      p.options.slice(0, 3).forEach((name, n) => { row[`Option${n + 1} Name`] = name; });
    }
    if (v) {
      v.picks.slice(0, 3).forEach((value, n) => { row[`Option${n + 1} Value`] = value; });
      Object.assign(row, { "Variant SKU": v.sku, "Variant Grams": v.grams, "Variant Inventory Qty": v.stock, "Variant Price": v.price, "Variant Compare At Price": v.was });
    }
    if (p.photos[i]) Object.assign(row, { "Image Src": p.photos[i], "Image Position": String(i + 1) });
    rows.push(HEADINGS.map((h) => csvCell(row[h])).join(","));
  }
  return rows;
}

/** Products from a `{ products: [...] }` list (handles, variants with option1-3, images with src). */
export function fromProductsList(items, origin) {
  return items.filter((p) => p && text(p.handle) && text(p.title)).map((p) => {
    const options = (Array.isArray(p.options) ? p.options : []).map((o) => text(o?.name)).filter((n) => n && n !== "Title");
    const versions = (Array.isArray(p.variants) ? p.variants : []).map((v) => ({
      picks: [v?.option1, v?.option2, v?.option3].map(text).filter((x) => x && x !== "Default Title"),
      sku: text(v?.sku), grams: Number(v?.grams) > 0 ? String(Math.round(Number(v.grams))) : "", stock: v?.available === false ? "0" : "",
      price: money(v?.price), was: Number(v?.compare_at_price) > Number(v?.price) ? money(v.compare_at_price) : "",
    }));
    const tags = Array.isArray(p.tags) ? p.tags.map(text).filter(Boolean) : text(p.tags).split(",").map((t) => t.trim()).filter(Boolean);
    return {
      handle: text(p.handle).toLowerCase(), title: text(p.title), html: text(p.body_html), type: text(p.product_type), tags, options,
      versions, photos: (Array.isArray(p.images) ? p.images : []).map((i) => https(i?.src, origin)).filter(Boolean), oldPath: `/products/${text(p.handle).toLowerCase()}`,
    };
  });
}

/** Products from a list of products with a permalink and options (each option its own price and sold-out flag). */
export function fromPermalinkList(items, origin) {
  return items.filter((p) => p && text(p.permalink) && text(p.name)).map((p) => {
    const opts = Array.isArray(p.options) ? p.options : [];
    const several = opts.length > 1 || (opts.length === 1 && text(opts[0]?.name) && text(opts[0]?.name) !== text(p.name) && !/^default$/i.test(text(opts[0]?.name)));
    const version = (o) => ({ picks: several ? [text(o?.name)] : [], sku: "", grams: "", stock: o?.sold_out || p.status === "sold-out" ? "0" : "", price: money(o?.price ?? p.price), was: "" });
    const versions = opts.length ? (several ? opts.map(version) : [version(opts[0])]) : [version({ price: p.price })];
    const categories = (Array.isArray(p.categories) ? p.categories : []).map((c) => text(c?.name)).filter(Boolean);
    return {
      handle: text(p.permalink).toLowerCase(), title: text(p.name), html: text(p.description), type: categories[0] || "", tags: categories.slice(1), groups: categories,
      options: several ? ["Option"] : [], versions,
      photos: (Array.isArray(p.images) ? p.images : []).map((i) => https(i?.secure_url || i?.url, origin)).filter(Boolean),
      oldPath: pathOf(p.url, origin) || `/product/${text(p.permalink).toLowerCase()}`,
    };
  });
}

/**
 * A store-list product's stock: "0" when sold out; the count when the shop keeps one (it shows as how many can go in
 * one basket, or as "only N left"); else "" (not public).
 */
function storeStock(p) {
  if (p.is_in_stock === false) return "0";
  const low = Number(p.low_stock_remaining);
  if (Number.isInteger(low) && low >= 0) return String(low);
  const most = Number(p.add_to_cart?.maximum);
  return p.sold_individually !== true && Number.isInteger(most) && most > 1 && most < 9999 ? String(most) : "";
}

const minorUnits = (prices) => { const minor = Number(prices?.currency_minor_unit); return 10 ** (Number.isInteger(minor) && minor >= 0 && minor <= 4 ? minor : 2); };
/** A store-list product's price now and, on sale, before. */
function storePrices(prices) {
  const unit = minorUnits(prices);
  const amount = (v) => (text(v) && Number.isFinite(Number(v)) ? money(Number(v) / unit) : "");
  const regular = amount(prices?.regular_price), now = amount(prices?.price) || regular;
  return { price: now, was: Number(regular) > Number(now) ? regular : "" };
}
const MAX_VERSIONS = 100;

/**
 * A store-list product's choices as versions, from the shop's own list of them (`sold`, by number), or null when one of
 * them can't be told. A choice left open ("any size") is every one of its values at that price.
 */
function storeVersions(p, sold) {
  const attributes = (Array.isArray(p.attributes) ? p.attributes : []).filter((a) => a?.has_variations && text(a.name));
  if (!attributes.length) return null;
  const same = (a, b) => decode(text(a)).trim().toLowerCase() === decode(text(b)).trim().toLowerCase();
  const versions = [];
  const seen = new Set();
  for (const v of p.variations) {
    const one = sold.get(Number(v?.id));
    if (!one) continue;
    const values = attributes.map((a) => {
      const terms = (Array.isArray(a.terms) ? a.terms : []).map((t) => ({ name: plainText(t?.name), slug: text(t?.slug) })).filter((t) => t.name);
      const given = (Array.isArray(v.attributes) ? v.attributes : []).find((x) => same(x?.name, a.name))?.value;
      if (!text(given)) return terms.map((t) => t.name);
      return [terms.find((t) => same(t.slug, given) || same(t.name, given))?.name || plainText(given)];
    });
    if (values.some((list) => !list.length)) return null;
    const combos = values.reduce((all, list) => all.flatMap((had) => list.map((x) => [...had, x])), [[]]);
    const open = combos.length > 1;
    for (const picks of combos) {
      const key = picks.join("\n").toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (versions.length >= MAX_VERSIONS) return null;
      versions.push({ picks, sku: open ? "" : text(one.sku), grams: "", stock: open && storeStock(one) !== "0" ? "" : storeStock(one), ...storePrices(one.prices) });
    }
  }
  return versions.length ? { options: attributes.map((a) => plainText(a.name)), versions } : null;
}

/**
 * Products from the store list (prices in minor units). `sold`: the shop's list of choices by number, with each one's
 * own price; a product whose choices aren't in it stays one version, with a note.
 */
export function fromStoreList(items, origin, notes, sold = new Map()) {
  let withChoices = 0;
  const products = items.filter((p) => p && text(p.slug) && text(p.name)).map((p) => {
    const has = Array.isArray(p.variations) && p.variations.length > 0;
    const choices = has ? storeVersions(p, sold) : null;
    if (has && !choices) withChoices++;
    const names = (v) => (Array.isArray(v) ? v : []).map((c) => plainText(c?.name)).filter(Boolean);
    const sku = text(p.sku);
    return {
      handle: text(p.slug).toLowerCase(), title: plainText(p.name), html: text(p.description) || text(p.short_description),
      type: names(p.categories)[0] || "", groups: names(p.categories), tags: names(p.tags), options: choices?.options ?? [],
      versions: choices?.versions.map((v) => (v.sku && v.sku === sku ? { ...v, sku: "" } : v)) ?? [{ picks: [], sku, grams: "", stock: storeStock(p), ...storePrices(p.prices) }],
      photos: (Array.isArray(p.images) ? p.images : []).map((i) => https(i?.src, origin)).filter(Boolean),
      oldPath: pathOf(p.permalink, origin), currency: text(p.prices?.currency_code),
    };
  });
  if (withChoices) notes.push(`${withChoices} product${withChoices === 1 ? " has" : "s have"} choices (like sizes) whose prices your old shop doesn't show publicly. ${withChoices === 1 ? "It comes" : "They come"} over with one price: add the choices in the product editor, or bring the product file instead.`);
  return products;
}

/** The choices of every product in `items`, by number, a hundred at a time and a few together. One that can't be read is missing. */
async function storeChoices(items, origin, getJson, late) {
  const ids = [...new Set(items.flatMap((p) => (Array.isArray(p?.variations) ? p.variations : []).map((v) => Number(v?.id)).filter((n) => Number.isInteger(n) && n > 0)))];
  const sold = new Map();
  const asks = [];
  for (let i = 0; i < ids.length; i += PAGE_SIZE) asks.push(ids.slice(i, i + PAGE_SIZE));
  for (let i = 0; i < asks.length && !late(); i += 4) {
    const read = await Promise.all(asks.slice(i, i + 4).map((some) => Promise.resolve(getJson(`${origin}/wp-json/wc/store/v1/products?type=variation&per_page=${PAGE_SIZE}&include=${some.join(",")}`)).catch(() => null)));
    // A shop too old to list its choices says so once: nothing more is asked.
    if (i === 0 && !read.some((r) => Array.isArray(r) && r.some((v) => ids.includes(Number(v?.id))))) break;
    for (const v of read.flat()) if (v && Number.isInteger(Number(v.id)) && v.prices) sold.set(Number(v.id), v);
  }
  return sold;
}

/**
 * Products from a store page's items (plan 23.10): each with structuredContent.variants (attributes by option name,
 * priceMoney, salePriceMoney when onSale, qtyInStock unless unlimited), photos in items[].assetUrl, fullUrl.
 */
export function fromStorePage(items, origin, shelf = "") {
  return items.filter((p) => p && text(p.urlId) && text(p.title)).map((p) => {
    const variants = Array.isArray(p.structuredContent?.variants) ? p.structuredContent.variants : Array.isArray(p.variants) ? p.variants : [];
    const ordering = Array.isArray(p.structuredContent?.variantOptionOrdering) ? p.structuredContent.variantOptionOrdering : p.variantOptionOrdering;
    const options = (Array.isArray(ordering) && ordering.length ? ordering : Object.keys(variants[0]?.attributes ?? {})).map(text).filter(Boolean);
    const amount = (m, cents) => (text(m?.value) ? money(m.value) : Number.isFinite(Number(cents)) ? money(Number(cents) / 100) : "");
    const versions = variants.map((v) => {
      const regular = amount(v?.priceMoney, v?.price), sale = v?.onSale ? amount(v?.salePriceMoney, v?.salePrice) : "";
      const onSale = Number(sale) > 0 && Number(sale) < Number(regular);
      const qty = Number(v?.qtyInStock);
      return {
        picks: options.map((n) => text(v?.attributes?.[n])).filter(Boolean), sku: text(v?.sku), grams: "",
        stock: v?.unlimited ? "" : Number.isInteger(qty) && qty >= 0 ? String(qty) : "", price: onSale ? sale : regular, was: onSale ? regular : "",
      };
    });
    const photos = (Array.isArray(p.items) ? p.items : []).map((i) => https(i?.assetUrl, origin)).filter(Boolean);
    return {
      handle: text(p.urlId).toLowerCase(), currency: text((variants[0]?.priceMoney ?? variants[0]?.salePriceMoney)?.currency), title: plainText(p.title), html: text(p.body) || text(p.excerpt), type: (Array.isArray(p.categories) ? p.categories.map(text).filter(Boolean) : [])[0] || "",
      groups: [...(shelf ? [shelf] : []), ...(Array.isArray(p.categories) ? p.categories.map(plainText).filter(Boolean) : [])],
      tags: Array.isArray(p.tags) ? p.tags.map(text).filter(Boolean) : [], options: versions.some((v) => v.picks.length) ? options : [],
      versions, photos: photos.length ? photos : [https(p.assetUrl, origin)].filter(Boolean), oldPath: pathOf(p.fullUrl, origin),
    };
  });
}

const STORE_PAGES = ["/shop", "/store", "/products", "/shop-1"];
const MORE_STORES = 12;
/** Front-page links that are never another store page. */
const NOT_A_STORE = /^\/(cart|checkout|account|login|search|about|contact|faqs?|blog|news|journal|press|policies|privacy|terms|shipping|returns?|newsletter|home|config|s)(\/|$)|-policy$|\.[a-z0-9]{2,4}$/i;
const isStorePage = (j) => j?.collection?.typeName === "products" && Array.isArray(j?.items);

/** The store page's address after `page`, on the same site, or "" at the end. */
function nextStorePage(page, origin) {
  if (!page?.pagination?.nextPage) return "";
  try {
    const next = new URL(text(page.pagination.nextPageUrl), origin);
    if (next.origin !== origin || next.pathname === "/") return "";
    next.searchParams.delete("format");
    return `${next.pathname}${next.search}`;
  } catch { return ""; }
}

/**
 * A store page's items, following its next-page links on the same site: { items, next } (next: where the next part
 * starts, "" at the end). Null when no page is a store page. `from` starts at a page an earlier part answered.
 */
async function storePageItems(origin, typedPath, getJson, { usual = STORE_PAGES, max = MAX_PRODUCTS, from = "", late = () => false } = {}) {
  const jsonAt = (path) => { const u = new URL(path, origin); u.searchParams.set("format", "json"); return u.href; };
  for (const path of from ? [from] : [...new Set([typedPath, ...usual].filter(Boolean))]) {
    let page = await getJson(jsonAt(path));
    if (!isStorePage(page)) continue;
    const items = [];
    const seen = new Set();
    // Each product once, by its address word: a next-page link that leads back to a page already read ends the list.
    const add = (batch) => batch.filter((p) => { const key = text(p?.urlId).toLowerCase(); if (key && seen.has(key)) return false; seen.add(key); items.push(p); return true; }).length;
    add(page.items);
    let next = nextStorePage(page, origin);
    for (let n = 1; next && n < 100 && items.length < max && !late(); n++) {
      page = await getJson(jsonAt(next));
      if (!isStorePage(page) || !page.items.length || !add(page.items)) { next = ""; break; }
      next = nextStorePage(page, origin);
    }
    return { items: items.slice(0, max), next, path, name: plainText(page.collection?.title) };
  }
  return null;
}

/**
 * The other store pages of a shop that has several (Books, Prints, Sale): the pages its front page links to and the ones
 * its product addresses sit under. Each is a shelf of its own: { items, name }. Read only once the first one is done.
 */
async function otherStores(origin, first, items, { getJson, getPage, links = [], late }) {
  let front = "";
  try { front = String((await getPage(`${origin}/`)) ?? ""); } catch { /* the first store page is enough */ }
  const linked = [...front.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#?]+)["']/gi)].map((m) => { try { const u = new URL(decode(m[1]), origin); return u.hostname.replace(/^www\./, "") === new URL(origin).hostname.replace(/^www\./, "") ? u.pathname.replace(/\/+$/, "") : ""; } catch { return ""; } });
  const under = [...links, ...items.map((p) => pathOf(p?.fullUrl, origin))].map((p) => /^((?:\/[^/]+){1,2})\/p\/[^/]+$/.exec(p)?.[1] ?? "");
  const wanted = [...new Set([...under, ...linked])].filter((p) => p && p !== first && /^(\/[^/]+){1,2}$/.test(p) && !NOT_A_STORE.test(p) && !items.some((i) => pathOf(i?.fullUrl, origin) === p)).slice(0, MORE_STORES);
  const found = [];
  for (let i = 0; i < wanted.length && !late(); i += 4) {
    const read = await Promise.all(wanted.slice(i, i + 4).map((path) => storePageItems(origin, path, getJson, { usual: [], late }).catch(() => null)));
    found.push(...read.filter((r) => r?.items.length));
  }
  return found;
}

/** Every store page's products, each once; with several store pages, each page is also one of the shop's collections. */
async function wholeStore(origin, first, deps) {
  const others = first.next ? [] : await otherStores(origin, first.path, first.items, deps);
  const shelves = [first, ...others];
  const out = new Map();
  for (const s of shelves) for (const p of fromStorePage(s.items, origin, others.length ? s.name : "")) {
    const had = out.get(p.handle + p.title.toLowerCase());
    if (had) had.groups = [...new Set([...had.groups, ...p.groups])]; else out.set(p.handle + p.title.toLowerCase(), p);
  }
  return [...out.values()];
}

/**
 * The last way in: the old shop's public site map. A store page it lists (an address like /books/p/fern-atlas lives on
 * the store page /books) is read like the store pages above; else its product pages are read one by one.
 */
async function fromSiteMap(origin, input, { getJson, getText, getPage, notes, shown, from = 0, parts, max, late }) {
  let links;
  try { links = await readOldLinks(input, { getText }); } catch { return null; }
  if (!links?.ok) return null;
  const stores = [...new Set(links.paths.map((p) => /^((?:\/[^/]+){1,2})\/p\/[^/]+$/.exec(p)?.[1]).filter(Boolean))];
  for (const store of from ? [] : stores.slice(0, 3)) {
    const read = await storePageItems(origin, store, getJson, { usual: [], max, late });
    if (read?.items.length) { shown(); return { products: await wholeStore(origin, read, { getJson, getPage, links: links.paths, late: late ?? (() => false) }), next: read.next && `next:${read.next}` }; }
  }
  const read = await readProductPages(origin, links.paths, getPage, { from });
  if (parts) return { products: read.products, next: read.more ? `map:${read.at}` : "", of: productPaths(links.paths).length };
  if (read.more || read.products.length >= MAX_PAGE_PRODUCTS) notes.push(`We read your first ${read.products.length} products from their pages. Bring your old shop's product file for the rest.`);
  return { products: read.products, next: "" };
}

/** The products as a product file in the one-line-per-edition layout. */
export function productsCsv(products) {
  // An old shop can give two products the same stock code; the shop needs each code once, so a repeat is left blank
  // (the product still comes over) rather than leaving the second product out.
  const codes = new Set();
  const once = products.map((p) => ({ ...p, versions: p.versions.map((v) => {
    const code = text(v.sku).trim().toLowerCase();
    if (!code) return v;
    if (codes.has(code)) return { ...v, sku: "" };
    codes.add(code);
    return v;
  }) }));
  return [HEADINGS.join(","), ...once.flatMap(rowsOf)].join("\n") + "\n";
}

/**
 * Every item of a paged list, each once (by `keyOf`): a site that ignores the page number answers the same page again,
 * so a page that brings nothing new ends the list rather than repeating every product up to the cap. A later page that
 * can't be read (the site stopped answering, or asked us to slow down) keeps what was read and calls `onCut`.
 */
async function pages(first, next, read, keyOf, { onCut = () => {}, max = MAX_PRODUCTS, start = 1, size = PAGE_SIZE, late = () => false, onMore = () => {} } = {}) {
  const items = [];
  const seen = new Set();
  for (let page = start; page < start + Math.ceil(max / size); page++) {
    let raw;
    if (page > start && late()) { onMore(page); break; }
    if (page === start) raw = await first;
    else {
      try { raw = await next(page); } catch { raw = null; }
      if (raw == null) { onCut(items.length); break; }
    }
    const batch = read(raw);
    if (!batch) return page === start ? null : items;
    const fresh = batch.filter((item) => { const key = text(keyOf(item)).toLowerCase(); if (key && seen.has(key)) return false; seen.add(key); return true; });
    items.push(...fresh);
    if (!fresh.length || batch.length < size) break;
    if (items.length >= max || page + 1 >= start + Math.ceil(max / size)) { onMore(page + 1); break; }
  }
  return items.slice(0, max);
}

const publicJson = (url) => getPublicJson(url);
const none = async () => null;

/** The one currency the products are priced in, or "" when the old shop doesn't say or uses several. */
async function currencyOf(origin, products, getJson) {
  const told = [...new Set(products.map((p) => text(p.currency).toUpperCase()).filter((c) => /^[A-Z]{3}$/.test(c)))];
  if (told.length) return told.length === 1 ? told[0] : "";
  // The first kind of list has no currency in it: the shop's own short card does.
  if (!products[0]?.oldPath.startsWith("/products/")) return "";
  try { const code = text((await getJson(`${origin}/meta.json`))?.currency).toUpperCase(); return /^[A-Z]{3}$/.test(code) ? code : ""; } catch { return ""; }
}

/** Where a part starts: { kind: "page" | "store" | "map" | "site" | "next", at } from an earlier answer's `next`, or null. */
function readCursor(cursor) {
  const m = /^(page|store|map|site):(\d{1,5})$/.exec(String(cursor ?? ""));
  if (m) return { kind: m[1], at: Number(m[2]) };
  const path = /^next:(\/[^\s\\]{1,500})$/.exec(String(cursor ?? ""))?.[1];
  return path && !path.startsWith("//") ? { kind: "next", at: path } : null;
}

/**
 * The products of the shop at `input` (whatever was typed), at most `max`: { ok: true, host, items, stockShown, notes, next }
 * or { ok: false, message } in plain words. With `parts`, one part of the shop is read and `next` says where the next one
 * starts ("" at the end); pass it back as `cursor`. `getJson`, `getText` (site maps) and `getPage` (product pages) are the
 * careful fetch, injectable for tests; a test that gives `getJson` alone reads no site map or page.
 */
export async function readOldProducts(input, { parts = false, cursor = "", max = parts ? PART : MAX_PRODUCTS, now = () => Date.now(), getJson = publicJson, getText = getJson === publicJson ? (url) => getPublicText(url) : none, getPage = getJson === publicJson ? (url) => getPublicPage(url) : none } = {}) {
  const origin = shopOrigin(input);
  if (!origin) return { ok: false, message: NOT_AN_ADDRESS };
  const host = new URL(origin).hostname;
  if (MARKETPLACES.test(host)) return { ok: false, message: MARKETPLACE };
  const from = readCursor(cursor);
  if (cursor && !from) return { ok: false, message: NOTHING_FOUND };
  const began = now();
  const late = () => parts && now() - began > PART_MS;
  const notes = [];
  let stockShown = false;
  let next = "";
  let of = 0;
  const listUrl = (page) => `${origin}/products.json?limit=${PAGE_SIZE}&page=${page}`;
  const storeUrl = (page) => `${origin}/wp-json/wc/store/v1/products?per_page=${PAGE_SIZE}&page=${page}`;
  const shown = () => { stockShown = true; };
  const options = (kind, start = 1) => ({
    max, start, late,
    onMore: (page) => { if (parts) next = `${kind}:${page}`; },
    onCut: (n) => notes.push(`Your old shop stopped answering after ${n} products. Try again in a few minutes, or bring its product file for the rest.`),
  });
  const listPage = from?.kind === "page" ? from.at : 1;
  const storePage = from?.kind === "store" ? from.at : 1;
  /** A shop with a product address of its own (siteStore.js), from its front page; null when it has none. */
  const readSite = async () => {
    let front = "";
    try { front = String((await getPage(`${origin}/`)) ?? ""); } catch { return null; }
    const at = siteStoreAt(front, origin);
    if (!at) return null;
    const start = from?.kind === "site" ? from.at : 1;
    const opts = options("site", start);
    const first = await getJson(siteStorePage(at, start));
    of = Number(first?.meta?.pagination?.total) || 0;
    const read = await pages(first, (n) => getJson(siteStorePage(at, n)), (j) => (Array.isArray(j?.data) && j.data.length ? j.data : null), (p) => p?.id, { ...opts, size: SITE_PAGE });
    if (!read) return null;
    const currency = /"storeInfo":\{[^{}]*?"currency":"([A-Z]{3})"/.exec(front)?.[1] || "";
    return fromSiteStore(read).map((p) => ({ ...p, currency }));
  };
  const readMap = async () => {
    const read = await fromSiteMap(origin, input, { getJson, getText, getPage, notes, shown, from: from?.kind === "map" ? from.at : 0, parts, max, late });
    next = read?.next || "";
    of = read?.of ?? of;
    return read?.products ?? null;
  };
  try {
    let products = null;
    if (from?.kind === "map") products = await readMap();
    else if (from?.kind === "site") products = await readSite();
    else if (from?.kind === "next") {
      const read = await storePageItems(origin, "", getJson, { from: from.at, max, late });
      if (read) { products = fromStorePage(read.items, origin); next = read.next && `next:${read.next}`; shown(); }
    } else {
      const first = from?.kind === "store" ? null : await getJson(listUrl(listPage));
      if (Array.isArray(first?.products)) {
        products = fromProductsList(await pages(first, (n) => getJson(listUrl(n)), (j) => (Array.isArray(j?.products) && j.products.length ? j.products : null), (p) => p?.handle, options("page", listPage)) ?? [], origin);
      } else if (Array.isArray(first) && first.some((p) => p && "permalink" in p)) {
        products = fromPermalinkList(await pages(first, (n) => getJson(listUrl(n)), (j) => (Array.isArray(j) && j.length ? j : null), (p) => p?.permalink, options("page", listPage)) ?? [], origin);
      } else if (from?.kind !== "page") {
        const store = await pages(getJson(storeUrl(storePage)), (n) => getJson(storeUrl(n)), (j) => (Array.isArray(j) && j.length && j.some((p) => p && "slug" in p) ? j : null), (p) => p?.slug, options("store", storePage));
        if (store) products = fromStoreList(store, origin, notes, await storeChoices(store, origin, getJson, () => now() - began > PART_MS + 5000));
        else if (!from && (products = await readSite())) { /* read there */ }
        else if (!from) {
          const page = await storePageItems(origin, shopPath(input), getJson, { max, late });
          if (page) { products = await wholeStore(origin, page, { getJson, getPage, late }); if (parts) next = page.next && `next:${page.next}`; shown(); }
          else products = await readMap();
        }
      }
    }
    // A later part with nothing in it is the end of the list, not a shop without products.
    if (!products?.length) return from ? { ok: true, host, items: [], stockShown, notes, next: "", currency: "", of: 0 } : { ok: false, message: NOTHING_FOUND };
    if (products.every((p) => p.versions.every((v) => v.stock !== ""))) stockShown = true;
    return { ok: true, host, items: products, stockShown, notes, next, of, currency: await currencyOf(origin, products, getJson) };
  } catch {
    return { ok: false, message: UNREACHABLE };
  }
}

/**
 * The old shop's own groups of products, from each product's categories: { name, products: [old address] }. A shop that
 * answers its collections as lists of their own is read by oldCollections.js instead.
 */
export function groupsOf(products) {
  const found = new Map();
  for (const p of products) for (const raw of p.groups ?? []) {
    const said = raw.replace(/\s+/g, " ").trim().slice(0, 100);
    const key = said.toLowerCase();
    // "spring" on the old shop's own list, "Spring" in a shop's menu.
    const name = said === key ? said.charAt(0).toUpperCase() + said.slice(1) : said;
    if (!key || !p.oldPath || /^(uncategori[sz]ed|all|all products|none)$/.test(key)) continue;
    if (!found.has(key)) found.set(key, { name, products: [] });
    const group = found.get(key);
    if (!group.products.includes(p.oldPath)) group.products.push(p.oldPath);
  }
  return [...found.values()];
}

/** The same read as a product file: { ok: true, host, csv, products, forSale, stockShown, notes, groups, next, currency, of (how many in all, 0 when it doesn't say) } or { ok: false, message }. */
export async function readOldShop(input, { readProducts = readOldProducts, ...options } = {}) {
  const read = await readProducts(input, options);
  if (!read.ok) return read;
  const { host, items: products, stockShown, notes } = read;
  try {
    notes.push(stockShown ? "Stock counts came from your old shop's pages. Check them before you open." : "Stock counts aren't shown publicly, so check how many you have of each before you open.");
    // Products not sold out: the tile shows these when the old shop doesn't show how many it has.
    const forSale = products.filter((p) => !p.versions.length || p.versions.some((v) => v.stock !== "0")).length;
    return { ok: true, host, csv: productsCsv(products), products: products.length, forSale, stockShown, notes, groups: groupsOf(products), next: read.next || "", currency: read.currency || "", of: read.of || 0 };
  } catch {
    return { ok: false, message: UNREACHABLE };
  }
}
