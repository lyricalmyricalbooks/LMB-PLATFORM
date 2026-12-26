// Does a storefront page that hasn't been drawn yet really exist? (the front door, frontDoor.js, shared system step 5)
//
// The front door draws nothing itself: a shop's pages as first drawn are made by its publish run, which runs after a
// release, not after every catalogue change. A product added since then has no drawn page and still answers with the
// app's blank page, so the shopper sees it. A product that was never there, or was taken down, must answer "not found"
// (404) instead of a 200 that search engines file as a soft 404. And an old address the owner sent on in URL redirects
// (Settings › URL redirects, features/site/redirects.ts) answers with a real 301 rather than leaving the move to the page.
//
// It reads the shop's own folder at the database root (shops/<id>/…), only the few fields it needs, once per shop every
// five minutes, and only when a page is asked for that has no drawn copy. Any failure answers "unknown", and the front
// door keeps the blank page with a 200: never a false 404 for a real page.

const { featureOn, soldHere, withFeaturesOff } = require("./shared/featureSwitches");
const { aiCrawlersAllowed } = require("./shared/aiCrawlers");

const { shopCalendarDay, shopTimeZoneOf } = require("./shared/shopTimeZone");
const { findServicePage, liveServicePages, servicePath } = require("./shared/servicePages");

const { cardDays, cleanLinkPage, linkPageLive } = require("./shared/linkPage");
const { LINK_PAGE } = require("./shared/sectionPages");

const TTL_MS = 5 * 60 * 1000;
const MAX_SHOPS = 2000;
const POLICY_KEYS = ["shipping", "returns", "privacy", "terms", "accessibility"];
const MAX_HOPS = 5;
const REDIRECT_PAGES = new Set(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);

// The storefront's own slug for a book saved without one (features/site/productRouteData.mjs titleSlug).
const titleSlug = (title = "") => String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/**
 * Every address the storefront opens a live product at (features/site/productRoutes.ts findProduct): its id, its saved
 * slug, the slug made from its title. A few more than the storefront takes (a slug two books share), never fewer, so a
 * real product is never answered "not found".
 */
function productSlugs(books) {
  const slugs = new Set();
  for (const book of books) {
    if (book.status && book.status !== "published") continue;
    for (const slug of [book.id, book.slug, titleSlug(book.title)]) if (typeof slug === "string" && slug) slugs.add(slug);
  }
  return slugs;
}

/** Which product or page document an address opens, for the one read `words` makes. The first document of an address wins. */
function idsBySlug(docs, slugsOf) {
  const ids = new Map();
  for (const doc of docs) for (const slug of slugsOf(doc)) if (typeof slug === "string" && slug && !ids.has(slug)) ids.set(slug, doc.id);
  return ids;
}

const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
/** Saved words as one plain line: no tags, no link or heading marks, single spaces. */
const plainLine = (value) => String(value ?? "")
  .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[#*]+/g, "")
  .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTITIES[e]).replace(/\s+/g, " ").trim();
/** At most `max` characters, ended at a whole word. */
const shortened = (text, max = 160) => (text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`);

/**
 * What a product or page not drawn yet says about itself in search and link previews: the owner's search words, else its
 * own name and the start of its text. Null for one still waiting for its day.
 */
function pageWords(kind, doc, shopName, nowMs = Date.now()) {
  const page = kind === "page";
  const day = page ? doc.publishedOn : doc.scheduleDate;
  if (day && (/^\d{4}-\d{2}-\d{2}$/.test(String(day)) ? String(day) > shopCalendarDay(nowMs) : Date.parse(day) > nowMs)) return null;
  // A product keeps its own search words in metaTitle and metaDescription (BookSeoPane), a page in seoTitle.
  const own = plainLine(doc.seoTitle || (page ? "" : doc.metaTitle));
  const name = own || plainLine(doc.title || doc.name);
  if (!name) return null;
  const photos = Array.isArray(doc.photos) ? doc.photos : [];
  const image = [doc.seoImage, photos.find((p) => p?.url && !p.videoUrl)?.url, doc.photo].find((url) => /^https:\/\//.test(String(url || "")));
  const description = plainLine(page ? doc.metaDescription : doc.seoDescription || doc.metaDescription) || shortened(plainLine(page ? doc.body : doc.description));
  return {
    title: own && !page ? own : [name, shopName].filter(Boolean).join(" — "),
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
    ...(doc.seoNoindex === true ? { noindex: true } : {}),
  };
}

const firstPhoto = (doc) => (Array.isArray(doc?.photos) ? doc.photos : []).find((p) => /^https:\/\//.test(String(p?.url || "")))?.url || "";
/**
 * What the link page says about itself when somebody sends its address in a message: the shop's name, the owner's line and
 * a picture (the page's own, else the big card's, else its product's: `photoOf(slug)`).
 */
async function linkPageWords(website, shopName, today, photoOf) {
  const page = cleanLinkPage(website?.linkPage);
  const top = page.cards.find((card) => card.kind === "top" && !card.off && cardDays(card, today) === "now");
  const slug = /^\/(?:products|books)\/([^/?#]+)/.exec(top?.to || "")?.[1];
  const image = [page.photo, top?.photo, slug && !page.photo && !top.photo ? await photoOf(decodeURIComponent(slug)) : ""].find((url) => /^https:\/\//.test(String(url || "")));
  return { ...(shopName ? { title: shopName } : {}), ...(page.intro ? { description: page.intro } : {}), ...(image ? { image } : {}), noindex: true };
}

// The redirect list's own rules (features/site/redirects.ts normalizePath / normalizeTarget; parity-tested).
function normalizePath(input) {
  let s = String(input || "").trim();
  if (!s || /^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith("//")) return "";
  s = s.replace(/[?#].*$/, "");
  if (!s.startsWith("/")) s = "/" + s;
  s = s.replace(/\/{2,}/g, "/").replace(/\/+$/, "");
  if (!s) return "/";
  try { s = decodeURI(s); } catch { /* keep as typed */ }
  return s.toLowerCase();
}

function normalizeTarget(input) {
  const s = String(input || "").trim().slice(0, 500);
  if (!s || /\s/.test(s)) return "";
  if (/^https:\/\/[^/\s]+/i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith("//")) return "";
  return s.startsWith("/") ? s : "/" + s;
}

// Would `from` → `to` lead back to `from`, itself or through the earlier rules? (redirects.ts redirectProblemIn)
function loops(map, from, to) {
  let at = /^https:\/\//i.test(to) ? "" : normalizePath(to);
  for (let i = 0; at && i < MAX_HOPS + 1; i++) {
    if (at === from) return true;
    const next = map.get(at);
    at = next !== undefined && !/^https:\/\//i.test(next) ? normalizePath(next) : "";
  }
  return false;
}

/** Old address → new one, first one wins, as the storefront reads the list (redirects.ts redirectsFromStore). */
function redirectMap({ pages = [], legacy = null }) {
  const kept = pages.filter(p => REDIRECT_PAGES.has(p.id)).sort((a, b) => Number(a.id) - Number(b.id));
  const items = kept.length || legacy?.paged === true
    ? kept.flatMap(p => (Array.isArray(p.items) ? p.items : []))
    : (Array.isArray(legacy?.items) ? legacy.items : []);
  const map = new Map();
  for (const item of items) {
    const from = normalizePath(item?.from);
    const to = normalizeTarget(item?.to);
    if (!from || from === "/" || !to || map.has(from) || loops(map, from, to)) continue;
    map.set(from, to);
  }
  return map;
}

/** What one shop has, read at the database root inside its own folder. */
async function readCatalog(db, shopId) {
  const shop = db().collection("shops").doc(shopId);
  const [books, pages, settings, redirectPages, legacy] = await Promise.all([
    shop.collection("books").select("slug", "title", "status", "productType").get(),
    shop.collection("pages").select("slug", "status", "kind").get(),
    shop.collection("settings").doc("website").get(),
    shop.collection("redirects").get(),
    shop.collection("settings").doc("redirects").get(),
  ]);
  // A feature the control room has off, or a way it closed, has no pages (shared/featureSwitches.ts).
  const website = settings.exists ? withFeaturesOff(settings.data() || {}) : null;
  const pageDocs = featureOn(website, "blog") ? pages.docs : pages.docs.filter(doc => doc.data()?.kind !== "post");
  const pageSlugs = new Set();
  for (const doc of pageDocs) {
    const page = doc.data() || {};
    if (page.status === "published" && typeof page.slug === "string" && page.slug) pageSlugs.add(page.slug);
  }
  const sold = books.docs.map(doc => ({ ...doc.data(), id: doc.id })).filter(book => soldHere(website, book));
  const policies = website?.policies || {};
  for (const key of POLICY_KEYS) if (typeof policies[key] === "string" && policies[key].trim()) pageSlugs.add(`policy-${key}`);
  return {
    // Marketing › Search › Let AI tools read my shop (shared/aiCrawlers.js): only an explicit false turns it off.
    aiCrawlers: aiCrawlersAllowed(website),
    products: productSlugs(sold),
    productIds: idsBySlug(sold.filter(book => !book.status || book.status === "published"), book => [book.slug, titleSlug(book.title), book.id]),
    pageIds: idsBySlug(pageDocs.map(doc => ({ ...doc.data(), id: doc.id })).filter(page => page.status === "published"), page => [page.slug]),
    pages: pageSlugs,
    // The link page (/links), when the shop has one on: only what its preview says is kept.
    links: linkPageLive(website) ? { linkPage: website.linkPage || null, name: website.design?.copy?.siteName || "" } : null,
    // The services with a page of their own; null until the server has listed them (functions/bookings.js tellWebsite).
    services: !website || (website.bookingsLive === true && !Array.isArray(website.servicePages)) ? null : liveServicePages(website),
    redirects: redirectMap({
      pages: redirectPages.docs.map(doc => ({ id: doc.id, items: doc.data()?.items })),
      legacy: legacy.exists ? legacy.data() : null,
    }),
  };
}

/**
 * `check(shop, pathname)` for a storefront page with no drawn copy: { state: "live" | "missing" | "unknown", to? }.
 * `to` is set only for a missing page the owner redirected (an on-site path or an https address, as saved).
 * Collections come from the published design and are left "unknown" (the page itself says noindex when empty).
 */
function routeChecker({ db, now = () => Date.now(), read = readCatalog, log = console }) {
  const cache = new Map();
  async function catalog(shopId) {
    const hit = cache.get(shopId);
    if (hit && now() - hit.at < TTL_MS) return hit.data;
    const data = await read(db, shopId);
    if (cache.size >= MAX_SHOPS) cache.clear();
    cache.set(shopId, { at: now(), data });
    return data;
  }
  async function check(shop, pathname) {
    const parts = String(pathname || "").replace(/\/+$/, "").split("/");
    const links = parts.length === 2 && parts[1] === LINK_PAGE;
    if (parts.length !== 3 && !links) return { state: "unknown" };
    const [, kind, raw] = parts;
    let slug;
    try { slug = decodeURIComponent(raw || ""); } catch { return { state: "unknown" }; }
    let data;
    try {
      data = await catalog(shop.id);
    } catch (err) {
      log.error?.(`shop ${shop.id}: couldn't check ${pathname}: ${err?.message || err}`);
      return { state: "unknown" };
    }
    // One that is off sends its visitor to the front page (LinkPage.tsx), so it is never "not found".
    if (links) return { state: data.links ? "live" : "unknown" };
    let live = null;
    if (kind === "books" || kind === "products") live = data.products.has(slug);
    else if (kind === "page") live = data.pages.has(slug);
    else if (kind === "book" && data.services) {
      const found = findServicePage(data.services, slug);
      if (found?.moved) return { state: "missing", to: servicePath(found.page.slug) };
      live = !!found;
    }
    if (live === null) return { state: "unknown" };
    if (live) return { state: "live" };
    // A real page is never sent on (the storefront's own rule), so only a page known to be missing is.
    const to = data.redirects.get(normalizePath(pathname));
    return to ? { state: "missing", to } : { state: "missing" };
  }
  /** The title, description and picture of a live product or page with no drawn copy: one read of that document. */
  check.words = async function words(shop, pathname) {
    try {
      const [, kind, raw] = String(pathname || "").replace(/\/+$/, "").split("/");
      const data = await catalog(shop.id);
      const shopName = String(shop.record?.profile?.name || "").trim();
      if (kind === LINK_PAGE) return data.links ? await linkPageWords(data.links, plainLine(data.links.name) || shopName, shopCalendarDay(now(), shopTimeZoneOf(shop.record?.profile?.timeZone)), async (one) => {
        const id = data.productIds?.get(one);
        return id ? firstPhoto((await db().collection("shops").doc(shop.id).collection("books").doc(id).get()).data()) : "";
      }) : null;
      const slug = decodeURIComponent(raw);
      const [from, id] = kind === "page" ? ["pages", data.pageIds?.get(slug)] : kind === "book" ? ["bookingServices", findServicePage(data.services || [], slug)?.page.id] : ["books", data.productIds?.get(slug)];
      if (!id) return null;
      const doc = await db().collection("shops").doc(shop.id).collection(from).doc(id).get();
      return doc.exists ? pageWords(kind, doc.data() || {}, shopName, now()) : null;
    } catch (err) {
      log.error?.(`shop ${shop.id}: couldn't read the words for ${pathname}: ${err?.message || err}`);
      return null;
    }
  };
  /** Whether the shop lets AI tools read it, from the same five-minute read. A failed read keeps it on (the file the
   *  shop published already carries its own choice), so robots.txt is never left unanswered. */
  check.aiCrawlersAllowed = async function aiCrawlersOn(shop) {
    try {
      return (await catalog(shop.id)).aiCrawlers !== false;
    } catch (err) {
      log.error?.(`shop ${shop.id}: couldn't read the AI crawler switch: ${err?.message || err}`);
      return true;
    }
  };
  return check;
}

module.exports = { routeChecker, pageWords, readCatalog, productSlugs, redirectMap, normalizePath, normalizeTarget, titleSlug, TTL_MS };
