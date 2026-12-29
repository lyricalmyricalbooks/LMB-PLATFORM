# Spectrum, Roster, Tableau and Duo: four starters, and the choices they added (29 December 2026)

The owner approved four drawings and asked for each as **a new starter with its own switch**, nothing taken out of the designer,
and every page designed, the bag and the checkout named. Aurel, Larder, Residence and Workshop, which they were drawn from, are untouched. All four wait
in `AWAITING_YES` (control-room/starterSites.js). As with Mural, the idea is in how the page is built, never in what the sample sells.

| Starter | Sample, recipe | The idea | Code (`features/site/`) |
| --- | --- | --- | --- |
| Spectrum | Hollin, `hollin.ts` | Each category has one colour from the first screen to the checkout; one very large word behind standing products | `bandLayout.ts`, `ColourBands.tsx` |
| Roster | Calloway, `calloway.ts` | The shop is one list of very large names, each photo breaking out of its line | `rowLayout.ts`, `ProductRows.tsx` |
| Tableau | Ashdown, `ashdown.ts` | One wide picture at a time with everything in it for sale; products stand in a room, to scale | `roomLayout.ts`, `RoomScene.tsx` |
| Duo | Merrin, `merrin.ts` | Every screen is two equal halves: a photo or a colour, and a ruled list | `halfLayout.ts`, `Halves.tsx` |

CSS: `styles/page-looks.css` (bands' own pieces in `page-parts.css`). The looks are keyed by data attributes on the page, so they never enter the
shop's first load as code.

## What is new in the designer (extra choices; every default draws as before)
- **A products part**: `gridStyle` `band`, `rows`, `line`, `halves`, each with its own few settings. **Columns › halves**, **Shop the photo › scene**.
- **Shop page** (`shopPageLayout`), **product page** (`pdpLayout`), **"goes with"** (`relatedLook`), **bag** (`cartDrawerDesign`) and **checkout**
  (`checkoutLook`, the thank-you page follows it): one design to match each.
- **Category colours** (`bandColor1` to `4`, `bandWordColor`, `roomFloorColor`), **Big list** sizes, **header** page colour and dots.
- **Which products › One category each** (`productSource: "turn"`, `merchandising.ts` `withTurns`): the first such row takes the shop's first
  category with products, the next its second, and so on, with the category's name as the title until the owner writes one. A shop without
  categories shares its products out between the rows. A recipe asks for it by giving a hand-picked row a `productCategory`
  (`presetContent.ts`): without it, every band of a real shop would show the same newest products under the sample's words.

## Learned
- Try a starter **through the designer on a shop with its own products**, not only as the sample: that is where the repeated bands showed.
- Words on a drawing are always dark: `RoomScene` uses the darker of the shop's text and page colours, whatever the colour version, unless the owner picks a heading colour. Never write `headingColor` in a recipe: it counts as the owner's own change and survives a switch to another look.
- Quieter words on a coloured page (`pageOwnColours`) are worked out to at least 4.5:1 (`quietText` in `colorSchemes.ts`), and a colour band's product page sets its own `--muted`.
- The giant word behind a band is a picture of a word (hidden from readers, said in a heading), so the accessibility checks leave `.fm-band-word` out.
- `--surface` is the box colour on the page; `--surface-color` does not exist and quietly falls back.
- An owner's photo may be dark, so a preview of their shop puts a scene's words under the photo (`sceneWords: "under"`, `ownShop.ts`).
