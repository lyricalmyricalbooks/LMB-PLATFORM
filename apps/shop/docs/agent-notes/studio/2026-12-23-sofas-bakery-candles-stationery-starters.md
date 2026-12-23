# The last four starters with real photographs (23 December 2026)

Residence is now Lisgar (sofas), Larder is Marchmount Bread (a bakery), Slow Season is Tarlow (candles and supplies) and
Catalogue is Brunton (stationery). With these, all fourteen starters come from the maker (`starterMaker/recipes.ts`); no
finished starter is written by hand in `themeLibrary.ts`. The standard is in `2026-12-23-starters-with-real-photos.md`.

- Opening photo: `layout` "clear" puts the words on the plain side of one photo; section colours `bgColor`/`textColor`
  give the block under the words on phones, so set them to the photo's own background.
- Photo collage tiles: `joinAbove` drops the space above, so the tiles touch the section over them.
- The first section with a title (banner, photo with dots, category list) carries the page's main heading
  (`sectionRender.tsx` `drawsMainHeading`). A collage counts only when `pageTop` is on.
- Every made starter and every colour version sets the picked choice button (`pdpChipActiveBg`/`Text`) from its words and
  paper; without it the picked size disappeared on dark websites.
- The "Centred" card design keeps names as typed when the title case setting is "None".
- Order in `RECIPES` matters: each starter's frame avoids the ones before it. Adding one at the end moves nothing.
- The Slow Season, Catalogue and Larder Print styles stay for shops already using them (`templateCoverage.test.ts`).
- The opener shows the first offered website in `stageStarters.ts` for what the owner sells.
