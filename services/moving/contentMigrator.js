import { parseCsvRows } from "./migrator.js";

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

const stripDangerousTags = (html) =>
  String(html ?? "")
    .replace(/<(script|style|iframe|object|embed)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed)\b[^>]*\/?>/gi, "")
    .trim();

const stripHtml = (html) =>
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

/**
 * Normalizes blog/newsletter exports from JSON (Ghost-style), RSS/Atom XML, or CSV.
 */
export function normalizeContentExport(rawInput, { origin = "https://shop.example" } = {}) {
  const posts = [];
  const redirects = [];
  let skipped = 0;

  const pushPost = (p, oldPath) => {
    const title = stripHtml(p.title).slice(0, 200);
    if (!title) {
      skipped += 1;
      return;
    }
    const slug = cleanSlug(p.slug || title);
    const body = stripDangerousTags(p.body).slice(0, 200_000);
    const excerpt = stripHtml(p.excerpt).slice(0, 500);
    const ms = p.publishedAt ? Date.parse(p.publishedAt) : NaN;
    const publishedAt = Number.isFinite(ms) ? new Date(ms).toISOString() : new Date().toISOString();

    posts.push({
      slug,
      title,
      excerpt,
      body,
      ...(p.coverImage && /^https:\/\//i.test(p.coverImage) ? { coverImage: p.coverImage } : {}),
      tags: Array.isArray(p.tags) ? p.tags.filter(Boolean).slice(0, 12) : [],
      status: p.status === "published" ? "published" : "draft",
      publishedAt,
    });

    if (oldPath && oldPath !== `/journal/${slug}`) {
      redirects.push({ from: oldPath, to: `/journal/${slug}`, status: 301 });
    }
  };

  if (typeof rawInput === "object" && rawInput !== null) {
    const arr = rawInput?.db?.[0]?.data?.posts || rawInput?.posts || [];
    for (const item of arr) {
      const oldPath = pathOf(item.url || `/${item.slug || ""}`, origin);
      pushPost(
        {
          title: item.title,
          slug: item.slug,
          body: item.html || item.plaintext || "",
          excerpt: item.custom_excerpt || item.excerpt || "",
          coverImage: item.feature_image || "",
          tags: Array.isArray(item.tags) ? item.tags.map((t) => (typeof t === "string" ? t : t?.name)) : [],
          status: item.status === "published" ? "published" : "draft",
          publishedAt: item.published_at || item.created_at,
        },
        oldPath,
      );
    }
    return { format: "json", posts, redirects, skipped };
  }

  const text = String(rawInput ?? "").trim();
  if (text.startsWith("{") || text.startsWith("[")) {
    const parsed = JSON.parse(text);
    return normalizeContentExport(Array.isArray(parsed) ? { posts: parsed } : parsed, { origin });
  }

  if (text.startsWith("<")) {
    const entries = text.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
    const tagText = (block, tag) => {
      const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i").exec(block);
      if (!m) return "";
      return m[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1").trim();
    };

    for (const entry of entries) {
      const title = tagText(entry, "title");
      const linkHref =
        tagText(entry, "link") ||
        (/<link[^>]*href="([^"]+)"/i.exec(entry)?.[1] ?? "");
      const body =
        tagText(entry, "content:encoded") ||
        tagText(entry, "content") ||
        tagText(entry, "description") ||
        tagText(entry, "summary");
      const pub = tagText(entry, "pubDate") || tagText(entry, "published") || tagText(entry, "updated");
      const encUrl = /<(?:enclosure|media:content)[^>]*url="([^"]+)"/i.exec(entry)?.[1] || "";
      const cats = [...entry.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)]
        .map((m) => stripHtml(m[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1")))
        .filter(Boolean);
      const oldPath = pathOf(linkHref, origin);
      pushPost(
        {
          title,
          slug: cleanSlug(oldPath.split("/").filter(Boolean).pop() || title),
          body,
          excerpt: "",
          coverImage: encUrl,
          tags: cats,
          status: "published",
          publishedAt: pub,
        },
        oldPath,
      );
    }
    return { format: "feed", posts, redirects, skipped };
  }

  const rows = parseCsvRows(text);
  if (rows.length >= 2) {
    const headers = rows[0].map((h) => String(h ?? "").toLowerCase().trim());
    const col = (r, ...names) => {
      for (const n of names) {
        const i = headers.indexOf(n);
        if (i >= 0 && String(r[i] ?? "").trim()) return String(r[i]).trim();
      }
      return "";
    };
    for (let i = 1; i < rows.length; i += 1) {
      const r = rows[i];
      const rawUrl = col(r, "url", "slug");
      const oldPath = rawUrl ? (rawUrl.startsWith("/") || rawUrl.startsWith("http") ? pathOf(rawUrl, origin) : `/${rawUrl}`) : "";
      pushPost(
        {
          title: col(r, "title"),
          slug: col(r, "slug") || cleanSlug(col(r, "title")),
          body: col(r, "body", "content", "html"),
          excerpt: col(r, "excerpt", "subtitle"),
          coverImage: col(r, "cover image", "image"),
          tags: col(r, "tags").split(",").map((t) => t.trim()).filter(Boolean),
          status: col(r, "status").toLowerCase() === "draft" ? "draft" : "published",
          publishedAt: col(r, "published at", "date", "post_date"),
        },
        oldPath,
      );
    }
  }

  return { format: "csv", posts, redirects, skipped };
}
