# A starter before the first product

- `standInProducts.ts`: while a shop has fewer than four products of its own, the designer adds the starter's samples (`sample: true`) to `stageBooks`. Edit mode only: never saved, and "See it as a shopper", View website, the Publish picture and the check before publishing get the real `books`. One sample leaves per product added. None for a services shop, a website without a starter, or beside the Products page's examples (`isExample`).
- Page side: `SAMPLE_PRODUCTS` tells `previewBridge.ts` which slugs are samples; it marks them (`data-studio-sample`) and a click carries `sampleAt`. A tile or button with the owner's own words that only links to a sample stays theirs to edit (`showsSample`).
- `StudioAddHere.tsx` is the window (a sheet on phones). It saves like `overview/QuickFirstProduct.tsx`. A click beside it closes it only while nothing is typed.
- `withProductsOnHome` decides on the shop's own products only, and now also rescues a row of hand-picked samples (`productSource: "manual"`), which used to stay empty for every shop that wasn't the sample shop.
- `fittedColumns`: a row with one to three products shares the width (Style › Product cards › Grid, `fitFewProducts`). On the shop page only when nothing is filtered away.
- Empty shop page: `catalogSoon` and `catalogSoonLine`, only with no filter on and no loading error.
- Notes for the owner on the page use `useDesigning()`, so the shopper view hides them.
- Control room switch: `starterproducts`.
- Try it: `/studio-fixture.html?starter=starter-denim&sells=clothing&empty=1` (`own=1..3` adds products). Checks: `standInProducts.test.ts`, and "a new shop's samples" in `scripts/studio-e2e.mjs`.
