# The product page is made of parts (22 December 2026)

Stage two of "change it from the inside", the owner's pick A: photos and buying stay together, sections go anywhere around
them.

- **One list.** `productPage.sections` (and each `productPage~<id>` with sections of its own) holds four built-in parts beside
  the owner's sections: `ProductMainSection` (`pdp-main`, "Photos and buying"), `ProductRelatedSection` (`pdp-related`, "You may
  also like"), `ProductReviewsSection` (`pdp-reviews`) and `ProductRecentSection` (`pdp-recent`). Types, ids, names and rules:
  `features/site/pageParts.ts`. `productPageSections` adds a part that is missing where the page always had it, so a design saved
  before this draws the same; design format 2 writes them into the list. There is one of each. The main one never moves, hides or goes; the
  others move and hide (`partLocks` in `canvasTools.ts`, `partGuard` in `StudioEditor.tsx`, the locks in `StudioOutline.tsx`).
- **Older switches.** `showRelatedProducts` is retired: read once to hide the part that took its place. Its key stays in the
  Gallery starter (`RETIRED_KEYS`, `themeCheck.ts`), because taking it out would offer every Gallery shop an empty update.
  `showRecentlyViewed` is the shop page's row now. `clearOldHides` takes an old "hidden everywhere" off a part that is shown again.
- **Pieces.** "Photos and buying" opens on four layouts and "Pieces, in order" (`StudioProductPart.tsx`; data and moves in
  `productPieces.ts`). The data is still `productInfoBlocks`. Pieces only some products have (a set, extras, gift card,
  back-in-stock) sit in "Only on some products" and travel with Add to bag. "Size guide" and "When it ships" in Add a piece
  switch on the setting the shop already has. A new built-in piece needs a name in `NAMES` and an entry in `PIECE_SETTINGS`.
- **A piece's settings** come from `PIECE_SETTINGS`: `first` shows at once (short names in `pieceTabs.ts` `SHORT`), `more` is a
  pattern over the Style keys. Its words are the Text & labels entries the page shows in that piece, kept while it is open. A piece only some
  products have lists its own words by name (`words`), since the product being previewed often does not show it.
- **Layouts** write `productContentPosition` and `productImageLayout` (`layoutSettings`). "Big photo on top" is
  `productContentPosition: "below"` (`photosOnTop` in `productPageStyle.ts`). A design with its own arrangement (Magazine) shows none as picked.
- **On the page** pieces carry `data-fm-block`, parts `data-page-part`. A picked piece has a solid outline and its part a dashed
  one; a part taller than the screen scrolls to its top (`reveal` in `previewBridge.ts`).
- **Which products use this page** is one quiet row (`StudioTemplateCard.tsx`) that opens to the template tools.
- Tests: `pageParts.test.ts`, `productPieces.test.ts`, `StudioProductPart.test.tsx`, and in `studio-e2e.mjs` the checks named
  "Photos and buying", "a piece clicked on the page" and "sections go below, between and above".
