# In stock near you (improvements plan, item 25)

Settings › Google › In stock near you (`#settings/google/near`, `admin/NearbyShelf.tsx`). Off until the owner switches it on;
free; needs Google Shopping connected and a pick-up spot with a street address and hours.

- **Choice:** `settings/website.shelf` `{ on, code, codeDone, locationId }`, written only by `adminApi.setShelf`, read through
  `shelfSettings` (`features/site/merchantFeed.mjs`). A bad code counts as off.
- **File:** `google-local-inventory.xml`, written by `scripts/generate-sitemap.mjs` with the Google file (same ids) and removed when
  off. It holds the shop code, id and in stock / limited / out of stock: never a copy count or price. Only counted items a person could
  pick off a shelf (`shelfWord`): no pre-orders, box sets or digital files.
- **Google's side:** `google/shelf.js` through the `shelf` step. The page asks again on every opening while on, because the Maps
  link (the owner accepts Google's email) and Google's own check take days. Google asks for the check at most every 8 days here,
  and pauses 30 days after five failures.
- The old unused `src/shared/localSeo.ts` was removed; this replaces it.
- Not tried against Google itself: its calls are tested on stand-ins.
