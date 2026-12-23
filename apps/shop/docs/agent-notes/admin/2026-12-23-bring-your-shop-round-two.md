# Bring your old shop over, round two (23 December 2026)

About 110 real public shops were read to find what broke. What changed, on top of `2026-12-23-bring-your-shop.md`:

- **New readers** in `services/moving/` (run `node services/moving/sync.mjs` after an edit): `siteStore.js` (a shop with a
  product address of its own), `pageData.js` (a page that carries its whole product as data), `words.js` (plain words, large
  photos). `oldShop.js` also reads choices with their own prices and several store pages.
- **Each answer** also says `currency` ("" when unknown or mixed) and `of`, how many products there are in all (0 when unknown).
- **Shelves:** `readOldPages` with `shelves: true` keeps pages that only list products apart. `sortShelves` (`move/readOld.ts`)
  makes a collection of one when two or more of its products came, else leaves the page. `NOT_A_PAGE` is in both files; a test compares them.
- **Reading page:** `readOld` tells `onFound` as it goes. `enough()` stops the products but still reads pages and posts; `stop()` gives up.
- **Prices in another currency:** `otherCurrency` and `rateOf` (`move/runParts.ts`), `changedPrice` (`move/moveProducts.ts`). Only the
  old shop's own prices change, never the owner's own spreadsheet, and never without the "Your old prices are in…" card.
- **Left behind:** pages, posts and collections sit in `move.left` under `leftKey`, beside the products' own keys.
- **A bank or payout statement** dropped in is refused by name (`isStatement`), not read as products.
- **Working on it:** `MOVE_ONLY=whole-shop pnpm run test:move` skips the older windows and takes about 40 seconds.
- **Known not to read:** shops that refuse every automatic visit, closed shops, and builders that show nothing without a browser.
