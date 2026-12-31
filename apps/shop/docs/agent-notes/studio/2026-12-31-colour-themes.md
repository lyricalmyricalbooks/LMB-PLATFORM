# Twelve colour themes for every starter (31 December 2026)

Julian: "give me more starter colour themes that shopowners can choose from". Pictures shown, "Add all twelve" chosen.

- `studio/colourThemes.ts` holds the twelve (seven bright pairs, two quiet, three dark). A theme is a set of colours by job, worked out
  for each starter from its own colours, so one theme fits every layout. `starterStyles.ts` adds them after each starter's own styles,
  marked `shared: true`. An id must not match any starter's own style id (`starterVersions.test.ts` would mix them up).
- `studio/recolourSections.ts` recolours what a starter's sections write for themselves. `applyLook` also carries those colours into a
  shop's finished pages when only the colours change (`carrySectionColours`). A colour the owner picked is left alone.
- Words on a picture keep their own colour: the picture doesn't change with the theme.
- Lists show the starter's own styles and keep the shared ones behind "12 more colours" (Look, Make it yours, Online store, the public
  website page, the control room's drawer). Only a style that is on, or a press, opens them.
- Card pictures: computer size only, `public/starters/thumbs/<starter>-<theme>.jpg`, made by `scripts/starter-thumbs.mjs`. CI's
  `--check` skips them, so retake them by hand when a starter's look changes.
- The control room keeps its own list, `COLOUR_THEMES` in `control-room/starterSites.js` and the colours in `shopPicture.js`; tests hold them
  level. French names: `src/demoShop/libraryFrench.ts`.
- To add one: `colourThemes.ts`, those two control room lists, the French name, then the pictures. `themeReadability.test.ts` checks the
  contrast on every starter; `WORDS_ON_PHOTOS=only COLOURS=all node scripts/starter-check.mjs` measures words over photos in all of
  them (about 15 minutes; the automatic check takes one light and one dark theme).

**Known:** some sample pictures have a background painted in (Larder's bread on red, Commission's furniture on grey), so a square
shows in a different colour. It was so in the starters' own other colours too, and goes when a shop adds its own pictures.
