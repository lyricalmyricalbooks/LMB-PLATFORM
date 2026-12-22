#!/usr/bin/env node
import { writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { listedProducts, sitemapArtifacts } from './sitemapData.mjs';
import { readPublicStorefront, readShippingCountries, publishedFingerprint, effectivePublishedSettings, pageLive } from './publicStorefrontData.mjs';
import { BLOG_FEED_FILE, blogFeedXml } from './blogFeed.mjs';
import { llmsTxt } from './llmsTxt.mjs';
import { writeDiscoveryFiles } from './discoveryFiles.mjs';
import { resolveProductRoutes } from '../src/app/features/site/productRouteData.mjs';
import { SHOP_BUILD_DIR, readShopProfileSync, shopDocumentsBase, shopSiteUrl } from './shopProfile.mjs';
import { FEED_FILE, SOCIAL_FEED_FILE, feedShopName, kindCategoryFrom, merchantFeedItems, merchantFeedXml, saleActive, isLive, preorderDate, stockOf, bundleStock, socialFeedCsv } from '../src/app/features/site/merchantFeed.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const siteUrl = await shopSiteUrl();
const { books, pages: allPages, settings, reviews } = await readPublicStorefront();
// Blog posts dated after today wait for their day (pageLive); the fingerprint below sees every page and changes that day.
const pages = allPages.filter(page => pageLive(page));
// A Services shop's products stay out of the site map, the page drawings, the feeds and llms.txt (sitemapData.mjs).
const listed = listedProducts(books, settings);
// Product pages live under /products/ in a shop that doesn't sell books (the server's copy of src/shared/shopSells.ts).
const productBase = createRequire(import.meta.url)('../functions/shared/shopSells.js').productBase(settings?.sells);
// Marketing › Search › Let AI tools read my shop (the server's copy of src/shared/aiCrawlers.ts): turned off, robots.txt
// asks the AI readers to stay away and llms.txt isn't published. The front door applies the same rule at once.
const { aiCrawlersAllowed, robotsFor } = createRequire(import.meta.url)('../functions/shared/aiCrawlers.js');
const indexed = sitemapArtifacts(siteUrl, books, pages, [], settings, { productBase });
// Keep noindex public listings crawlable so Google can read their robots tags.
const rendered = sitemapArtifacts(siteUrl, listed.map(book => ({ ...book, seoNoindex: false })), pages, [], settings, { includeEmptyCollections: true, productBase });
const dist = SHOP_BUILD_DIR;
// A publish run (SHOP_BUILD_DIR set) writes only into its own copy, never into the app's public folder.
for (const directory of process.env.SHOP_BUILD_DIR ? [dist] : [dist, resolve(root, 'public')]) {
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'sitemap.xml'), indexed.xml);
  writeFileSync(resolve(directory, 'robots.txt'), robotsFor(indexed.robots, settings));
}
writeFileSync(resolve(dist, 'prerender-routes.xml'), rendered.xml);
writeFileSync(resolve(dist, 'seo-published-fingerprint.txt'), publishedFingerprint({ books, pages: allPages, settings, reviews }) + '\n');
// Google Merchant Center fetches this file (Books › Google Shopping feed shows its address).
// The press's own name (Text & labels › Site name, plan 5.8), never the placeholder for a named shop.
const shopName = feedShopName(effectivePublishedSettings(settings));
// Products typed before types carried a Google category get their type's (the server's copy of src/shared/productTypes.ts).
const { typeById } = createRequire(import.meta.url)('../functions/shared/productTypes.js');
// Google's category for each product kind (products round two, step 3; scripts/build-product-kinds.mjs).
function googleKinds() {
  try { return JSON.parse(readFileSync(resolve(root, 'public', 'product-kinds', 'google.json'), 'utf8')); } catch { return null; }
}
const feed = merchantFeedItems(siteUrl, listed, { shopName, productBase, currency: readShopProfileSync().currency, typeCategory: (id) => typeById(id)?.google || '', kindCategory: kindCategoryFrom(googleKinds()) });
writeFileSync(resolve(dist, FEED_FILE), merchantFeedXml(siteUrl, feed.items, { shopName }));
// Meta (Facebook and Instagram) and Pinterest fetch the same items as CSV (Books › Instagram, Facebook and Pinterest).
writeFileSync(resolve(dist, SOCIAL_FEED_FILE), socialFeedCsv(feed.items));
// AI assistants and AI search read /llms.txt for a plain summary of the shop and its books.
// A shop that asked AI tools not to read it publishes none (and loses one copied in with the app's own build).
if (aiCrawlersAllowed(settings)) writeFileSync(resolve(dist, 'llms.txt'), llmsTxt(siteUrl, listed, pages, settings, { shopName, productBase }));
else rmSync(resolve(dist, 'llms.txt'), { force: true });
/** What agent-commerce.json says about each product: the same page address, price and stock as the shop's own pages. */
function agentProducts() {
  const now = new Date();
  const byId = new Map(listed.map(book => [book.id, book]));
  return resolveProductRoutes(listed.filter(book => isLive(book, now))).map(book => {
    const variants = (Array.isArray(book.variants) ? book.variants : []).filter(v => v && v.id && v.notMade !== true);
    const copies = book.bundleItems?.length ? [bundleStock(book, id => byId.get(id))]
      : variants.length ? variants.map(v => stockOf(book, v.id)) : [stockOf(book)];
    return { ...book, price: saleActive(book, now) ? book.salePrice : book.price ?? book.retailPrice, inStock: copies.some(n => n > 0), preorder: preorderDate(book, now) !== null };
  });
}
// AI agents read /agent-commerce.json (same switch as llms.txt), and search engines that take IndexNow are told
// which pages changed (services/release-runner/run-page-refresh.js).
const { buildAgentCatalogManifest } = createRequire(import.meta.url)('../functions/shared/agentDiscovery.js');
const published = effectivePublishedSettings(settings);
const manifest = aiCrawlersAllowed(settings) ? buildAgentCatalogManifest({
  shopName, siteUrl, productBase, sellsBooks: settings?.sells, currency: readShopProfileSync().currency,
  books: agentProducts(),
  shippingCountries: await readShippingCountries(await shopDocumentsBase()),
  returnDays: Number(published?.design?.copy?.seoReturnDays ?? published?.design?.seoReturnDays),
}) : null;
writeDiscoveryFiles({ dist, siteUrl, sitemapXml: indexed.xml, manifest });
// Feed readers and Google follow the blog at /blog.xml (Studio › Pages › Blog posts); none without posts.
const blogFeed = blogFeedXml(siteUrl, pages, { shopName });
// A shop without posts has none, not one copied in with the app's own build (setup/shopSite.js copies dist first).
if (blogFeed) writeFileSync(resolve(dist, BLOG_FEED_FILE), blogFeed);
else rmSync(resolve(dist, BLOG_FEED_FILE), { force: true });
console.log(`Google Shopping feed: ${feed.items.length} items, ${feed.skipped.length} published books left out.`);
console.log(`Generated ${indexed.count} indexable URLs and ${rendered.count} public HTML routes.`);
