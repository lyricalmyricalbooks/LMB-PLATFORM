# Denim (Garrick) and Photo books (Halfpenny Books) (25 December 2026)

Two new starters, each designed page by page as pictures first, then built exactly like them. Recipes: `studio/starterMaker/garrick.ts` and
`halfpenny.ts`, pages in `starterPages.ts`. Both wait in `AWAITING_YES`: the owner shows them from the control room. No older starter was removed.
As with Homeware, nothing is special to a starter: every new part is a choice any shop can pick.

## What is new in the designer
- **Sections**: photo opening with the words under it, or at an exact spot on a plain photo; photo with words "wide"; joined photos with one large lead;
  quotes beside a photo. Ready-made cards in `sectionDesigns.ts`.
- **Under a product's name**: two lines the owner picks (`cardLine1`, `cardLine2`, `CardLines.tsx`): maker, size, material and so on.
- **Product page**: choices in columns or one under another with each price, the choice named beside what is picked, a size guide link beside the sizes.
- **Bag on its own page**: small, and a colour behind the total. **Phone menu**: where the drawing sits and how wide.
- **Nothing behind cut-out photos** (`photosNoBackdrop`, `photoShapes.ts`): pictures with a clear background sit straight on the page, everywhere.

## Rules worth keeping
- Photos are WebP with the coloured tile kept and the part around it see-through, so all four colours of a website work. Name a new
  photo's box `fm-…-photo`, `-thumb` or `-frame` (`PHOTO_BOXES`), or a grey box shows behind cut-outs. A second photo on a card needs the page colour behind it.
- The half coin with ½ belongs to the sample shop's name, so it sits in `menus` (`sampleMenus`). Another shop starts with `rising-sun.svg`.
- Words at an exact spot only fit the starter's own photo. A visitor's own shop (`ownShop.ts`) gets them at the foot of the photo, on a shade.
- Dark colours of a see-through header: Denim Black turns the header solid, because the opening's words are dark on a coloured tile.
- The control check previews with the fixture's products, so choices, card lines and the bag page read "none" there. Each was tried on the two
  starters' own shops instead, by changing one setting and comparing the page.
