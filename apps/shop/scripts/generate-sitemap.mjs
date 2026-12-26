#!/usr/bin/env node
import { writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { listedProducts, sitemapArtifacts } from './sitemapData.mjs';
import { readPublicStorefront, readPublishedPosts, readShippingCountries, publishedFingerprint, effectivePublishedSettings, pageLive } from './publicStorefrontData.mjs';
import { BLOG_FEED_FILE, blogFeedXml } from './blogFeed.mjs';
import { llmsTxt } from './llmsTxt.mjs';
import { agentProducts } from './agentProducts.mjs';
import { writeDiscoveryFiles } from './discoveryFiles.mjs';
import { SHOP_BUILD_DIR, readShopProfileSync, shopDocumentsBase, shopSiteUrl } from './shopProfile.mjs';
import { FEED_FILE, SHELF_FILE, PRODUCT_LIST_FILE, SOCIAL_FEED_FILE, feedShopName, kindCategoryFrom, listItems, merchantFeedItems, merchantFeedXml, productListXml, shelfFeedXml, socialFeedCsv } from '../src/app/features/site/merchantFeed.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
// Sale and release days follow the shop's own clock (shopTimeZone.ts, merchantFeed.mjs), read from the profile as on a page.
globalThis.__SHOP_PROFILE__ ??= readShopProfileSync();
const siteUrl = await shopSiteUrl();
const [{ books, pages: allPages, settings, reviews }, journalPostsRead] = await Promise.all([
  readPublicStorefront(),
  shopDocumentsBase().then(base => readPublishedPosts(base)),
]);
// No blog while the platform's control room has it off.
const journalPosts = createRequire(import.meta.url)('../functions/shared/featureSwitches.js').featureOn(settings, 'blog') ? journalPostsRead : [];
// Blog posts dated after today wait for their day (pageLive); the fingerprint below sees every page and changes that day.
const pages = allPages.filter(page => pageLive(page));
// A Services shop's products stay out of the site map, the page drawings, the feeds and llms.txt (sitemapData.mjs).
const listed = listedProducts(books, settings);
// Product pages live under /products/ in a shop that doesn't sell books (the server's copy of src/shared/shopSells.ts).
const productBase = createRequire(import.meta.url)('../functions/shared/shopSells.js').productBase(settings?.sells);
// Marketing › Search › Let AI tools read my shop (the server's copy of src/shared/aiCrawlers.ts): turned off, robots.txt
// asks the AI readers to stay away and llms.txt isn't published. The front door applies the same rule at once.
const { aiCrawlersAllowed, robotsFor } = createRequire(import.meta.url)('../functions/shared/aiCrawlers.js');
const indexed = sitemapArtifacts(siteUrl, books, pages, [], settings, { productBase, journalPosts });
// Keep noindex public listings crawlable so Google can read their robots tags.
const rendered = sitemapArtifacts(siteUrl, listed.map(book => ({ ...book, seoNoindex: false })), pages, [], settings, { includeEmptyCollections: true, eachEvent: false, productBase, journalPosts });
const dist = SHOP_BUILD_DIR;
// A publish run (SHOP_BUILD_DIR set) writes only into its own copy, never into the app's public folder.
for (const directory of process.env.SHOP_BUILD_DIR ? [dist] : [dist, resolve(root, 'public')]) {
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'sitemap.xml'), indexed.xml);
  writeFileSync(resolve(directory, 'robots.txt'), robotsFor(indexed.robots, settings));
}
// The link page for the shop's Instagram bio is drawn too, but stays out of the site map (src/shared/sectionPages.ts LINK_PAGE).
const { linkPageLive } = createRequire(import.meta.url)('../functions/shared/linkPage.js');
writeFileSync(resolve(dist, 'prerender-routes.xml'), linkPageLive(createRequire(import.meta.url)('../functions/shared/featureSwitches.js').withFeaturesOff(settings || {})) ? rendered.xml.replace('</urlset>', `<url><loc>${siteUrl.replace(/\/$/, '')}/links</loc></url>\n</urlset>`) : rendered.xml);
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
// Words an AI wrote are marked for Google (the server's copy of src/shared/aiWords.ts).
const { aiWrote } = createRequire(import.meta.url)('../functions/shared/aiWords.js');
const feed = merchantFeedItems(siteUrl, listed, { shopName, productBase, currency: readShopProfileSync().currency, typeCategory: (id) => typeById(id)?.google || '', kindCategory: kindCategoryFrom(googleKinds()), aiWrote });
writeFileSync(resolve(dist, FEED_FILE), merchantFeedXml(siteUrl, feed.items, { shopName }));
// Settings › Google › In stock near you: what is on the shelf, for people nearby. Gone while the owner has it off.
const shelf = shelfFeedXml(siteUrl, feed.items, settings?.shelf, { shopName });
if (shelf) writeFileSync(resolve(dist, SHELF_FILE), shelf);
else rmSync(resolve(dist, SHELF_FILE), { force: true });
// Every other place reads the same items with JPG photos (Marketing › Channels): a CSV for Meta, Pinterest, Snapchat and
// TikTok, and Google's shape for Reddit, Microsoft and anywhere else that takes a product list link.
const elsewhere = listItems(siteUrl, feed.items, listed);
writeFileSync(resolve(dist, SOCIAL_FEED_FILE), socialFeedCsv(elsewhere));
writeFileSync(resolve(dist, PRODUCT_LIST_FILE), productListXml(siteUrl, elsewhere, { shopName }));
// AI assistants and AI search read /llms.txt for a plain summary of the shop and its books.
// A shop that asked AI tools not to read it publishes none (and loses one copied in with the app's own build).
if (aiCrawlersAllowed(settings)) writeFileSync(resolve(dist, 'llms.txt'), llmsTxt(siteUrl, listed, pages, settings, { shopName, productBase }));
else rmSync(resolve(dist, 'llms.txt'), { force: true });
// AI agents read /agent-commerce.json (same switch as llms.txt), and search engines that take IndexNow are told
// which pages changed (services/release-runner/run-page-refresh.js).
const { buildAgentCatalogManifest } = createRequire(import.meta.url)('../functions/shared/agentDiscovery.js');
const published = effectivePublishedSettings(settings);
const manifest = aiCrawlersAllowed(settings) ? buildAgentCatalogManifest({
  shopName, siteUrl, productBase, sellsBooks: settings?.sells, currency: readShopProfileSync().currency,
  books: agentProducts(listed, { now: new Date() }),
  shippingCountries: await readShippingCountries(await shopDocumentsBase()),
  returnDays: createRequire(import.meta.url)('../functions/shared/returnRequests.js').returnsPromise(published).days,
}) : null;
writeDiscoveryFiles({ dist, siteUrl, sitemapXml: indexed.xml, manifest });
// Feed readers and Google follow the blog at /blog.xml (Studio › Pages › Blog posts); none without posts.
const blogFeed = blogFeedXml(siteUrl, pages, { shopName });
// A shop without posts has none, not one copied in with the app's own build (setup/shopSite.js copies dist first).
if (blogFeed) writeFileSync(resolve(dist, BLOG_FEED_FILE), blogFeed);
else rmSync(resolve(dist, BLOG_FEED_FILE), { force: true });
console.log(`Google Shopping feed: ${feed.items.length} items, ${feed.skipped.length} published books left out.`);
console.log(`Generated ${indexed.count} indexable URLs and ${rendered.count} public HTML routes.`);
