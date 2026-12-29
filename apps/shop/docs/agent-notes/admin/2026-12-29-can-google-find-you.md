# Can Google find you? (29 December 2026, plan https://claude.ai/artifact/TsLUuRBrvTYVJEGGxRphKq, part 1)

Marketing › SEO, three tiles under the figures, control room switch `searchfind` (needs `onesearch`).

- **Files.** `CanGoogleFind.tsx` draws the tiles and windows; every answer is worked out in `searchFinding.ts` (pure, tested).
  The nightly check is server side: `docs/agent-notes/functions/2026-12-29-pages-google-lists.md`.
- **On Google** counts a page listed at any of its addresses (`/books/` and `/products/`). A page hidden on purpose shows
  even before Google is connected. Never show Google's own state words: add new ones to `whyLeftOut`.
- **Broken links** joins what people asked for (`missed`) with dead links in the shop's own menus and pages. Asked-for counts
  are at most one an hour, so say "at least N times", never visits. Fixes are ordinary redirects, so they also show in
  the Studio's list of old links.
- **Hard to reach** uses `linkReader` (shared with Climb higher). Products are left out in a shop with no collection or
  category. A page gets a one-press "Show in the footer" only when the footer would really show it (`footerTakes`).
- **Deleting a product** (`DeleteProductDialog.tsx`, `deleteProduct.ts`) asks where the old link leads, only for a product
  that was on the website. `afterGone` also re-points older addresses that led to it. The Helper's delete card does the same
  by itself and says so on the card.
- Fixture: `admin-fixture.html?page=search-check&find=clean|loading|busy`.
