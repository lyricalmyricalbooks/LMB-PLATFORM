// Import journal posts from an existing site's public post feed (/wp-json/wp/v2/posts) or XML export (WXR).
// Press-facing copy never names another shop system.
import { getPublicJson } from "./safeFetch.js";
import { shopOrigin } from "./oldShop.js";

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
