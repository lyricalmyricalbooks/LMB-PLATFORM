# Maker pages (improvements plan, item 27)

A private page for each author or maker: what sold this year, what the shop owes them, what it paid. Off for everyone until the
owner opens one in Bookkeeping › Shares and royalties (`stockroom/MakerPagesCard.tsx`).

- **Link:** `/track?maker=<48 hex>` (`features/site/MakerPage.tsx`; /track is already kept out of search and caches). Words:
  Text & labels › Order tracking, `maker*`.
- **Storage:** `makerPages/{token}` `{ key, name, payday, createdAt }`. No rule opens it; only `functions/makerPages.js` reads or
  writes it, and only the owner can open, change or close one. A new link ends the old one.
- **Figures:** `stockroom/makerView.ts`, on the stockroom's own settle-up rules, so the page agrees with the admin. The server runs
  a bundled copy, `functions/makerRules.js`: run `node scripts/build-maker-rules.mjs` after changing either (a test checks it).
- **Matching:** by the author name on the product, ignoring capitals and spacing, and only products with a share set.
- **Safety:** read-only, that maker's products only, never buyers or costs. When records are missing or need the owner's look, the
  page says "we're checking" instead of an amount.
- A shop with two makers of the same name would show them on one page.
