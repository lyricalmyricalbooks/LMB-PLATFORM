// The blog's feed (RSS 2.0) at /blog.xml: every post shoppers can read now, newest first, for feed readers and Google.
// Written by the publish run (generate-sitemap.mjs) only when the shop has posts; served from the shop's site folder.
import { safeSlug } from './routeSafety.mjs';
import { pageLive } from './publicStorefrontData.mjs';

export const BLOG_FEED_FILE = 'blog.xml';
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const text = (html) => String(html || '').replace(/<(br|\/p|\/h[1-6]|\/li)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const day = (p) => (/^\d{4}-\d{2}-\d{2}$/.test(String(p.publishedOn || '')) ? p.publishedOn : String(p.createdAt || '').slice(0, 10));

/** The posts the feed lists (same order as the blog page). */
export function feedPosts(pages, now = new Date().toISOString()) {
  return (pages || []).filter((p) => p?.kind === 'post' && p.slug && safeSlug(p.slug) && pageLive(p, now))
    .sort((a, b) => day(b).localeCompare(day(a)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

/** The feed's XML, or '' when there are no posts (no file is written then). */
export function blogFeedXml(siteUrl, pages, { shopName = '', description = '', now = new Date().toISOString(), limit = 50 } = {}) {
  const posts = feedPosts(pages, now).slice(0, limit);
  if (!posts.length) return '';
  const base = siteUrl.replace(/\/$/, '');
  const blog = (pages || []).find((p) => p?.listsPosts && p.kind !== 'post' && pageLive(p, now) && p.slug);
  const home = blog ? `${base}/page/${encodeURIComponent(blog.slug)}` : `${base}/`;
  const items = posts.map((p) => {
    const link = `${base}/page/${encodeURIComponent(p.slug)}`;
    const summary = String(p.excerpt || '').trim() || text(p.body).slice(0, 300);
    const date = new Date(`${day(p)}T12:00:00Z`);
    return [
      '    <item>',
      `      <title>${esc(p.title)}</title>`,
      `      <link>${esc(link)}</link>`,
      `      <guid isPermaLink="true">${esc(link)}</guid>`,
      Number.isNaN(date.getTime()) ? '' : `      <pubDate>${date.toUTCString()}</pubDate>`,
      p.author ? `      <dc:creator>${esc(p.author)}</dc:creator>` : '',
      ...(Array.isArray(p.tags) ? p.tags : []).filter(Boolean).map((t) => `      <category>${esc(t)}</category>`),
      summary ? `      <description>${esc(summary)}</description>` : '',
      '    </item>',
    ].filter(Boolean).join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    `    <title>${esc(blog?.title ? `${shopName ? `${shopName}: ` : ''}${blog.title}` : shopName || 'Blog')}</title>`,
    `    <link>${esc(home)}</link>`,
    `    <atom:link href="${esc(`${base}/${BLOG_FEED_FILE}`)}" rel="self" type="application/rss+xml"/>`,
    `    <description>${esc(description || blog?.metaDescription || text(blog?.body).slice(0, 200) || shopName)}</description>`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
