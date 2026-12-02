// Blog posts (plan "Studio to Shopify/Squarespace level", phase 3). A post is a custom page with `kind: "post"`, so it
// keeps every page feature (its address /page/<slug>, search listing, sitemap, per-page sections, Studio's editor).
// These helpers are pure: the Blog posts section, the page that lists posts, the feed and Studio read posts through them.
import type { Page } from "./types";
import { firstBodyImage, pageBodyText } from "./pageBody";

export const isPost = (p: Partial<Page> | null | undefined): boolean => p?.kind === "post";

/** Today in the shop's own time zone (Toronto, where schedules live), as YYYY-MM-DD. */
export const shopToday = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/** The post's date as YYYY-MM-DD: its own date, else the day it was made. */
export function postDate(p: Partial<Page>): string {
  const own = String(p.publishedOn || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(own)) return own;
  return String(p.createdAt || "").slice(0, 10);
}

/** A published post dated after today is scheduled: shoppers see it from that day (shop time). */
export const postScheduled = (p: Partial<Page>, today: string = shopToday()): boolean => isPost(p) && postDate(p) > today;

/** The words on its card: the summary the owner wrote, else the opening of its text (at most `max` characters). */
export function postExcerpt(p: Partial<Page>, max = 160): string {
  const own = String(p.excerpt || "").trim();
  if (own) return own;
  const text = pageBodyText(String(p.body || ""));
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** The cover photo: the one the owner picked, else the first picture in the post. */
export const postCover = (p: Partial<Page>): string => String(p.coverImage || "").trim() || firstBodyImage(String(p.body || ""));

/** Tags as typed ("News, Events" or a list), trimmed, without repeats (any capitals). */
export function postTags(p: Partial<Page> | { tags?: unknown }): string[] {
  const raw = (p as any)?.tags;
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(",") : [];
  const seen = new Set<string>();
  return list.map((t: unknown) => String(t ?? "").trim()).filter((t: string) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()));
}

export const tagMatches = (p: Partial<Page>, tag: string): boolean => {
  const want = String(tag || "").trim().toLowerCase();
  return !want || postTags(p).some((t) => t.toLowerCase() === want);
};

/** Posts shoppers may read, newest first (same day: the newer one first). `withDrafts` (Studio's preview only) also
 *  lists drafts and scheduled posts; `tag` keeps only posts with that tag. */
export function latestPosts(pages: Partial<Page>[] | null | undefined, opts: { limit?: number; withDrafts?: boolean; tag?: string; today?: string } = {}): Partial<Page>[] {
  const today = opts.today || shopToday();
  const list = (pages || []).filter((p) => isPost(p) && p.slug
    && (opts.withDrafts ? p.status === "published" || p.status === "draft" : p.status === "published" && !postScheduled(p, today))
    && tagMatches(p, opts.tag || ""));
  list.sort((a, b) => postDate(b).localeCompare(postDate(a)) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const limit = Number(opts.limit);
  return limit > 0 ? list.slice(0, Math.floor(limit)) : list;
}

/** Every tag used by those posts, in order of first use. */
export function allTags(posts: Partial<Page>[]): string[] {
  const seen = new Map<string, string>();
  for (const p of posts) for (const t of postTags(p)) if (!seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
  return [...seen.values()];
}

/** A post as a Blog posts card (the same fields an owner types on a card by hand). */
export function postCard(p: Partial<Page>) {
  return { id: `post-${p.id || p.slug}`, title: p.title || "", date: postDate(p), excerpt: postExcerpt(p), imageUrl: postCover(p), linkUrl: `/page/${p.slug}`, tag: postTags(p)[0] || "" };
}
