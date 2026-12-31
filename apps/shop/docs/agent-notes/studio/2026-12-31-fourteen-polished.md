# The fourteen oldest starters, polished (31 December 2026)

The owner asked to "refine and polish the design of the 14 oldest one", saw before and after pictures and said "Build all 14".
The starters themselves changed (recipes in `starterMaker/`), as new versions in `starterVersions.ts`; no part, page design or
choice left the designer.

- **Who has which parts**: any two starters share at most 2 of 8 parts (header, product page, card, shop page, footer, bag,
  checkout, bag side), the newer starters included. `POLISHED` in `recipeParts.ts` holds what all fourteen have in common.
- **Every page is designed**: about, contact and delivery have a picture or a layout of their own (`starterPages.ts`).
- **A colour style brings its own bag**: `palette()` in `starterStyles.ts` sets the bag's boxes and lines too. Before, a dark style
  kept the light box, and the suggestion in the bag was white on white. A style also sets `bandColor1`-`4` and `checkoutSlipBg`
  when the recipe fixes them: a colour typed into a recipe never follows a style by itself.
- **Fields with their own colour** (contact beside a photo) pick black or white words to suit it (`--field-ink`).
- **Own photos** (`demoShop/ownShop.ts`): the opening's words always get a shade there, since a drawing's flat colour hides that
  words can't be read over an ordinary photo. The setting is "Shade behind the words".
- **Checked with a second shop** and in every colour style on home, about, contact, bag and checkout. `starter-thumbs.mjs` carries
  the side menu's colour down the tall picture, or a dark style shows a white strip no shopper sees.
