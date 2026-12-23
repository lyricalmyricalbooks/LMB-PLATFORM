// GENERATED from services/moving/oldPosts.js by services/moving/sync.mjs. Edit the source, never this copy.
// Import journal posts from an existing site's public post feed (/wp-json/wp/v2/posts) or XML export (WXR).
// Press-facing copy never names another shop system.
import { getPublicJson, getPublicPage, getPublicText } from "./safeFetch.mjs";
import { onSite } from "./oldLinks.mjs";
import { pageFromHtml } from "./oldPages.mjs";
import { plainText } from "./productPages.mjs";
import { NOT_AN_ADDRESS, shopOrigin } from "./oldShop.mjs";

const cleanSlug = (raw, fallback = "post") =>
  String(raw ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 -]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120) || fallback;

const stripTags = (html) =>
  String(html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const pathOf = (url, origin) => {
  try {
    const u = new URL(String(url || ""), origin);
    return u.pathname && u.pathname !== "/" ? u.pathname : "";
  } catch {
    return "";
  }
};

/** Normalizes a public REST post object into a Colophon journal post + redirect entry. */
export function normalizePublicPost(raw, origin) {
  if (!raw || typeof raw !== "object") return null;
  const title = stripTags(raw.title?.rendered ?? raw.title ?? "").slice(0, 200);
  if (!title) return null;
  const slug = cleanSlug(raw.slug || title);
  const body = String(raw.content?.rendered ?? raw.content ?? raw.body ?? "").slice(0, 200000);
  const excerpt = stripTags(raw.excerpt?.rendered ?? raw.excerpt ?? "").slice(0, 500);
  const publishedAt = raw.date_gmt ? new Date(`${raw.date_gmt}Z`).toISOString() : (raw.date ? new Date(raw.date).toISOString() : new Date().toISOString());
  const oldPath = pathOf(raw.link || raw.url, origin);
  const embeddedImg = raw._embedded?.["wp:featuredmedia"]?.[0]?.source_url || raw.featured_image_url || "";
  const coverImage = typeof embeddedImg === "string" && /^https:\/\//i.test(embeddedImg) ? embeddedImg : undefined;

  return {
    post: {
      slug,
      title,
      excerpt,
      body,
      ...(coverImage ? { coverImage } : {}),
      tags: Array.isArray(raw.tags_names) ? raw.tags_names.slice(0, 12) : [],
      status: raw.status === "publish" || raw.status === "published" ? "published" : "draft",
      publishedAt: Number.isFinite(Date.parse(publishedAt)) ? publishedAt : new Date().toISOString(),
    },
    ...(oldPath && oldPath !== `/journal/${slug}` ? { redirect: { from: oldPath, to: `/journal/${slug}` } } : {}),
  };
}

/** Parses a standard WXR XML export string into Colophon journal posts + redirects. */
export function parseWxrPosts(xmlText, origin = "https://shop.example") {
  const xml = String(xmlText ?? "");
  const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  const posts = [];
  const redirects = [];

  const tagText = (block, tag) => {
    const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
    const m = block.match(re);
    if (!m) return "";
    return m[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1").trim();
  };

  for (const item of items) {
    const postType = tagText(item, "wp:post_type");
    if (postType && postType !== "post") continue;
    const title = stripTags(tagText(item, "title")).slice(0, 200);
    if (!title) continue;
    const slug = cleanSlug(tagText(item, "wp:post_name") || title);
    const body = tagText(item, "content:encoded").slice(0, 200000);
    const excerpt = stripTags(tagText(item, "excerpt:encoded")).slice(0, 500);
    const statusRaw = tagText(item, "wp:status");
    const status = statusRaw === "publish" ? "published" : "draft";
    const dateRaw = tagText(item, "wp:post_date_gmt") || tagText(item, "pubDate");
    const ms = dateRaw ? Date.parse(dateRaw.includes("T") || dateRaw.includes("GMT") ? dateRaw : `${dateRaw}Z`) : NaN;
    const publishedAt = Number.isFinite(ms) ? new Date(ms).toISOString() : new Date().toISOString();
    const link = tagText(item, "link");
    const oldPath = pathOf(link, origin);

    const catMatches = [...item.matchAll(/<category[^>]*domain="(?:category|post_tag)"[^>]*>([\s\S]*?)<\/category>/gi)];
    const tags = [...new Set(catMatches.map((m) => stripTags(m[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1"))).filter(Boolean))].slice(0, 12);

    posts.push({ slug, title, excerpt, body, tags, status, publishedAt });
    if (oldPath && oldPath !== `/journal/${slug}`) {
      redirects.push({ from: oldPath, to: `/journal/${slug}` });
    }
  }
  return { posts, redirects };
}

/** Fetches public posts from an existing site's post endpoint (up to 100). */
export async function fetchOldPosts(inputAddress, { fetch = globalThis.fetch } = {}) {
  const origin = shopOrigin(inputAddress);
  if (!origin) return { ok: false, reason: "Type your old shop's web address, like yourshop.com." };
  const url = `${origin}/wp-json/wp/v2/posts?per_page=100&_embed=1`;
  const data = await getPublicJson(url, { fetch }).catch(() => null);
  if (!Array.isArray(data)) return { ok: false, posts: [], redirects: [] };
  const posts = [];
  const redirects = [];
  for (const raw of data) {
    const normalized = normalizePublicPost(raw, origin);
    if (!normalized) continue;
    posts.push(normalized.post);
    if (normalized.redirect) redirects.push(normalized.redirect);
  }
  return { ok: true, posts, redirects };
}

// ── The bring-over page (23 December 2026) ────────────────────────
// One read that tries the ways a shop's posts are public: its own post list, a blog page that answers as data, then its
// post feeds. Each post is { title, slug, html, excerpt, cover, tags, date, oldPath }; the admin rebuilds the html safely
// (moveImports.safePostHtml) before anything is saved.

export const MAX_POSTS = 200;
/** Posts whose feed only gave their first lines are read from their own page, at most this many. */
const MAX_READ_PAGES = 24;
const BUDGET_MS = 35_000;

const lastWord = (path) => String(path || "").split("/").filter(Boolean).pop() || "";
const dateOf = (v) => { const ms = typeof v === "number" ? v : Date.parse(String(v ?? "")); return Number.isFinite(ms) ? new Date(ms).toISOString() : ""; };
const cover = (v, origin) => { try { const u = new URL(String(v || ""), origin); return v && u.protocol === "https:" ? u.href : ""; } catch { return ""; } };

const fromPublic = (raw, origin) => {
  const n = normalizePublicPost(raw, origin);
  if (!n) return null;
  const terms = (raw._embedded?.["wp:term"] ?? []).flat().map((t) => plainText(t?.name ?? "")).filter((t) => t && !/^uncategori[sz]ed$/i.test(t));
  return { title: plainText(raw.title?.rendered ?? raw.title), slug: n.post.slug, html: n.post.body, excerpt: plainText(raw.excerpt?.rendered ?? "").slice(0, 500), cover: n.post.coverImage ?? "", tags: [...new Set(terms)].slice(0, 12), date: n.post.publishedAt, oldPath: n.redirect?.from ?? "" };
};

/** Posts from a blog page that answers as data ({ collection: { typeName: "blog…" }, items }). */
const fromBlogPage = (page, origin) => page.items.filter((p) => p?.title && (p.body || p.excerpt)).map((p) => ({
  title: plainText(p.title), slug: cleanSlug(lastWord(p.urlId) || p.title), html: String(p.body || p.excerpt).slice(0, 200_000), excerpt: plainText(p.excerpt ?? "").slice(0, 500),
  cover: cover(p.assetUrl, origin), tags: [...new Set([...(p.tags ?? []), ...(p.categories ?? [])].map(String))].slice(0, 12), date: dateOf(p.publishOn ?? p.addedOn), oldPath: pathOf(p.fullUrl, origin),
}));

/** Posts from an RSS or Atom feed. `whole`: the feed gave the post's words, not only its first lines. */
export function postsFromFeed(xmlText, origin) {
  const xml = String(xmlText ?? "");
  const items = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  const inner = (block, tag) => {
    const m = new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i").exec(block);
    if (!m) return "";
    const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(m[2]);
    // Words in a feed are either wrapped whole or written with every sign escaped; "xhtml" is written as it is.
    return cdata ? cdata[1].trim() : /xhtml/i.test(m[1] ?? "") ? m[2].trim() : decodeOnce(m[2]).trim();
  };
  return items.map((item) => {
    const title = plainText(inner(item, "title"));
    const link = inner(item, "link") || (/<link\b[^>]*\bhref\s*=\s*["']([^"']+)["']/i.exec(item)?.[1] ?? "");
    const oldPath = pathOf(link, origin);
    if (!title || !oldPath) return null;
    const full = inner(item, "content:encoded") || inner(item, "content");
    const short = inner(item, "description") || inner(item, "summary");
    const enclosure = /<(?:enclosure|media:content|media:thumbnail)\b[^>]*\burl\s*=\s*["']([^"']+)["']/i.exec(item)?.[1];
    const tags = [...item.matchAll(/<category\b([^>]*?)(?:\/>|>([\s\S]*?)<\/category>)/gi)].map((m) => plainText((m[2] ?? "").replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1")) || (/\bterm\s*=\s*["']([^"']+)["']/i.exec(m[1])?.[1] ?? "")).filter(Boolean);
    return {
      title: title.slice(0, 200), slug: cleanSlug(lastWord(oldPath).replace(/\.html?$/i, "") || title), html: (full || short).slice(0, 200_000), excerpt: plainText(short).slice(0, 500),
      cover: cover(decodeOnce(enclosure ?? ""), origin), tags: [...new Set(tags)].slice(0, 12), date: dateOf(inner(item, "pubDate") || inner(item, "published") || inner(item, "updated")), oldPath, whole: Boolean(full) || short.length > 1200,
    };
  }).filter(Boolean);
}

const decodeOnce = (s) => String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
const okPath = (p) => typeof p === "string" && /^\/[^\s?#\\]{1,120}$/.test(p) && !p.startsWith("//");

/**
 * The posts of the shop at `input`: { ok: true, host, posts } (an empty list when it has none we can read) or
 * { ok: false, message }. `blogs`: addresses of its blog lists, from its site map ("/blogs/news", "/journal"); `feeds`:
 * the feeds its front page points to (oldDetails.js).
 */
export async function readOldPosts(input, { blogs = [], feeds = [], getJson = (url) => getPublicJson(url), getText = (url) => getPublicText(url), getPage = (url) => getPublicPage(url), now = () => Date.now() } = {}) {
  const origin = shopOrigin(input);
  if (!origin) return { ok: false, message: NOT_AN_ADDRESS };
  const host = new URL(origin).hostname;
  const began = now();
  const late = () => now() - began > BUDGET_MS;
  const quiet = async (read) => { try { return await read(); } catch { return null; } };
  const posts = [];
  const seen = new Set();
  const add = (list) => list.filter((p) => { const key = p?.oldPath || p?.slug; if (!p || !p.title || seen.has(key) || posts.length >= MAX_POSTS) return false; seen.add(key); posts.push(p); return true; }).length;
  const done = () => ({ ok: true, host, posts: posts.map(({ whole: _whole, ...p }) => p) });

  for (let page = 1; page <= MAX_POSTS / 50 && !late(); page++) {
    const list = await quiet(() => getJson(`${origin}/wp-json/wp/v2/posts?per_page=50&_embed=1&page=${page}`));
    if (!Array.isArray(list) || !add(list.map((p) => fromPublic(p, origin))) || list.length < 50) break;
  }
  if (posts.length) return done();

  const lists = [...new Set((Array.isArray(blogs) ? blogs : []).filter(okPath))].slice(0, 5);
  for (const path of [...new Set([...lists, "/blog", "/journal", "/news"])]) {
    if (late()) break;
    let page = await quiet(() => getJson(`${origin}${path}?format=json`));
    for (let n = 0; n < 10 && /^blog/.test(String(page?.collection?.typeName ?? "")) && Array.isArray(page.items); n++) {
      if (!add(fromBlogPage(page, origin)) || !page.pagination?.nextPage || late()) break;
      const next = onSite(new URL(String(page.pagination.nextPageUrl || ""), origin).href, host);
      if (!next) break;
      const at = new URL(next);
      at.searchParams.set("format", "json");
      page = await quiet(() => getJson(at.href));
    }
  }
  if (posts.length) return done();

  const told = (Array.isArray(feeds) ? feeds : []).map((u) => onSite(u, host)).filter(Boolean).slice(0, 5);
  for (const url of new Set([...lists.map((p) => `${origin}${p}.atom`), ...told, `${origin}/blog-feed.xml`, `${origin}/feed`])) {
    if (late()) break;
    // A shop's feed of its products is not its blog.
    if (/\/(collections|products)[/.]/i.test(url)) continue;
    const xml = await quiet(() => getText(url));
    if (xml && /<(rss|feed)[\s>]/i.test(xml)) add(postsFromFeed(xml, origin).filter((p) => !/^\/(products?|collections)\//i.test(p.oldPath)));
  }
  const short = posts.filter((p) => !p.whole).slice(0, MAX_READ_PAGES);
  for (let i = 0; i < short.length && !late(); i += 4) {
    await Promise.all(short.slice(i, i + 4).map(async (p) => {
      const url = onSite(`${origin}${p.oldPath}`, host);
      const html = url ? await quiet(() => getPage(url)) : null;
      const body = html ? pageFromHtml(html, url).body : "";
      if (body.length > p.html.length) p.html = body.slice(0, 200_000);
    }));
  }
  return done();
}
