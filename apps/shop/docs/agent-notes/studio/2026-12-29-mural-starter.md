# Mural (sample shop Ordway): one wall of products, and the choices it added to the designer (29 December 2026)

The owner saw six starters redrawn as pictures, picked "The wall" (drawn as a new Warehouse) to try first, and then asked for
it to be **a starter of its own, with nothing taken out of the designer**. So Warehouse (`starter-warehouse`) is untouched, Mural
is `starter-mural` (recipe `studio/starterMaker/ordway.ts`), and it waits in `AWAITING_YES` until it is switched on in the control room.

The idea is in how the page is BUILT, not in what the sample shop sells: photos fill the page from edge to edge in cells that
share their lines, the first product is four times the size, the shop's words are one of the cells, and the categories and one
choice sit in one joined row above. Tried with homeware, food, framed prints, books without photos and ordinary photographs.

## What is new in the designer (all of them extra choices, every default as before)
- **A products part › One big wall** (`gridStyle: "wall"`): `firstLarge`, `wordsAfter`, `showBar`, `showPick`, `pickName`. It counts
  as the page's opening for the "make it yours" steps, and `demoShop/ownShop.ts` puts a visitor's own line in its words.
- **Shop page › Wall** (`shopPageLayout: "wall"`): `shopWallLarge/Words/WordsAfter`. Size, lines and colours are shared by every wall:
  `wallCellHeight`, `wallLineWidth`, `wallLargeColor`, `wallWordsColor`.
- **Filter bar › Joined row** (`shopFilterBarLook: "joined"`), with one choice to pick at its end (`shopFilterBarPick`, `…PickName`).
  The choice goes away by itself when the shop's products have none.
- **Product page › Panels** (`pdpLayout: "panels"`): the photo between the name and the price, the choices and the button in one row.
- **"Goes with" › Wall** (`relatedLook`, `relatedLimit`).
- **Footer › name at the very bottom** (`footerNameLast`), **header line colour** (`headerLineColor`), and the font Saira Extra Condensed.

## Where things are
- `features/site/wallLayout.ts` works out the cells (pure, tested); `ProductWall.tsx` draws them; CSS `.fm-wall*` in
  `styles/page-parts.css`. Lines are the gap between cells showing the wall's own background, so no line is ever doubled.
- The words' size follows the longest word (`--wall-word`), so a long word is drawn smaller and never cut.
- A category with no products is left out of the wall's row on a page; the shop page keeps it, as its other bars do.
- `sectionRender.tsx` marks the first two parts as near the top (`__nearTop`), not only the second: a page that opens with
  products loads its first photo straight away.

## Rules from the owner (29 December 2026)
- **A starter is for any shop.** Fill a new design with a second, very different shop and ordinary photos before showing it.
- **The designer only grows.** A new design adds choices beside the old ones. Prove it: list every choice before and after
  (schema, section fields, designs, product layouts); nothing on the old list may be missing.
- **A redrawn starter is a new starter**, off until the owner has tried it, never a change to the one shops know.
- **Every new part is tried in the designer**, by hand and in a check (`studio-e2e.mjs`: "One big wall", "The wall's settings").
