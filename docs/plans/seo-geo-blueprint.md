# Colophon SEO & AI-Search (GEO) Blueprint (Pillars 1–7)

> **Scope**: Pillars 1 through 7 only. Pillar 8 (`site/seo.js`) and Stockroom (`apps/stockroom/`) are explicitly excluded.

- [x] **Pillar 1 — Rich Schemas & GMC Feed Parity**: Dynamic `schemaTypeForShop`, extended `siteStructuredData` (`openingHoursSpecification`, `geo`, `hasOfferCatalog`, `SearchAction`), `faqPageData`, `videoObjectData`, `eventStructuredData`, `serviceStructuredData`, `blogPostingData`, `googleProductCategoryFor`, and `<g:product_highlight>` / `<g:video_link>` in `merchantFeed.mjs`.
- [x] **Pillar 2 — Instant Indexing & Multi-Language Sitemaps**: IndexNow push (`indexNow.js`), Google Sitemap API resubmission + striking-distance queries (`searchConsole.js`), single-page refresh (`singlePageRefresh.js`), and multi-language `hreflang` + Journal + Events + Video + `<sitemapindex>` sharding (`sitemapData.mjs`). Removed in Phase 29: copy of the live page refresh and speed checks.
- [x] **Pillar 3 — Local SEO & Local Inventory Feed (LIA)**: `buildLocalInventoryFeedXml`, `auditNapConsistency`, and `buildLocalReviewPrompt` (`src/shared/localSeo.ts`).
- [x] **Pillar 4 — Core Web Vitals & Speed SEO**: `injectHeroPreload` (`prerenderHtml.mjs`), p75 CWV RUM evaluator + plain-English diagnostics, and AVIF/WebP `srcSet` builder (`cwvInsights.ts`). Removed in Phase 29: copy of the live page refresh and speed checks.
- [x] **Pillar 5 — Crawl Budget, Auto-301 Redirects & Orphan Detection**: `autoRedirectOnSlugChange`, `flattenRedirectChains` (`redirects.ts`), tracking/sort URL canonicalizer, faceted robots disallow rules, noise-filtered 404 ranker, and orphan-page detector (`crawlBudget.ts`).
- [x] **Pillar 6 — GEO / AI Search Visibility**: Granular `AI_SEARCH_CRAWLERS` vs `AI_TRAINING_CRAWLERS` split (`aiCrawlers.ts`), AI referral attribution (`aiReferrals.ts`), and Answer-First GEO summaries + 90-day freshness check (`geoAnswerBlocks.ts`).
- [x] **Pillar 7 — Merchant SEO Health Coach & Previews**: Store-wide plain-English `auditShopSeoHealth`, desktop/mobile `buildSerpPreview`, branded 1200×630 `buildDynamicOgCardSvg`, and `zeroResultSearchOpportunities` (`seoCoach.ts`).
