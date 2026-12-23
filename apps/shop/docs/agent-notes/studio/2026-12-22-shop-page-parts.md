# The shop page is made of parts (22 December 2026)

Stage two again, the owner's pick A: the title, the filters and the products stay together, sections go above and below them.

- **One list for the shop page and every category page.** `storefront.sections` holds one built-in part, `ShopMainSection`
  (`shop-main`, "Products", never moved out, hidden or removed), beside the owner's sections. Each of those says where it shows
  (`settings.showOn`: unset = the shop page, `all` = category pages too, `categories` = only there; "Show it on" in its
  settings). `shopPageSections(design, surface, page)` gives a page its sections. A section added while a category page is open
  gets `all`. `collectionPage` keeps its settings but no list: design format 3 moved its sections into the shared one as
  `categories`. A category design of its own (`collectionPage~<id>`) still has its own list, where everything shows.
- **Pieces.** `shopPieces` on `storefront` (`features/site/shopPieces.ts`, normalised by `orderShopPieces`): title, categories,
  filter, cards, more, plus the owner's notes, fold-out notes and lines (`components/ShopNote.tsx`). Filter, cards and Show more
  always travel together, title and categories always sit above them. No list = the page as it always was. `MainSite.tsx`
  `drawShopProducts` draws them and hands them to the section list through `ProductPartsContext`.
- **While the buttons follow the title** the page keeps the arrangement it always had: the filter bar shares the title's row,
  and a category page draws the buttons above the category's name. Anywhere else each gets its own row.
- **One switch each.** Hiding the category buttons, the filter or Show more writes the older setting (`showShopFilterBar` /
  `showCategoryChips`, `showCatalogControls`, `catalogPageSize`), never a second flag. Which buttons were showing is kept in
  the piece (`was`) so the same ones come back.
- **In Studio.** `StudioShopPart.tsx` (model: `shopPagePieces.ts`): four layouts (`shopPageLayout`), Products in a row, Pieces in
  order, Add a piece; Product cards has Photo shape and Name and price (`cardPriceLayout`, new, empty = the card design's own).
  The canvas and the outline work on both parts through `partPieces.ts`. The products can be a very long part, so its bar sits on
  the top edge with "Add a section above" beside "Add a section below".
- Tests: `shopPieces.test.ts`, `shopPagePieces.test.ts`, `MainSite.catalog.test.tsx`, and in `studio-e2e.mjs` the checks named
  "Products on the shop page", "a section goes above the products" and "a category page shares".
