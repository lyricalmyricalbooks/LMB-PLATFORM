# Toolroom, Expedition and Gallery with real photographs (23 December 2026)

Follows `2026-12-23-starters-with-real-photos.md`. Toolroom is Haddon (garden), Expedition is Pellerin (camping) and
Gallery is Osler (photo prints). Old recipes `kilnforth.ts` and `tarnfell.ts` are gone, and so is the hand-made Gallery.

## New choices
- Opening photo `layout` "card": the words on a solid card in the photo's corner (under the photo on phones).
- Category list `design` "names": big names beside one photo that follows the pointer or the keyboard.
- Text columns `photoShape`. Style › Colours › Coloured blocks (`blockColor`, `--block` and `--block-words`): cards on
  photos, tiles with no picture and the names band. Empty means the main accent.

## Careful with
- The accent is also used for words and links, so it must read on the page. Put a pale or loud colour in `blockColor`.
- `secondaryColor` is the soft ground under notices, chosen options and stamps in many places. Never make it loud.
- `pickFrame` avoids frames of recipes before it: removing one can move later starters. Pin a list to one value to hold it.
- The website chat questions (`scripts/siteTasks.mjs`) use their own saved copy of two old websites (`siteTasksShops.json`),
  so redesigning a starter no longer changes that test.
- A page title is in capitals unless the starter sets `pageTitleUppercase: false`.
