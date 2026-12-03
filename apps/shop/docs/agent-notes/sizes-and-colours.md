# Sizes, colours, adding products and Google (3 December 2026)

Plan: https://claude.ai/artifact/AQxUnErQQEjgKx7nvu4Kcj (16 steps, approved by Julian 3 December 2026 with every
recommended pick: 250 combinations, keep 3 choices, photos per colour, a "Not made" switch, one-page editor).

## Step 1: choices as tags, the table follows as you type
- `ProductOptionsEditor.tsx`: each option is a card (`.be-opt`) with a "What it is" pick list (`nameChoices`: the type's
  own choices, then `OPTION_NAMES`, then a saved unknown name, then Other… with a name box committed on blur/Enter) and
  its choices as removable ovals (`.be-ovals`/`.be-oval`; the old `.be-tags` class belongs to product tags). Enter or a
  comma adds (`addValues`, pasted lists split), Backspace on an empty box removes the last, drag or Alt+arrow reorders
  (`moveValue`). A size-list row keeps its tap-on/off sizes plus an "Add your own" box.
- No more "Make the editions": 250 ms after a change that can be saved the editor calls `onApply(options)`.
  `BookEditor.applyOptions` returns false when the owner declines, and the rows go back to the saved options. It asks
  only when the change would drop stock or a plain edition (`gridStock` of the removed rows).
- `carryRenamedPicks` (shared/productOptions.ts): an option renamed where it stands moves each variant's pick to the new
  name, so its price, stock and SKU survive. A removed or swapped option carries nothing.

## Step 2: "Not made" combinations, 250 per product
- `variants[].notMade === true` marks a combination the shop doesn't make. `isMade`, `withoutNotMade`, `valueMade`
  (shared/productOptions.ts); `findVariant`, `picksPossible` and `valueAvailable` skip them, so Studio and admin previews
  agree with the shop. `MAX_VARIANTS` is 250.
- Both catalog paths strip them before shoppers see a product: `publicApi` (`getStorefrontBooks`, `getBook`) and
  `scripts/storefrontDataFile.mjs` (its own `withoutNotMade`, tested equal to the shared one). Cards, filters
  (`optionFiltersIn` also drops a value with no made combination), feeds and SEO therefore never see them.
- Server: `purchaseProblem` (functions/paymentGuards.js) answers "unavailable" for a notMade variant; `linkableEditions`
  (functions/inventoryLink.js) leaves them out of the stockroom link.
- Admin: the grid's "Sold" switch (`VariantGrid.tsx`, `setMade` in variantGridRules.ts) sets stock to 0 when turned off,
  refuses while the stockroom holds stock for it, and asks first when it has stock. `gridSummary` counts them apart
  (`notMade`), and `fillEvery` skips them.

## Step 3: photos per colour
- A photo may carry `choice: "<value>"` (photos[i].choice) for the product's `photoOption` (shared/productOptions.ts:
  Colour or another look-changing option by name, else the first non-size option; a sizes-only product has none).
- `photosForPicks(product, photos, picks)`: once that option is picked and some photos carry the value, the gallery is
  those photos then the untied ones; other colours drop out. No pick, or a value with no photos, keeps every photo.
  `BookDetail` runs it before `galleryPhotos` and goes back to the first photo when the set changes.
- `choicePhoto(product, variant)`: the bag (CartContext) and the gift line (Checkout) use it after `variant.photoUrl`,
  which stays the per-combination override.
- Admin: each photo card shows "Shows which colour" (`SortablePhoto` `choiceOption`/`onChoice`) when the product has a
  photo option with two or more values; a value no longer offered stays listed as "(no longer a choice)".
- The admin fixture's tees (`a11yFixture/books.ts`) have one photo per colour.

## Step 4: owner-picked dots, Studio option style
- `product.swatches[optionName][value] = { color: "#hex" } | { image: url }` (an https or data image; a photo wins).
  shared/productSwatches.ts: `swatchOptionOf` (first option named Colour, Finish, Wood, Glaze, Pattern, Print, Fabric,
  Leather...), `ownSwatch`, `swatchFor` (own, else the name's guess), `withSwatch` (set or clear one value).
  `extractCardSwatches` and the product page dots use `swatchFor`, so a name nothing guesses ("Bone") shows its owner dot.
- Admin: `ChoiceDots.tsx` sits at the foot of the Options card (`ProductOptionsEditor` children): per value a preview,
  a colour picker, a photo pick from the product's photos (saved as the small copy's address) and Reset.
- Studio `pdpSwatchStyle`: "buttons" | "swatches" (colour dots, buttons for the rest) | "dropdown" (one `fm-pdp-select`
  per option, first line Text & labels `pdpOptionChoose`, sold-out values marked with `pdpEditionSoldOut`).

## Step 5: pick rows, sale price and weight per combination

- `VariantGrid.tsx`: a Pick column (ticked set in state, ids only), quick picks "All" and "All <value>" for each choice
  (`variantGridRules.ts` `rowsWith`), and fills that write only the ticked rows when any are ticked (`fillEvery(…, only)`;
  not-made rows are always skipped). Labels say "Price for the 3 picked" or "Price for every row".
- Sale price per combination (`variants[].salePrice`): column and fill shown only while the product's On sale switch is on.
  `promotions.ts` `variantSalePrice` is the one rule: charged while the product's sale is on (inside its dates) when it is
  above 0 and below that combination's price, else the combination's own price. The server (`functions/catalogPrice.js`)
  and the bag (`CartContext` `catalogUnitPrice`) use it; `catalogPrice.test.js` checks both agree. The editor refuses a
  sale price of 0 or at/above the price. Product pages show it as the price only, never struck through: an edition's
  saving is not a 30-day was price (honest pricing rule).
- Weight per combination (`variants[].weight`, same "250 g" string as the product's) in the product's own unit
  (`splitWeight`/`joinWeight`); shipping already read a variant's weight first.
- Layout: the table sits in `.be-vg-table` (compact boxes, no hover tint because rows are inputs). From 768px the Pick
  and first-choice columns are sticky (`left: -4px` and `60px`, because the Colophon table wrap has 4px side padding);
  below that `stackOnPhone` turns each row into a card.

## Step 6: a link per choice, "Only 2 left in M", downloads and imports, control room

- `lib/productHref.ts` `withVariant` / `variantFromSearch`: `?variant=<id>` opens the product page on that combination
  (never a not-made one). `BookDetail` `chooseVariant` writes it with a replace navigation (same path, so no scroll) only
  when the shopper picks; never on page open and never in the Studio preview (`preview=true`).
- Low stock with choices: Text & labels `pdpInStockChoice` "Only {count} left in {choice}" ({choice} is the picked values,
  "L / Bone"); French twin in `frenchCopy.ts`.
- `shopExport.ts`: not-made combinations are left out; a combination's sale price goes out as Variant Price with its regular
  price as Compare At; Variant Image falls back to its colour's photo. `shopMove.ts`: a shop that keeps options gets each
  combination's sale price back (`editionsFor`) and the product is put on sale; a books shop (options dropped) keeps the
  old "came over at the regular price" note.
- Control room, a live shop's features: `control-room/shopFeatures.js` `choicesSummary` (products with choices,
  combinations, not made, own sale prices and weights, photo per colour, own dots, biggest product, how the website shows
  them). It now reads products for every live shop (up to 2000), not only shops with own product details.
- `a11yFixture` tees track stock now (the a11y check uses the books fixture, not goods), and `path=` may carry its own
  search words (`/products/moth-tee?variant=1-L-Bone`).

## Step 7: every shopper page

- Already in place before this plan and checked: card dots (`CardSwatches`), size/colour/scent filters, the bag, checkout
  and order emails name the combination (`variantName`, kept current by step 1's renames), back-in-stock asks per
  combination (`BackInStockForm` keyed on the variant).
- Quick view: photos follow the picked colour (`photosForPicks`), the price is the combination's sale price while on
  sale, "View full details" carries `?variant=`, and the choice buttons/drop-downs get the product page's styles through
  `productPageStyle.ts` `choiceCss(design, scope)` (the product page uses the same function with its own scope and the
  buy card's scheme tint).
- Cards and sorting: `displayPrice.ts` `editionPrices` skips not-made combinations and uses each one's sale price
  (`ignoreSale` gives regular prices).
- Google per choice is step 15.

## Step 8: each starter's own style for choices

- Studio › Style › Edition choices gains `pdpSwatchSize` (24–56 px, default 36) and `pdpSwatchShape` ("" round, "soft",
  "square"). `choiceCss` writes them only when set (an older shop looks the same); the dot and its fill read the shape
  through `--pdp-swatch-radius` (inline style in `OptionPicker.tsx`), so the quick view follows too.
- Every starter's `global` sets `pdpSwatchStyle: "swatches"`, a dot size, and its chip corners, case and outline:
  Warehouse round dots + square uppercase buttons, Larder and Slow Season / Salon / Workshop pills, Catalogue square dots
  and buttons, Aurel and Gallery thin square buttons, Commission soft-square wood dots with 12 px corners.
  `productPageStyle.test.ts` checks all nine. Changing any of these in Studio shows "Changed from <starter>" as usual.

## Step 9: the sample shops show it

- `StarterSampleProduct` (presetContent.ts) gains `swatches` (`{ Colour: { Oat: "#hex" } }` → the product's own dots),
  `choicePhotos` (`{ value: [url…] }`; every url must also be in photo / morePhotos, and gets `choice` and an alt with
  the colour) and `notMade` (variant names, "Navy / XL").
- Data: Warehouse merino crew (Oat / Charcoal / Navy photos, Navy XL not made) and moss knit; Slow Season mug (Sage /
  Oat) and notebook dots; Gallery mug (Oat / Sage); Catalogue reading throw (Ink / Oat); Aurel fold wallet (Sand /
  Cognac) and the arc bag's dots. Colour photos borrow a sister starter's file where the starter had no second colour
  (the Oat mug and throw); `sampleShops.test.ts` checks every colour has photos, every value a dot, every not-made name.
- Each starter got a release in `starterVersions.ts` (steps 8 and 9 change every starter's look signature).

## Step 10: every starter walks the choices

- `starterScreens.ts` gains four screens every starter walks (`EVERY_STARTER_SCREENS`): `colour-photos` (click a
  swatch that isn't pressed), `not-made` (a dashed, struck-through chip), `quick-view-choices` (needs `showQuickView` and
  a card with `data-choices`, set in `MainSite.tsx`) and `bag-sized` (the bag's `.fm-bag-meta` line). `whenSample`
  ("choicePhotos", "notMade", "options") skips a screen when the starter's sample products have none (Salon has no
  product with options). `screensFor` takes the sample products as a fifth argument.
- `scripts/starter-check.mjs`: with `SCREENS=only`, starters not fully checked walk only that list. The not-made page
  opens on a made combination of the not-made colour (`?variant=`). The stability wait skips infinite animations (a
  scrolling announcement bar never "finishes") and gives up after 4 s.
- The sold-out / not-made chip is struck through with a dashed border instead of faded (fading failed contrast).

## Step 11: one-page editor with a jump list

- `bookEditorJump.ts` `editorJumpList(form, { giftCard, parcel, words })` lists the parts in the plan's order with an
  `ok` tick each; `EditorJumpList.tsx` draws it at the top of the side rail ("On this page · n of m"), marks the part in
  view (IntersectionObserver) and jumps by field, folded part or section. Hidden at ≤1100 px, where the parts fold.
- Sizes and colours (options + editions) moved to right after pricing in `BookEditor.tsx`; the last part is now
  "Search and sharing".

## Step 12: search and sharing fill themselves in

- `followAutoSeo(prev, next, field, siteName)` (lib/bookSeo.ts) runs inside the editor's `set` and `handleChange`: after
  an edit to the name, description or a book fact, `metaTitle` / `metaDescription` follow `autoBookSeo` while blank or
  still equal to the previous auto value. Words the owner wrote are never touched (tested).
- `BookSeoPane`: "n / 60" and "n / 160" counters (`.be-count[data-over]` turns `--rp-warning`), Google and sharing
  previews side by side (`.be-previews`), the address shown before the first save, artist links only for books.
- `seoChecks` by kind: two-sentence description (`sentenceCount`), "Say what it's made of" (material) for goods except
  music, plain photo checks; artist checks for books, ISBN for printed books only.

## Step 13: starting photo descriptions

- `admin/photoStartAlt.ts`: `startingAlt(title, choice, view)` ("Linen work shirt in red, from the back"; a colour
  reads lower case unless typed with more capitals), `PHOTO_VIEWS` (Front, Back, Side, Close up, In use; the tile adds
  Other, which focuses the box), `isStartingAlt` (blank, a file name or one written here) and `followPhotoAlts(prev,
  next)`, which the editor runs after every change (`set`, `handleChange`, a photo's colour pick): a following
  description takes the new name and colour and keeps its view. The owner's own words are never replaced.
- Uploads start from `startingAlt(prev.title)` (the file name only while there is no name); the box's placeholder
  shows the suggestion.

## Step 14: old links follow a new address

- `withProductMove(list, from, to)` (features/site/redirects.ts): the old address leads to the new one, older redirects
  to the old address are pointed straight at the new one (no chains), and a redirect claiming the new address is
  dropped. The editor saves it after a live product's slug changed (`adminApi.getRedirects` + `saveRedirects`), with a
  toast either way; the address box says "Once you save, the old address … sends people here." `ConfirmDialog` gained
  `tone="plain"` (a black button) for this safe step.

## Step 15: each size and colour on Google

- `productGroupData` (lib/bookSeo.ts): a non-book product with options gives a ProductGroup (`productGroupID`,
  `variesBy` size/color/material/pattern) with one Product per made combination: `?variant=` link, its sale price while
  the sale is on (`variantSalePrice`, converted with the page's `convert`), stock, its own or its colour's photo.
  BookDetail reads availability from the group's variants.
- `merchantFeed.mjs`: not-made combinations left out, each item's `link` carries `?variant=`, the image falls back to
  the colour's photo, and a combination's own sale price is sent (`variantSalePrice` there mirrors the shared one;
  `merchantFeedChoices.test.ts` compares them).

## Step 16: ready for Google

- The done moment (live, not kept off Google) says "Ready for Google." and lists up to three failing `seoChecks`.
- `needsAttention.ts`: "Missing search words" (`missingSearchWords`: no search summary and under two sentences) and
  "Photos not described".
- Control room: the shop record's features line "Ready for Google: x of y live products…", and Shop types › Ready for
  Google tiles across every live shop (`GET /api/control/products-for-google`, `productsForGoogle` in
  control-room/shopFeatures.js; `googleReadySummary` keeps the shop's rules).
