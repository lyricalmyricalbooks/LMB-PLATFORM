# Bring your old shop over (23 December 2026)

One path replaces the seven places in Settings › Move your shop. Setup's products card, a services shop's first page and
Settings › Move your shop all open `src/app/admin/move/MovePath.tsx`.

- **Steps:** where → found → files (exact clicks per old shop) → "Is this right?" for the owner's own list → running → done.
- **Naming old shops:** Julian chose to name Shopify, Squarespace, Etsy and Wix here, in words only (`move/oldShops.ts`). Nowhere else.
- **Reading:** `readOld.ts` asks the server (`functions/moving/`, `services/moving/`) in parts. `sortFiles.ts` tells a file by
  what is in it, never by its name. `stockFile.ts` holds counts from a stock download and never adds a product.
- **Running:** `runMove.ts` runs each part in `runParts.ts` and writes down what it made before the next batch
  (`moveStore.ts`, this browser's own database). Ids come from `moveIds.ts`, so carrying on after a reload or pressing
  Try again never brings anything twice. `resume.ts` is the only piece the admin loads on every visit.
- **Rules kept:** an open shop's new products wait as drafts; past orders are history only; newsletter people join only
  after the owner ticks the box; gift cards go through the server; what the owner wrote already always wins.
- **Take it all back** (`takeBack.ts`) removes only what this move made. Products someone bought and notes changed since stay.
- **Check it:** `pnpm run test:move` walks both ways on a made-up shop (`scripts/oldShopSample.mjs`). By hand:
  `admin-fixture.html?page=overview&setup=new` with `&kind=services`, `&open=1`, `&slow=<ms>` or `&fail=Title|Title`.
- **Not read:** upcoming appointments, passwords, and anything behind a sign-in at the old shop.
