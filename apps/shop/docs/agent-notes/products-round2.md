# Products, round two (3 December 2026)

Plan: https://claude.ai/artifact/RY6a8Hz6V1qy5XpqrEQU8d (18 steps, all recommended picks approved by Julian).

## Step 1: product kinds from Shopify's Standard Product Taxonomy

- The list is Shopify's open taxonomy (https://github.com/Shopify/product-taxonomy, MIT licence), release `2026-11`.
  `scripts/build-product-kinds.mjs` turns it into `public/product-kinds/kinds.en.json` (`{ version, kinds: [[id, name]] }`,
  64,292 rows, one per line). A kind's parent is its id without the last `-part`. The file is committed; builds never
  download it. Moving to a newer release: change `VERSION`, run the script, and map any vanished id.
- `src/shared/productKinds.ts` (pure, generated copy in `functions/shared/`): `TYPE_KINDS` (the hand-picked starting kind
  for each of our ~100 product types; `productKinds.test.ts` checks every path against the real file), `GROUP_KINDS`,
  `startingKind`, `kindIndex`/`kindPath`, `searchKinds` (leaf words first, `within` favours the type's corner, plural
  fold, hyphens joined, a small `SAME_AS` list of everyday words like tee and jumper), `suggestKind`, `broaderKind`,
  `cleanStandardKind`.
- Saved on a product as `standardKind: { id, path, auto? }`. `auto: true` = the editor's own suggestion; it follows the
  type and name until the owner picks one. `withStandardKind` (admin `ProductKindField.tsx`) fills it on every editor
  save, so new and re-saved products always have one. Our product types are unchanged and still drive shipping, words,
  facts and tax.
- UI: Product kind row in the Product type card (`ProductKindRow`), picker window `KindPicker` (search, walk one level,
  "None of these" = broader kind, "Use the suggestion" goes back to `auto`). The list loads once in the background.
- Fixed at the source: a search box inside a form card lost its magnifier room (`shared/admin-look/pressroom.css`), which
  also fixes the product type picker.

## Step 2: ready-made details for each kind
- `scripts/build-product-kinds.mjs` `compactDetails` writes `public/product-kinds/details/<top kind>.en.json` (26 files):
  `kinds` lists a kind's detail handles only where they differ from its parent's; `details` holds each handle's name and
  values as `[value handle without the "<detail>__" prefix, name]`. Committed, like `kinds.en.json`.
- `src/shared/productDetails.ts` (pure, generated copy in `functions/shared/`): `detailsForKind` (walks up), `orderDetails`
  (`MAIN_DETAILS` first, the rest A to Z, shown under "More details"), `matchValue` (name, bracket short form "M", handle,
  the shop's own name, grey/gray), `detailFromChoices`, `productDetails` (owner's set + details that follow an option:
  `FOLLOWS` maps colour, size, material, fabric, pattern to option names), `cleanKindDetails`, `cleanDetailNames`,
  `valueLabel`, `spelled` (Colour and Grey outside the US; the list is US English).
- Saved on a product: `kindDetails: { handle: string[] }`, only what the owner set (a value handle, or `~Own words`). A
  detail the owner sets stops following the option; "Follow your choices again" deletes it. An empty array means "none"
  and stays. `withStandardKind` tidies it on every save. Details that follow options are never stored: read them with
  `productDetails`, so filters and Google (step 3) see the same answer as the editor.
- Shop-wide value names: `settings/productDetails` `{ names: { "color__navy": "Ink" } }` (public read like every settings
  doc, admin write; `adminApi.getDetailNames` / `saveDetailNames`). Edited in the card's "Use your own names for these
  values" window.
- UI: `KindDetailsCard.tsx`, after the type facts card, for non-book, non-gift-card products with a kind other than
  Uncategorized. Loads only the product's top-kind file, once per visit.

## Step 3: filters, search and Google from the details
- Saved on a product at every editor save: `kindFacets: { handle: { name, values: [[value handle or "~", label]] } }`
  (`withKindFacets` in `KindDetailsCard.tsx`, from shared `kindFacets`): only details the owner set, with the shown name
  and labels (shop names and Canadian spelling applied). Books and gift cards get `{}`; when the kind's file hasn't loaded
  the old value stays. Details that follow options aren't copied: the option filters already cover them.
- Renaming values (`saveNames`) rewrites only `kindFacets` on products whose labels change (`adminApi.relabelProductDetails`,
  batches of 400, shared `relabelFacets`), so the shop shows new names without re-saving products.
- Shop: `CatalogControls.tsx` `facetsOf` turns `kindFacets` into filter rows. A detail whose handle is an option filter
  key (colour, material…) joins that row; others are `d-<handle>` rows, A to Z, at most `MAX_DETAIL_FILTERS` (6), shown
  when two or more values are on screen. `matchesOptions` applies a product's details to every combination.
  `bookSearch.ts` counts detail labels like tags.
- Google: `public/product-kinds/google.json` (builder `compactGoogle`, from the release's
  `integrations.all_mappings.en.json`: `map` = kind id → Google category id where it differs from the parent).
  `scripts/generate-sitemap.mjs` passes `kindCategory: kindCategoryFrom(file)` to `merchantFeedItems`; the kind's Google
  category wins over the type's `googleCategory`, books keep their format rule. `detailAttributes` adds colour (when no
  option gives one), material/fabric, `g:pattern`, gender (target-gender) and age group (`AGE_FROM_DETAIL`); the owner's
  Google gender and age boxes still win. The social CSV has a `pattern` column.
- Fixture: the tees in `a11yFixture/books.ts` carry a fabric (Cotton, Fleece); `a11y-fixture.html?books=goods&path=/collections/all&design={"showCatalogControls":true}` shows the Fabric row.

## Step 4: tax follows the kind
- `src/shared/taxByKind.ts`: `KIND_TAX_GROUPS` (kind id → group, longest match; every id checked against the kinds file in
  `taxByKindGroups.test.ts`), `kindTaxGroup` (also clothing and shoes whose `age-group` facet is a children's age),
  `taxGroupOf` (owner's `taxGroup` on the product: a group or `"none"`, then the type's group, then the kind's) and
  `productTaxGroup` on top of it, so checkout and the server (`functions/index.js` via `functions/shared/taxByKind.js`)
  agree. The kind only fills a gap: no product leaves a group its type gave it, and a shop with no group rate is
  taxed as before.
- Editor: `TaxGroupField.tsx` under the price figures while Charge tax is on (not gift cards); first line follows the
  product, last is "Always the standard rate".
- Settings › Taxes: "What's in each tax group" card (`GROUP_KINDS_WORDS`, types from `PRODUCT_TYPES`), styles in `taxes.css`.

## Step 5: sort out the products you already have
- `KindReviewDialog.tsx`: `kindsToCheck(books)` = products that aren't examples, gift cards or books (printed or e-book)
  whose `standardKind` is missing or still `auto`. The dialog lists each with its suggested kind (`effectiveKind`), a
  Change button opens `KindPicker`, and Confirm saves `{ standardKind: { id, path } }` (no `auto`) for every row through
  the catalog's `savePatches`, so confirmed rows leave the list.
- `BookCatalog.tsx` shows a one-line nudge with "Check kinds" while any are waiting; styles `.kr-*` in `books.css`.

## Step 6: edit in a table
- `tableEdit.ts` (pure, `tableEdit.test.ts`): `tableRows` (one row per product, one per made combination; gift cards,
  box sets and examples left out; per-size figures sit on the combination rows; stockroom-counted and untracked stock is
  read-only; Live is offered only when the product's type needs no check, `approvalTypeOf`), `realEdits` (a box typed
  back to its saved value isn't a change), `tableProblems`, `planTableSave` (product fields → `updateBook` patches, the
  whole `variants` array for combination price/sale/weight so `keepLiveStock` keeps live stock; stock → `adjustStock`
  `set` with `expected`, reason Count correction) and `undoEdits` (Undo = the same plan run with the old values).
- Category cell = the main (first) category; changing it replaces only that one.
- `ProductTable.tsx` renders it; BookCatalog's List / Edit in a table switch asks before leaving with unsaved boxes.
  Styles `.pt-*` in `books.css` (changed box `--rp-warning-tint`).

## Step 7: more bulk actions
- `bulkChanges.ts` (pure, `bulkChanges.test.ts`): `planStatus` (publish skips types that need our check and products
  with no price), `planPrices` (on `bulkPricing.planPriceChange`), `planShipping` (`shippingProfileId`), `undoPlan`
  (each patched key's old value) and `willChange`. Every plan is `{ changes: { id, title, from, to, patch }, skipped }`.
- `BulkChangeDialog.tsx` previews any plan ("N products will change", before → after, "N left out" with reasons).
- BookCatalog bulk bar: Publish, Set as draft, Change price, Put on sale, then a ⋯ menu with End sale, Shipping rate and
  Archive. All go through `runBulk` (writes via `savePatches` → `updateBook`), which leaves an Undo strip for the last one.
  Collections and tags join the bar in steps 9 and 11.

## Step 8: quick changes right in the list
- `QuickEditDialog.tsx`: price and stock (− / +, 44px) for one product, built on `tableRows([book])` and saved by
  `tableSave.ts` `writeTableEdits` (moved out of ProductTable, shared by both). Opened from the list's price and stock
  cells (`.bk-quick` buttons, desktop) and the row ⋯ menu "Change price or stock" (phone, where those columns hide).
  Gift cards, box sets and examples aren't offered (`tableProducts`).

## Step 9: Collections (3 December 2026)

- Extra groups beside the categories (plan pick A: the category stays the main home, address and breadcrumb). Saved in
  `settings/website.collections` (shape `ShopCollection` in `features/site/categoryMembership.mjs`, cleaned by
  `shopCollections`). Only `adminApi.changeCollections` writes it, in a transaction that reads the live list first;
  `updateSettings` drops `collections` like `bookFields`. No rules change (settings is admin-written already).
- Shop page: `/collections/<slug>` tries the categories first, then a shown collection (`collectionForSlug`), drawn as a
  pseudo-category (`collectionAsCategory`: `imageUrl`, `seoTitle`, `seoDescription`, `collection.productIds`).
  `bookInCategory` matches a collection by product id only. The grid keeps the owner's order by giving each product its
  place as `sortOrder` (so "Featured" follows it). SEO title and description prefer the collection's search words.
- Sitemap lists shown collections holding a live product, after the categories. Prerender follows the sitemap.
- Admin: `CollectionsPage.tsx` (list, empty state with three starting names, editor with details, picture via Studio's
  `ImageUploadButton`, products with drag plus up/down/remove, "On your website" toggle and address, search words with a
  Google preview, delete). Rules in `admin/collections.ts` (an address never clashes with a category, an old category
  name or `all`). Product editor › Categories & tags has Collections chips (`ProductCollections.tsx`, saves at once,
  only after the product's first save). Bulk bar › More › Add to collection (`AddToCollectionDialog.tsx`, "Other: a new
  collection" makes one). Menu: `collections` after `catalog` in every menu with it.
- Fixture: `admin-fixture.html?page=collections` (two samples), `&collections=empty`. Storefront check:
  `a11y-fixture.html?path=/collections/staff-picks&settings={"collections":[…]}`.

## Step 10: Self-filling collections (3 December 2026)

- A collection with `rules` (`{ match: "all" | "any", conditions: [{ field, value? }], sort }`) fills itself; its
  `productIds` are kept but ignored while rules are on. Rules live in `features/site/collectionRules.ts` (TypeScript: they
  need the shop's price, sale and stock helpers). Fields: onSale (any size on sale counts), newWithin (days, from
  `createdAt`), priceUnder/priceOver (the card price, `displayPrice`), inStock (`quickAddChoice`, backorders count),
  category (by name, a parent holds its sub-categories), tag (case-blind, `book.tags`). Sorts: newest, price both ways,
  name. `cleanRules` drops unusable conditions; broken rules match nothing (never everything).
- `categoryMembership.mjs` keeps `rules` raw and answers a rules collection only through `collection.has`, which the shop
  page attaches (`collectionCategoryFor`); `orderCollection` picks the owner's order or the rule's sort. The sitemap
  (plain JS, no price helpers) lists a shown self-filling collection without checking it has products.
- Admin: "How books get in" (I pick them / Automatically) on the collection page; `CollectionRulesCard.tsx` with every
  rule or any one, order, rules (category picker has "Other: type its name", tags suggest the shop's own), and a live
  "N match now" list (published products only, as on the shop). The list shows "Automatic: on sale or under $20".
  Product editor chips and Add to collection offer hand-picked collections only.

## Step 11: Tags (3 December 2026)

Tags are private words on a product (`book.tags`); shoppers never see them (search still reads them, as before).
- `src/shared/discountCovers.ts` is the one rule for which products a discount reaches (`discountCovers(discount, id, book)`,
  `tagKey`, `coversByTag`): products, categories, and now `appliesTo: "tags"` with `selectedTags` (case and spaces don't
  matter). discountMath, localFulfillment, checkoutFulfillment, taxByKind and Checkout.tsx all use it, so shop and server
  agree. A tag discount with nothing tagged in the bag throws the products codes (`products`, `bogo_products`,
  `tiered_products`), so checkout shows `coErrProducts`. `discountedLineValues` now takes `bookOf(id)` (the catalog
  record), not `categoriesOf`. The discount record schema has `selectedTags` (optional); the server's discount payloads
  and `saveDiscount` carry it. `discountMath.property.test.ts` includes tag targeting.
- `admin/productTags.ts`: `cleanTags`, `shopTags` (with counts), `hasTag`, `withTag`, `withoutTag`, `tagsOf`.
- Products list: a Tag select at the end of the views row filters the list; bulk bar › More › Add a tag / Remove a tag
  (`planTag` in bulkChanges.ts, through BulkChangeDialog's preview and Undo).
- Discounts: Applies to › "Books with a tag" (`w`), ticks for every tag in use with counts, plus an "Other tag" box.
- Book editor: tags dedupe case-blind and suggest the shop's tags; the help line says they are private.
- Admin fixture: `&tags=1` gives sample tags.

## Step 12: Goes well with (3 December 2026)

- Same data as before (`relatedBookIds`, up to four, an empty list means none on purpose). The editor card is now
  "Goes well with" ("Choose for me: same collection, then same category" / "I'll pick them").
- Filled by itself when nothing is picked: `recommendedBooks(book, catalog, limit, collections)` puts products sharing a
  hand-picked collection first (the collection's order), then the same category, then the rest. `relatedRow` passes
  `collections` (BookDetail reads `shopCollections(settings.collections)`). Self-filling collections don't count.
- The bag's suggestion card (`dailyBagSuggestion`) prefers `bagGoesWellWith(bagIds, bookOf, collections)`: the bag
  products' picks, else their collection mates; then the old same-category rule. Still one product a day.
- One-tap add on the product page's row follows the shop grid's switch (`showQuickAdd`, Studio label says so): "Add to
  bag" for a simple product in stock, "Choose options" (link) when it needs a choice. Same classes and words as the grid.

## Step 13: Launch day (3 December 2026)

- `book.launchAt` (ISO text, optional) on a `comingSoon` product. `src/shared/launchDay.ts` is the one rule
  (`launchTimeOf`, `launchArrived`, `stillComingSoon`, `launchCountdown`, `nextLaunch`); `comingSoonActive` and the
  server's `purchaseProblem` both use `stillComingSoon`, so the product sells from the launch moment even before the
  sweep flips it.
- The flip runs inside `backInStockSweep` (no new schedule job): `launchDueBooks(db)` sets `comingSoon: false` and
  `launchedAt` on books whose launch arrived. That write fires `onBookRestocked`, which sends the Notify me sign-ups
  their "Out now" email (the existing coming-soon sign-up is the email box; no second list).
- Product page: extra `pdp-launch-countdown` ("Out in 2d 4h 10m", Studio switch `showPdpLaunchCountdown`, words in
  Text & labels with French twins). It ticks each second and re-renders the page at launch.
- Book editor › Coming soon: "Launch time (optional)" in the shop's time (`torontoLocalToIso`), must be ahead.
- Studio › Countdown section: "Count down to" › "A product's launch time" with a product picker (blank = the next
  launch); a blank button link opens that product.

## Step 14: Limit per order (3 December 2026)

- `maxPerOrder` (whole number ≥ 1, blank = none) on a product (all sizes together) and on a size (`variants[].maxPerOrder`).
  `src/shared/orderLimit.ts` is the one rule: `limitValue`, `productLimitOf`, `sizeLimitOf`, `lineLimitOf`,
  `orderLimitProblem(lines, bookOf)` (lines of the same product and size add up) and `limitRoom(others, line)`.
- Server: `priceOrder` refuses an order over a limit with 400 `order_limit` and a plain message ("You can buy up to 2 of
  "Tee (S)" in one order…"), shown at checkout through `coServerRefused`. Payment links the owner makes and stockist
  orders skip it (the owner's call).
- Bag (`CartContext.tsx`): lines carry `productLimit` / `sizeLimit`; `lineCap` folds the room under them into every add and
  quantity change; `repriceCart` refreshes them from the catalog and trims a saved bag (earlier lines first, a line with
  no room left is removed and named).
- Product page: extra `pdp-order-limit` ("Limit 2 per order", "… · the most is in your bag"; on by default, Studio switch
  `showPdpOrderLimit`, region `productOrderLimit`); the quantity stepper stops at the room left.
- Editor: Stock › Limit per order, and each size's card › Limit per order.

## Step 15: A report for each product (3 December 2026)

- `admin/productReport.ts` (pure): `isCountedSale` (paid or partly refunded; never `isTest`, `sandboxPayment`, `practice`,
  `practiceOrder`), `productReport(book, orders, traffic, { days, now })` (views and adds from the daily
  `analytics/<date>` `bookViews` / `bookAdds` maps keyed by `analyticsKey(id)`, null when no day was recorded; sold,
  money and orders from the lines; sizes by `variantId`; days since the last sale) and `notSoldIn(books, orders)` (live,
  not Coming soon, not a sample, older than the window, no counted sale in it; longest wait first).
- `ProductReportCard.tsx`: "How it's doing" part at the end of a saved product's page (four figures plus a sizes table,
  with loading and error states). `reportData()` reads all orders and the window's traffic once per five minutes for
  the session, shared with the Products page.
- Products page: a "Not sold in 90 days" view beside All / Needs attention; each row says "Last sale N days ago" or
  "Never sold".

## Step 16: Running low, size by size (3 December 2026)

- `src/shared/lowStock.ts` (generated copy in `functions/shared/`): `ownLowPoint(book)` reads the product's own
  `lowStockAt` (whole number ≥ 0, blank = none) and `lowLineFor(book, shopLine)` gives the point that applies. The
  shop's line is still Inventory › "Low-stock at or below" (`lowStockThreshold`, default 5).
- Everything checks each size on its own against it: `stockInfo` (catalog list, "2 running low · 21 in all" when a size
  is low but the total isn't), `buildInventory`'s status, the editor's badges and VariantGrid, the server's
  `lowStockRows` (the 8am email, which already had its own switch in Notifications), and the new `runningLow(books,
  line)` in inventoryInsights.ts (same rows as the email; `lowStock.test.ts` pins that).
- Alerts: `lowStockAlert(rows)` ("3 items are running low (1 sold out)", first three named, action `stock` → Products).
  The Dashboard reads the products for it at most every 15 minutes (`readLow`), alongside its other alert inputs.
- Editor: Stock › Running low at (shown while stock is tracked).

## Step 17: Every starter shows it (3 December 2026)

- Sample data only (starters stay design-only): `StarterSampleProduct.details` (`{ Room: "Kitchen" }`, `{ Fit: "Relaxed" }`,
  `{ Origin: … }`, `{ Occasion: … }`, `{ "Good for": … }`) becomes `kindFacets` in `starterSampleBooks`, so the filter panel
  shows a detail row. Handles are never option filter keys, so the row is a `d-` row.
- `starterSampleBooks(preset, now)` picks one launch (`comingSoon` + `launchAt` nine days ahead of `now`) and one
  `maxPerOrder: 2` from the products in stock, plain ones first, never the first product (most screens open it).
- `starterSampleCollections(books)`: "New in" (first four) and "Gift ideas" (four cheapest buyable), slugs `new-in` and
  `gift-ideas`. The demo shop (`demoShop.ts` → `main.ts` settings) and Studio's starter preview (sample mode only) pass
  them as `settings.collections`. The collection banner carries `data-collection-page="<id>"`.
- Screen list: `collection`, `detail-filter`, `goes-well-with`, `launch`, `order-limit` (specials `product-launch` and
  `product-limit` in `starter-check.mjs`), all in `EVERY_STARTER_SCREENS`. Test: `sampleShopFeatures.test.ts`.
- Fixes the walk found: the countdown now shows where the stock line is off (Larder, `launchShown` in BookDetail); a
  coming-soon dot uses the accent; the related row's text quick-add lost its mismatched aria-label (like the grid's);
  the sold-out/coming-soon tag picks white or ink when the button words are too faint on the accent (Workshop).

## Step 18: Control room, Help and What's new (3 December 2026)

- Table saves leave a History line: `writeTableEdits(books, rows, edits, from)` records `table_edit` ("Changed 3 products in
  the table.") or `quick_edit` (QuickEditDialog) in `audit-log` once per save that changed something.
- Control room (root `control-room/shopFeatures.js`): `productsRound2Summary(products, website, history, now)` on a live
  shop's record (kinds and owner-picked kinds, collections with self-filling, hidden and empty, tags, hand-picked Goes
  well with, launches ahead and passed, limits, own low points, table and quick saves), and `productFeatures` across
  shops (`GET /api/control/product-features`, Shops › Shop types › Product features).
- Help (root `help/articles.js`): product-kinds, edit-in-a-table, collections, product-tags, goes-well-with, launch-day,
  order-limit, product-report, running-low. Every step of the round has its own What's new note (23 to 28 today).

## Products page layout, option B (4 December 2026)

Julian found the Products page messy (thread "Redesign the Products page", options canvas
https://claude.ai/artifact/T4UJMA1HtkBvBk924ZiVJo) and picked option B. `BookCatalog.tsx`: five tiles
(`.bk-filter-tiles`: All, On sale online, Running low, Sold out, To tidy up) ARE the filters and their counts come from
`catalogFilterCounts`, so a tile's number always equals the rows it shows. The rarer filters (Published, Drafts, No photos,
Not sold in 90 days) are one `ActionMenu` with `text="Filter"`; Tag stays a select beside it. Add several, Import and Count
stock are an `ActionMenu text="More"` beside Add. The kinds and no-photo notes left the page: their counts sit in the To
tidy up tile and Check kinds shows when that tile is picked. `ActionMenu` gained `text` (a pill trigger), `pressed`, and
per-row `hint` / `checked` (menuitemradio). Phone: the tiles become one row that scrolls sideways. `.bk-tiles` is shared
with the stockroom money pages, so the new rules are scoped to `.bk-filter-tiles`.
