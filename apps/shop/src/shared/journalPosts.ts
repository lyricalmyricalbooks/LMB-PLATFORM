// Public blog / journal posts (WordPress parity Phase 1): pure schema, visibility, and RSS feed builder.
// Compiled to functions/shared/journalPosts.js via `pnpm run build:shared`.

import { SHOP_LANGUAGES, type ShopLanguage } from "./shopLanguages";

export type PostStatus = "draft" | "scheduled" | "published";

export type PostTranslation = {
  title?: string;
  excerpt?: string;
  body?: string;
  seoTitle?: string;
  seoDescription?: string;
};

export type JournalPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverImage?: string;
  authorName?: string;
  tags: string[];
  status: PostStatus;
  publishedAt: string;
  seoTitle?: string;
  seoDescription?: string;
  featuredProductIds?: string[];
  translations?: Partial<Record<ShopLanguage, PostTranslation>>;
  createdAt?: string;
  updatedAt?: string;
};

const VALID_STATUSES = new Set<PostStatus>(["draft", "scheduled", "published"]);

export function postSlug(raw: unknown, fallback = "post"): string {
  const s = String(raw ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 -]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
  return s || fallback;
}

export function cleanTags(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split(",")
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const tag = String(item ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= 12) break;
  }
  return out;
}

function cleanTranslation(raw: unknown): PostTranslation | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const src = raw as Record<string, unknown>;
  const out: PostTranslation = {};
  if (typeof src.title === "string" && src.title.trim()) out.title = src.title.trim().slice(0, 200);
  if (typeof src.excerpt === "string" && src.excerpt.trim()) out.excerpt = src.excerpt.trim().slice(0, 500);
  if (typeof src.body === "string" && src.body.trim()) out.body = src.body.slice(0, 200000);
  if (typeof src.seoTitle === "string" && src.seoTitle.trim()) out.seoTitle = src.seoTitle.trim().slice(0, 160);
  if (typeof src.seoDescription === "string" && src.seoDescription.trim()) out.seoDescription = src.seoDescription.trim().slice(0, 320);
  return Object.keys(out).length ? out : undefined;
}

export function cleanPost(raw: unknown, nowIso = new Date().toISOString()): Omit<JournalPost, "id"> {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const title = String(src.title ?? "").trim().slice(0, 200) || "Untitled post";
  const slug = postSlug(src.slug || title);
  const status: PostStatus = VALID_STATUSES.has(src.status as PostStatus) ? (src.status as PostStatus) : "draft";
  const publishedAtRaw = typeof src.publishedAt === "string" ? src.publishedAt.trim() : "";
  const publishedAtMs = publishedAtRaw ? Date.parse(publishedAtRaw) : NaN;
  const publishedAt = Number.isFinite(publishedAtMs) ? new Date(publishedAtMs).toISOString() : nowIso;
  const featuredProductIds = Array.isArray(src.featuredProductIds)
    ? [...new Set(src.featuredProductIds.map((id) => String(id ?? "").trim()).filter(Boolean))].slice(0, 12)
    : [];
  const rawTrans = src.translations && typeof src.translations === "object" ? (src.translations as Record<string, unknown>) : null;
  const written = SHOP_LANGUAGES.map((lang) => [lang, cleanTranslation(rawTrans?.[lang])] as const).filter(([, words]) => words);
  const translations = written.length ? Object.fromEntries(written) : undefined;

  return {
    slug,
    title,
    excerpt: String(src.excerpt ?? "").trim().slice(0, 500),
    body: String(src.body ?? "").slice(0, 200000),
    ...(typeof src.coverImage === "string" && src.coverImage.trim() ? { coverImage: src.coverImage.trim().slice(0, 2000) } : {}),
    ...(typeof src.authorName === "string" && src.authorName.trim() ? { authorName: src.authorName.trim().slice(0, 120) } : {}),
    tags: cleanTags(src.tags),
    status,
    publishedAt,
    ...(typeof src.seoTitle === "string" && src.seoTitle.trim() ? { seoTitle: src.seoTitle.trim().slice(0, 160) } : {}),
    ...(typeof src.seoDescription === "string" && src.seoDescription.trim() ? { seoDescription: src.seoDescription.trim().slice(0, 320) } : {}),
    ...(featuredProductIds.length ? { featuredProductIds } : {}),
    ...(translations ? { translations } : {}),
  };
}

export function isPostLive(post: Partial<JournalPost> | null | undefined, nowMs = Date.now()): boolean {
  if (!post) return false;
  if (post.status === "published") return true;
  if (post.status === "scheduled" && post.publishedAt) {
    const ms = Date.parse(post.publishedAt);
    return Number.isFinite(ms) && ms <= nowMs;
  }
  return false;
}

const escapeXml = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export function buildRssXml(
  shop: { name?: string; url: string; description?: string; language?: string },
  posts: readonly Partial<JournalPost>[],
  nowMs = Date.now()
): string {
  const origin = String(shop.url || "").replace(/\/+$/, "");
  const live = posts
    .filter((p) => isPostLive(p, nowMs) && p.slug)
    .sort((a, b) => Date.parse(String(b.publishedAt || 0)) - Date.parse(String(a.publishedAt || 0)))
    .slice(0, 50);

  const items = live
    .map((post) => {
      const link = `${origin}/journal/${encodeURIComponent(String(post.slug))}`;
      const pubDate = post.publishedAt ? new Date(post.publishedAt).toUTCString() : new Date(nowMs).toUTCString();
      const desc = post.excerpt || post.seoDescription || "";
      const cats = (post.tags || []).map((t) => `      <category>${escapeXml(t)}</category>`).join("\n");
      return [
        "    <item>",
        `      <title>${escapeXml(post.title || "Post")}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
        ...(post.authorName ? [`      <author>${escapeXml(post.authorName)}</author>`] : []),
        `      <description>${escapeXml(desc)}</description>`,
        ...(cats ? [cats] : []),
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml(shop.name || "Journal")}</title>`,
    `    <link>${escapeXml(`${origin}/journal`)}</link>`,
    `    <atom:link href="${escapeXml(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    `    <description>${escapeXml(shop.description || `${shop.name || "Shop"} journal and updates`)}</description>`,
    `    <language>${escapeXml(shop.language === "fr" ? "fr-CA" : "en-CA")}</language>`,
    items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
