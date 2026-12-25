import { bookInCategory, collectionAsCategory, normalizeCategories, shopCollections } from '../src/app/features/site/categoryMembership.mjs';
import { safeSlug } from './routeSafety.mjs';
import { effectivePublishedSettings, releaseArrived } from './publicStorefrontData.mjs';
import { resolveProductRoutes } from '../src/app/features/site/productRouteData.mjs';
import { createRequire } from 'node:module';
// The server's copy of src/shared/shopSells.ts: the storefront hides a books shop's untouched menu in other shops.
const { LANGUAGE_LOCALES, otherLanguages, primaryLanguage } = createRequire(import.meta.url)('../functions/shared/shopLanguages.js');
const { unusedBookMenu } = createRequire(import.meta.url)('../functions/shared/shopSells.js');
const { liveServicePages, servicePath } = createRequire(import.meta.url)('../functions/shared/servicePages.js');
const { liveEventPages, liveSectionPages } = createRequire(import.meta.url)('../functions/shared/sectionPages.js');
const escapeXml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const absoluteUrl = (value, base) => {
  if (typeof value !== 'string' || !value.trim() || value.startsWith('data:')) return '';
  try { const url = new URL(value.trim(), base); return /^https?:$/.test(url.protocol) ? url.href : ''; } catch { return ''; }
};
const plainWords = value => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
// Studio › Style › Product page: the page's own answer, then the shop's (surfaceDesign.ts resolveProductDesign).
const videosHidden = design => [design?.productPage, design?.storefront, design].map(d => d?.showProductVideos).find(v => typeof v === 'boolean') === false;
const slugify = (value = '') => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
// A shop whose type is Services (settings/website `shopKind`, copied by functions/sellsSync.js when the owner changes
// type) lists no products: the ones it had as a product shop stay out of sight until it sells things again.
export const listedProducts = (books, settings) => (settings?.shopKind === 'services' ? [] : books);
// productBase: "books" or "products", what the shop sells decides (src/shared/shopSells.ts productBase).
export function sitemapArtifacts(
  siteUrl,
  books,
  pages,
  collections,
  settings = {},
  { includeEmptyCollections = false, productBase = 'books', journalPosts = [], includeVideos = true, eachEvent = true } = {},
) {
  const base = siteUrl.replace(/\/$/, '');
  const urls = [{ loc: base + '/' }];
  // Same live-book set (and so the same collision-safe slugs) as the storefront's useSiteData / isLiveBook.
  const nowISO = new Date().toISOString();
  const live = listedProducts(books, settings).filter(book => (!book.status || book.status === 'published') && releaseArrived(book.scheduleDate, nowISO));
  for (const book of resolveProductRoutes(live)) {
    if (book.seoNoindex === true) continue;
    // A free-text slug the prerender cannot write as a file stays out of the sitemap (the book still works in the app).
    if (!safeSlug(book.slug)) { console.warn(`::warning::Book "${book.id}" has an unsafe URL slug and is left out of the sitemap: ${book.slug}`); continue; }
    // Google Images is a main way people find photo and art books: list each listing's photos.
    const images = [...new Set((Array.isArray(book.photos) ? book.photos : []).map(photo => absoluteUrl(photo?.url, base + '/')).filter(Boolean))].slice(0, 10);
    // A product's videos sit among its photos, each with a still frame as its `url` (features/site/bookVideo.ts). Google
    // needs a title, a description and a picture for each.
    const about = plainWords(book.metaDescription || book.description).slice(0, 2000);
    const videos = !includeVideos || videosHidden(settings?.design) ? [] : (Array.isArray(book.photos) ? book.photos : []).filter(photo => /^https:\/\//i.test(String(photo?.videoUrl || '').trim()))
      .map(photo => ({ content: absoluteUrl(photo.videoUrl, base + '/'), thumbnail: absoluteUrl(photo.url, base + '/'), title: book.title || 'Product video', description: about || book.title || 'Product video' })).filter(video => video.content && video.thumbnail);
    urls.push({
      loc: `${base}/${productBase}/${encodeURIComponent(book.slug)}`,
      lastmod: book.updatedAt || book._updateTime,
      images,
      videos,
    });
  }
  // The pages the server says are on: Book a time, Events, Classes, Support, Membership, Rentals.
  for (const name of liveSectionPages(settings, Date.parse(nowISO))) urls.push({ loc: `${base}/${name}` });
  // Each event still to come, at its own address (never drawn: the page is the visitor's own view of /events).
  if (eachEvent) for (const event of liveEventPages(settings, Date.parse(nowISO))) urls.push({ loc: `${base}/events?event=${event.id}` });
  // Each service's own page (Book a time › a service), while bookings are on.
  for (const page of liveServicePages(settings)) urls.push({ loc: `${base}${servicePath(page.slug)}` });
  const posts = (Array.isArray(journalPosts) ? journalPosts : []).filter(post => post && (!post.status || post.status === 'published') && post.slug && safeSlug(post.slug));
  if (posts.length) urls.push({ loc: `${base}/journal`, lastmod: posts.map(post => String(post.updatedAt || post.publishedAt || '')).sort().pop() });
  for (const post of posts) {
    urls.push({ loc: `${base}/journal/${encodeURIComponent(post.slug)}`, lastmod: post.updatedAt || post.publishedAt });
  }
  for (const page of pages) {
    if (page.status !== 'published' || !page.slug) continue;
    if (!safeSlug(page.slug)) { console.warn(`::warning::Page "${page.id}" has an unsafe URL slug and is left out of the sitemap: ${page.slug}`); continue; }
    urls.push({ loc: `${base}/page/${encodeURIComponent(page.slug)}`, lastmod: page.updatedAt || page._updateTime });
  }
  // Store policies (Settings › General › Store policies) are public pages too; card networks and Google
  // must reach the refund and terms pages as real 200 documents.
  for (const key of ['shipping', 'returns', 'privacy', 'terms', 'accessibility']) {
    // A services website drops the policies only a shop that ships needs (servicesStorefront.ts SHIPPING_POLICIES).
    if (settings?.shopKind === 'services' && (key === 'shipping' || key === 'returns')) continue;
    const text = settings?.policies?.[key];
    if (typeof text === 'string' && text.trim()) urls.push({ loc: `${base}/page/policy-${key}` });
  }
  // Collection pages resolve Studio category names, not a separate Firestore collection.
  const design = effectivePublishedSettings(settings, nowISO).design || {};
  const categorySource = design.categories ?? design.storefront?.categories ?? design.heroPage?.categories ?? [];
  // A shop that doesn't sell books shows no collections for the books shop's starting menu (admin/sells.ts
  // withShopStartFor), so none are listed or drawn: the drawing would wait for a page that never comes.
  const shown = Array.isArray(categorySource) && !unusedBookMenu(categorySource, settings?.sells) ? categorySource : [];
  const categories = normalizeCategories(shown);
  for (const category of categories) {
    if (category?.showInNav === false) continue;
    if (!includeEmptyCollections && !live.some(book => book.status === 'published' && bookInCategory(book, category, categories))) continue;
    if (category?.parentId && categories.some(parent => parent?.id === category.parentId && parent.showInNav === false)) continue;
    const name = typeof category === 'string' ? category : category?.name;
    const slug = slugify(name);
    if (slug) urls.push({ loc: `${base}/collections/${encodeURIComponent(slug)}` });
  }
  // The owner's own collections (Products › Collections; products round two, step 9): listed when shown and holding a live
  // product, after the categories so a category of the same address wins (the page opens the category first).
  for (const col of shopCollections(settings?.collections)) {
    if (col.hidden || !col.slug) continue;
    const asCategory = collectionAsCategory(col);
    // A self-filling collection's rules need the shop's price and stock helpers, so it is listed whenever it is shown.
    if (!includeEmptyCollections && !col.rules && !live.some(book => book.status === 'published' && bookInCategory(book, asCategory))) continue;
    urls.push({ loc: `${base}/collections/${encodeURIComponent(col.slug)}` });
  }
  const unique = [...new Map(urls.map(url => [url.loc, url])).values()];
  // The home page lists every book and page, so it changes whenever they do.
  const newest = unique.map(url => typeof url.lastmod === 'string' ? url.lastmod.slice(0, 10) : '').filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort().pop();
  if (newest) unique[0] = { ...unique[0], lastmod: newest };
  // The same page in each language the shop offers (/es/products/…, features/site/languageAddress.ts).
  const others = otherLanguages(settings || {});
  const inLanguage = (loc, lang) => `${base}/${lang}${loc.slice(base.length).replace(/\/$/, '')}`;
  const alternate = (lang, href) => `\n    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(href)}" />`;
  const xhtmlNs = others.length ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : '';
  const videoNs = includeVideos && unique.some(u => u.videos?.length) ? ' xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"' : '';
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"${xhtmlNs}${videoNs}>\n` + unique.map(url => {
    const date = typeof url.lastmod === 'string' ? url.lastmod.slice(0, 10) : '';
    const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(date) ? `\n    <lastmod>${date}</lastmod>` : '';
    const images = (url.images || []).map(image => `\n    <image:image>\n      <image:loc>${escapeXml(image)}</image:loc>\n    </image:image>`).join('');
    const video = (url.videos || []).map(video => `\n    <video:video>\n      <video:thumbnail_loc>${escapeXml(video.thumbnail)}</video:thumbnail_loc>\n      <video:title>${escapeXml(video.title)}</video:title>\n      <video:description>${escapeXml(video.description)}</video:description>\n      <video:content_loc>${escapeXml(video.content)}</video:content_loc>\n    </video:video>`).join('');
    const hreflangs = others.length
      ? alternate(LANGUAGE_LOCALES[primaryLanguage(settings?.design)], url.loc) + others.map(lang => alternate(LANGUAGE_LOCALES[lang], inLanguage(url.loc, lang))).join('') + alternate('x-default', url.loc)
      : '';
    return `  <url>\n    <loc>${escapeXml(url.loc)}</loc>${lastmod}${images}${video}${hreflangs}\n  </url>`;
  }).join('\n') + '\n</urlset>\n';
  const path = new URL(base).pathname.replace(/\/$/, '');
  // /cart is left crawlable on purpose: it answers with noindex (header + meta), which Google can only see
  // on a URL robots.txt lets it fetch.
  const robots = 'User-agent: *\nAllow: /\n' + ['admin', 'checkout', 'account', 'wishlist', 'track'].map(route => `Disallow: ${path}/${route}\n`).join('') + `\nSitemap: ${base}/sitemap.xml\n`;
  return { xml, robots, count: unique.length };
}

/** Splits large URL lists into sharded sitemaps + a standard <sitemapindex> XML. */
export function splitSitemapIndex(locs, siteUrl, maxPerShard = 1000) {
  const base = siteUrl.replace(/\/$/, '');
  const list = [...new Set(locs || [])];
  const size = Math.max(1, Math.floor(Number(maxPerShard) || 1000));
  const shards = [];
  for (let i = 0; i < list.length; i += size) {
    const slice = list.slice(i, i + size);
    const filename = `sitemap-${shards.length + 1}.xml`;
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
      + slice.map(loc => `  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`).join('\n')
      + '\n</urlset>\n';
    shards.push({ filename, xml, count: slice.length });
  }
  const indexXml = '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + shards.map(s => `  <sitemap>\n    <loc>${escapeXml(`${base}/${s.filename}`)}</loc>\n  </sitemap>`).join('\n')
    + '\n</sitemapindex>\n';
  return { indexXml, shards };
}
