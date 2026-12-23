// GENERATED from services/moving/oldDetails.js by services/moving/sync.mjs. Edit the source, never this copy.
// The old shop's own details, for the bring-over page (23 December 2026): its name, what it says about itself, its logo,
// the email and phone it shows shoppers, its social accounts, and for a shop that sells its time the services its pages
// describe to search engines. Read from the front page and at most a few more, through the careful fetch (safeFetch.js).
// Nothing is guessed: what a page doesn't say plainly comes back empty, and only plain values are taken from it.
import { getPublicPage } from "./safeFetch.mjs";
import { onSite } from "./oldLinks.mjs";
import { MARKETPLACE, NOT_AN_ADDRESS, UNREACHABLE, isMarketplace, shopOrigin } from "./oldShop.mjs";
import { dataBlocks, nodes } from "./productPages.mjs";
import { siteStoreLogo } from "./siteStore.mjs";
import { largePhoto, plainText } from "./words.mjs";

export const MAX_SERVICES = 100;
/** Pages read after the front one, at most: a contact page for the email, and the pages that list services. */
const MAX_MORE = 5;

/** Plain text at most `max` long, cut at a word. */
export const cut = (text, max) => { const t = plainText(text).replace(/\s+/g, " ").replace(/ ([.,;:!?])/g, "$1").trim(); return t.length <= max ? t : `${t.slice(0, max).replace(/\s+\S*$/, "")}…`; };

/** One attribute of a tag, or "". */
const attr = (tag, name) => { const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag); return (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").replace(/&amp;/gi, "&").trim(); };

/** What the page tells sharing sites or search engines under `key`. */
export const meta = (html, key) => {
  for (const [tag] of String(html).matchAll(/<meta\b[^>]*>/gi)) {
    if ((attr(tag, "property") || attr(tag, "name")).toLowerCase() === key) return attr(tag, "content");
  }
  return "";
};

/** "hollow-and-pine.example" as a name, when the front page doesn't give one: "Hollow And Pine". */
export function nameFromHost(host) {
  const parts = String(host).replace(/^(www|shop|store)\./, "").split(".");
  return parts[0].split(/[-_]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

const letters = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
/** The same name, give or take "and" and the words a company adds to its account name. */
const sameName = (a, b) => { const bare = (s) => letters(s).replace(/and/g, "").replace(/(llc|inc|ltd|limited|shop|store|official|online|website|site)$/, ""); return !!bare(a) && bare(a) === bare(b); };
/** How well a name is written: with its spaces and capitals, not as one run of letters from an account. */
const written = (s) => (/\s/.test(s) ? 2 : 0) + (/[A-Z\u00c0-\u00de]/.test(s) ? 1 : 0) - (/[-_]/.test(s) && !/\s/.test(s) ? 1 : 0);

/** `run` ("fernandmoss") as the page's own words write it ("Fern & Moss"), most often first, or "". */
function asWritten(run, words) {
  const l = letters(run);
  if (l.length < 5 || l.length > 40) return "";
  const apart = "[\\s'\u2019&.,+-]{0,3}";
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${[...l.replace(/and/g, "~")].map((c) => (c === "~" ? "(?:and|&|\\+)" : c)).join(apart)}(?![\\p{L}\\p{N}@]|\\.[a-z])`, "giu");
  const seen = new Map();
  for (const [m] of words.matchAll(re)) { const w = m.replace(/\s+/g, " ").trim(); seen.set(w, (seen.get(w) ?? 0) + 1); }
  return [...seen].filter(([w]) => written(w) > written(run)).sort((a, b) => written(b[0]) - written(a[0]) || b[1] - a[1])[0]?.[0] ?? "";
}

/**
 * The shop's own name from its front page: what it tells sharing sites, else search engines, else its tab's title. Many
 * builders fill that in with the account's name ("fernandmoss"), so the same name written properly anywhere on the page wins.
 */
export function nameFromPage(html, host) {
  const blocks = dataBlocks(html).flatMap((b) => (Array.isArray(b) ? b : [b, ...(Array.isArray(b?.["@graph"]) ? b["@graph"] : [])]));
  const told = [cut(meta(html, "og:site_name"), 90)];
  for (const type of ["Organization", "Store", "LocalBusiness", "WebSite"]) {
    const found = blocks.find((b) => [b?.["@type"]].flat().includes(type) && typeof b.name === "string" && b.name.trim());
    if (found) told.push(cut(found.name, 90));
  }
  const fromHost = nameFromHost(host);
  const title = plainText(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(String(html))?.[1] ?? "").replace(/\s+/g, " ");
  const partsOf = (s) => s.split(/\s+[|\u2013\u2014\u2022\u00b7:~-]\s+|\s*[|\u2013\u2014\u2022]\s*/).map((p) => p.trim()).filter(Boolean);
  // "Hollow & Pine | Handmade furniture": the part that looks like the address is the name, else the first part.
  const bestPart = (s) => { const parts = partsOf(s); return parts.length < 2 ? s : parts.find((p) => sameName(p, fromHost)) ?? parts[0]; };
  let name = told.filter(Boolean).map(bestPart)[0] || "";
  const titled = partsOf(title).find((p) => sameName(p, name || fromHost) || sameName(p, fromHost));
  // An unnamed site is called its builder's own word for one: the address says more.
  if (/^(my site|mysite.*|home|homepage|my store|untitled|website|site title|your site title)$/i.test(name)) name = "";
  if (!name) return cut(titled || asWritten(fromHost, plainText(html)) || fromHost, 60);
  if (written(name) < 3) {
    const better = [titled, ...told.slice(1).map(bestPart).filter((t) => sameName(t, name)), written(name) < 2 ? asWritten(name, `${title} ${meta(html, "description")} ${plainText(html)}`) : ""].filter(Boolean).sort((a, b) => written(b) - written(a))[0];
    if (better && written(better) > written(name)) name = better;
  }
  if (/^[a-z0-9]+([-_][a-z0-9]+)+$/.test(name)) name = nameFromHost(name);
  return cut(name, 60);
}

const all = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
const isType = (node, type) => all(node?.["@type"]).some((t) => String(t).replace(/^https?:\/\/schema\.org\//i, "") === type);
const picture = (raw, pageUrl) => { try { const u = new URL(String(raw).replace(/^\/\//, "https://"), pageUrl); return u.protocol === "https:" && u.href.length <= 2000 ? largePhoto(u.href) : ""; } catch { return ""; } };

/** The shop's logo: the one it gives search engines, else a picture its header calls a logo. A tab icon is never used. */
export function logoFrom(html, pageUrl) {
  for (const n of dataBlocks(html).flatMap((b) => nodes(b))) {
    const logo = all(n.logo)[0];
    const at = typeof logo === "string" ? logo : logo?.url || logo?.contentUrl;
    if (at) { const url = picture(at, pageUrl); if (url) return url; }
  }
  const header = /<header\b[\s\S]*?<\/header>/i.exec(String(html))?.[0] ?? "";
  for (const [tag] of header.matchAll(/<img\b[^>]*>/gi)) {
    if (!/logo/i.test(`${attr(tag, "class")} ${attr(tag, "alt")} ${attr(tag, "id")} ${attr(tag, "src")}`)) continue;
    const url = picture(attr(tag, "src") || attr(tag, "data-src") || attr(tag, "srcset").split(",")[0].trim().split(/\s+/)[0], pageUrl);
    if (url && !/^data:/i.test(url)) return url;
  }
  return "";
}

const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i;
/** Addresses a theme or a builder came with, never the shop's own. */
const NOT_THEIRS = /@(example|domain|yourdomain|email|website|mysite|yoursite|sentry[a-z0-9.-]*)\.|@.*\.(png|jpe?g|gif|webp|svg)$|^(your(name|email)?|name|user|email)@/i;
const links = (html) => [...String(html).matchAll(/<a\b[^>]*>/gi)].map(([tag]) => attr(tag, "href")).filter(Boolean);

/** The address the shop shows for writing to it (a mail link, else what it tells search engines), or "". */
export function emailFrom(html) {
  const mail = links(html).filter((h) => /^mailto:/i.test(h)).map((h) => { try { return decodeURIComponent(h.slice(7).split("?")[0]).trim(); } catch { return ""; } });
  const told = dataBlocks(html).flatMap((b) => nodes(b)).map((n) => String(n.email ?? "").replace(/^mailto:/i, "").trim());
  return [...mail, ...told].map((e) => e.toLowerCase()).find((e) => EMAIL.test(e) && e.length <= 254 && !/^(no-?reply|sentry|example)/.test(e) && !NOT_THEIRS.test(e)) ?? "";
}

function phoneFrom(html) {
  const tel = links(html).find((h) => /^tel:/i.test(h));
  const told = dataBlocks(html).flatMap((b) => nodes(b)).map((n) => (typeof n.telephone === "string" ? n.telephone : "")).find(Boolean);
  let raw = tel ? tel.slice(4) : told ?? "";
  try { raw = decodeURIComponent(raw); } catch { /* as written */ }
  raw = raw.replace(/[^\d+() .-]/g, "").trim();
  return raw.replace(/\D/g, "").length >= 7 ? raw.slice(0, 40) : "";
}

/** The networks a shop here can show, by the host their profile pages live on. */
const NETWORKS = [
  ["instagram", /(^|\.)instagram\.com$/], ["facebook", /(^|\.)facebook\.com$/], ["tiktok", /(^|\.)tiktok\.com$/], ["youtube", /(^|\.)youtube\.com$/],
  ["pinterest", /(^|\.)pinterest\.[a-z.]+$/], ["x", /(^|\.)(x|twitter)\.com$/], ["threads", /(^|\.)threads\.(net|com)$/], ["bluesky", /(^|\.)bsky\.app$/],
  ["linkedin", /(^|\.)linkedin\.com$/], ["goodreads", /(^|\.)goodreads\.com$/],
];
/** A share button, a post or the network's own front page: never the shop's account. */
const NOT_AN_ACCOUNT = /^\/?$|\/(sharer|share|intent|dialog|pin\/create|hashtag|explore|watch|reel|p|status|login|home|tr)(\/|\.php|\?|$)/i;

/** Accounts a website theme or builder shows until the owner puts their own in. */
const THEME_ACCOUNT = /^\/(edge-?themes|qode|elated|mikado|select-?themes|thememove|wix(studio)?|squarespace|shopify|bigcartel|weebly|wordpress|woocommerce|elementor|godaddy|your-?(page|name|handle|username|profile|account)|user-?name|example|#)([-/.]|$)/i;

/** The shop's own accounts: { instagram: "https://…" }, each network once. */
export function socialFrom(html) {
  const told = dataBlocks(html).flatMap((b) => nodes(b)).flatMap((n) => all(n.sameAs)).filter((v) => typeof v === "string");
  const out = {};
  for (const raw of [...told, ...links(html)]) {
    let u;
    try { u = new URL(raw.replace(/^\/\//, "https://")); } catch { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    const network = NETWORKS.find(([, host]) => host.test(u.hostname.toLowerCase()))?.[0];
    if (!network || out[network] || NOT_AN_ACCOUNT.test(u.pathname) || THEME_ACCOUNT.test(u.pathname)) continue;
    out[network] = `https://${u.hostname.toLowerCase()}${u.pathname.replace(/\/+$/, "")}`;
  }
  return out;
}

/** Lists of posts the page points readers to, as addresses on the same site. */
export function feedsFrom(html, pageUrl) {
  const host = new URL(pageUrl).hostname;
  const out = [];
  for (const [tag] of String(html).matchAll(/<link\b[^>]*>/gi)) {
    if (!/alternate/i.test(attr(tag, "rel")) || !/(rss|atom)\+xml/i.test(attr(tag, "type"))) continue;
    let url = null;
    try { url = onSite(new URL(attr(tag, "href"), pageUrl).href, host); } catch { /* not an address */ }
    if (url && !/comments/i.test(url)) out.push(url);
  }
  return [...new Set(out)].slice(0, 5);
}

/** "PT1H30M" as minutes, or 0. */
export function isoMinutes(v) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i.exec(String(v ?? "").trim());
  return m ? Number(m[1] || 0) * 1440 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
}

/** The services a page describes to search engines: { name, minutes (0 when it doesn't say), price ("" when it doesn't), description, group }. */
export function servicesFrom(html) {
  const out = [];
  const seen = new Set();
  const add = (service, offer, group) => {
    const name = cut(service?.name ?? offer?.name ?? "", 80);
    const key = name.toLowerCase();
    if (!name || seen.has(key) || out.length >= MAX_SERVICES) return;
    seen.add(key);
    const o = offer ?? all(service?.offers)[0];
    const spec = all(o?.priceSpecification)[0];
    const price = String(o?.price ?? o?.lowPrice ?? spec?.price ?? "").replace(/[^0-9.]/g, "");
    const minutes = isoMinutes(service?.duration ?? service?.timeRequired ?? o?.duration ?? (o?.eligibleDuration?.unitCode === "MIN" ? `PT${Number(o.eligibleDuration.value) || 0}M` : ""));
    out.push({ name, minutes, price: price && Number.isFinite(Number(price)) ? price : "", description: cut(service?.description ?? o?.description ?? "", 600), group: cut(group || service?.serviceType || service?.category || "", 60) });
  };
  const catalog = (list, group) => {
    for (const item of all(list)) {
      if (!item || typeof item !== "object") continue;
      if (isType(item, "OfferCatalog")) catalog(item.itemListElement, item.name || group);
      else if (item.itemOffered) { for (const s of all(item.itemOffered)) if (!isType(s, "Product")) add(s, item, group); }
      else if (item.item) catalog([item.item], group);
      else if (isType(item, "Service")) add(item, null, group);
    }
  };
  for (const n of dataBlocks(html).flatMap((b) => nodes(b))) {
    if (n.hasOfferCatalog) catalog([].concat(n.hasOfferCatalog), "");
    if (n.makesOffer) catalog(n.makesOffer, "");
    if (isType(n, "Service")) add(n, null, "");
  }
  return out;
}

const SERVICE_PAGE = /(services?|treatments?|prices?|pricing|menu|classes|appointments?|book(ing|ings|-now|-online)?)(\/|\.html?)?$/i;
const CONTACT_PAGE = /(contact|contact-us|contact_us|get-in-touch)(\.html?)?\/?$/i;

/**
 * The details of the shop at `input`: { ok: true, host, name, about, logo, email, phone, social, feeds, services } or
 * { ok: false, message }. `getPage(url)` is the careful fetch, injectable for tests.
 */
export async function readOldDetails(input, { getPage = (url) => getPublicPage(url) } = {}) {
  const origin = shopOrigin(input);
  if (!origin) return { ok: false, message: NOT_AN_ADDRESS };
  const host = new URL(origin).hostname;
  if (isMarketplace(host)) return { ok: false, message: MARKETPLACE };
  let front = null;
  try { front = await getPage(`${origin}/`); } catch { return { ok: false, message: UNREACHABLE }; }
  const html = String(front ?? "");
  const mine = [...new Set(links(html).map((h) => { try { const at = onSite(new URL(h, `${origin}/`).href.split("#")[0], host); return at || ""; } catch { return ""; } }).filter(Boolean))];
  const pathOf = (url) => new URL(url).pathname;
  const contact = emailFrom(html) ? [] : mine.filter((u) => CONTACT_PAGE.test(pathOf(u))).slice(0, 1);
  const wanted = [...new Set([...contact, ...mine.filter((u) => SERVICE_PAGE.test(pathOf(u)))])].slice(0, MAX_MORE);
  const more = (await Promise.all(wanted.map(async (u) => { try { return String((await getPage(u)) ?? ""); } catch { return ""; } }))).filter(Boolean);
  const first = (read) => [html, ...more].map(read).find(Boolean) ?? "";
  const services = [];
  for (const s of [html, ...more].flatMap(servicesFrom)) if (services.length < MAX_SERVICES && !services.some((had) => had.name.toLowerCase() === s.name.toLowerCase())) services.push(s);
  return {
    ok: true, host, name: nameFromPage(html, host), about: cut(meta(html, "description") || meta(html, "og:description"), 300),
    logo: logoFrom(html, `${origin}/`) || siteStoreLogo(html, origin), email: first(emailFrom), phone: first(phoneFrom), social: socialFrom(html), feeds: feedsFrom(html, `${origin}/`), services,
  };
}
