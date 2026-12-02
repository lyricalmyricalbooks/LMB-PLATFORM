// Blog posts (plan "Studio to Shopify/Squarespace level", phase 3). A post is a custom page with `kind: "post"`, so it
// keeps every page feature (its address /page/<slug>, search listing, sitemap, per-page sections, Studio's editor).
// These helpers are pure: the Blog posts section, the page that lists posts and Studio all read posts through them.
import type { Page } from "./types";
import { firstBodyImage, pageBodyText } from "./pageBody";

export const isPost = (p: Partial<Page> | null | undefined): boolean => p?.kind === "post";

/** The post's date as YYYY-MM-DD: its own date, else the day it was made. */
export function postDate(p: Partial<Page>): string {
  const own = String(p.publishedOn || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(own)) return own;
  return String(p.createdAt || "").slice(0, 10);
}

/** The words on its card: the summary the owner wrote, else the opening of its text (at most `max` characters). */
export function postExcerpt(p: Partial<Page>, max = 160): string {
  const own = String(p.excerpt || "").trim();
  if (own) return own;
  const text = pageBodyText(String(p.body || ""));
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** The cover photo: the one the owner picked, else the first picture in the post. */
export const postCover = (p: Partial<Page>): string => String(p.coverImage || "").trim() || firstBodyImage(String(p.body || ""));

/** Posts shoppers may read, newest first (same day: the newer one first). `withDrafts` is for Studio's preview only. */
export function latestPosts(pages: Partial<Page>[] | null | undefined, opts: { limit?: number; withDrafts?: boolean } = {}): Partial<Page>[] {
  const list = (pages || []).filter((p) => isPost(p) && p.slug && (p.status === "published" || (opts.withDrafts && p.status === "draft")));
  list.sort((a, b) => postDate(b).localeCompare(postDate(a)) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const limit = Number(opts.limit);
  return limit > 0 ? list.slice(0, Math.floor(limit)) : list;
}

/** A post as a Blog posts card (the same fields an owner types on a card by hand). */
export function postCard(p: Partial<Page>) {
  return { id: `post-${p.id || p.slug}`, title: p.title || "", date: postDate(p), excerpt: postExcerpt(p), imageUrl: postCover(p), linkUrl: `/page/${p.slug}` };
}
