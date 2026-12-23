# The header and menu are one part (22 December 2026)

Stage two of "change it from the inside", the owner's pick A: the layout decides where things go, the owner picks what is in it.

- **One header on every page.** `StoreHeader.tsx` used to draw two versions (home, shop and category pages; everything else). Now
  every page draws the shop pages' version from `pageContext`: the design it reads is `layerDesign(design, design.storefront)`
  (`headerLook`). Home, shop and category pages still pass `shop`, only to pick a category in place and to sit over the first picture.
  Pages must hand it `settings` (social icons, the shop's name).
- **Studio.** "Header and menu" under "On every page", or a click on the header, opens `StudioHeaderPart.tsx`. What it shows and writes
  is pure and lives in `headerPanel.ts`: six layouts (`HEADER_TILES`, `pickHeaderTile`), the pieces (`headerPieces`, `togglePiece`,
  `addablePieces`) and the menu (`menuRows`, `nameLink`, `removeLink`, `reorderLinks`, `addableLinks`, `addOwnLink`).
  Every write is for all pages. The announcement is a piece here, so the page's own list leaves it out.
- **Layouts.** The tiles stand for `headerLayout` values; the two search-box layouts (`market`, `shelf`) read as "Two rows" and "One bar",
  and picking another tile keeps their box (`headerSearch`). `placed()` puts the logo and the links where the drawing shows them.
- **The menu is one list** once the owner changes it (`navOneList`, root only): the Shop link, categories, pages and their own links share
  `navOrder` (`shop`, `cat:`, `page:`, `menu:` keys). `navLinkOverrides` holds another word for a link, or hidden, so a category or page is
  never renamed by its link. Until the first change the header draws exactly as before; `arrangedNav` writes that first list. Anything
  else that writes an order (Pages, Shop categories) goes through `intoWholeOrder`. Read the menu only through `headerNav` (`navItems.ts`).
- **Search** is a word, an icon or a box (`headerSearchLook`, `headerPieces.ts`). `SEARCH_BOX_CSS` comes after the layouts' own CSS and must
  never match `market` or `shelf` (`headerPieces.test.ts`): it once hid Larder's and Expedition's search box.
- **Category bar on "Auto"** measured its row instead of its links, so it always took its own row; `naturalRowWidth` fixes that.
- Tests: `headerPanel.test.ts`, `navOneList.test.ts`, `headerPieces.test.ts`, `storeChrome.parity.test.tsx`, and the "Header and menu" checks
  in `studio-e2e.mjs`.
