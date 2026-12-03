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
