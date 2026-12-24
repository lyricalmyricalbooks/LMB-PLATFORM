# Homeware (Tilbrook), and the choices it added to Studio (24 December 2026)

The owner approved one design as pictures first (eight pages, computer and phone), then asked for every page to be built
exactly like it and for the designer to be able to make it. So nothing in it is special to the starter: each part is a
choice any shop can pick. The recipe is `studio/starterMaker/tilbrook.ts`, its pages `starterPages.ts` ("starter-homeware").
It waits in `AWAITING_YES` like the other new starters.

## What is new in Studio
- **Page grid** (`pageGrid`, `pageGridSide/Gap/Row/Space`, `features/site/pageGrid.ts`): one set of margins and gaps for
  every page. With it on, headers, rows, product pages, plain pages and policies share the same left edge.
- **Your drawing** (`shopDrawingUrl`, `shopDrawingOneColour`; `footerDrawing`, `notFoundDrawing`, `phoneMenuDrawing`,
  `features/site/shopDrawing.tsx`): one picture, drawn in the colour of the words around it.
- **Header**: words instead of icons, a fixed height, no line under it, and a see-through header that lies over the first
  photo and takes that photo's words' colour (`overPhoto` in `StoreHeader.tsx`).
- **Phone menu**: a word instead of three lines, large links, the footer's colours, the drawing.
- **Footer**: "Sign-up first" (`footerDesign: "signup"`).
- **Product page**: "Photos in a grid" with two wide photos under the buy column (`pdpGalleryWide`), description before the
  choices, choices as photos, facts in the maker's order (`detailRows`), a delivery line, quantity beside the button.
- **Bag as a page**, with "Goes with"; **missing page** "Large".
- **Tracking, sign-in, wishlist, checkout and search**: `utilityPagesDesign: "open"` (large titles, no boxes, one line under
  each field).
- **Sections**: photo opening "Plain side" with its own phone photo and full height; products as a list of names beside a
  photo; photos that touch, with a large word on each; three short notes; page words as a story or beside a photo; contact
  form beside a photo.

## Rules worth keeping
- `content.sampleMenus` holds settings only the sample shop gets: its menus, its shop page photo and the hidden reviews. A
  real shop shows its reviews and picks its own photo.
- A contact form's made-up address (`…@name.example`) is blanked for a real shop (`generalSettings` in `presetContent.ts`).
- The drawing lives in `public/starters/drawings/`, not in the sample shop's folder, because real shops keep it.
- The Spacing card's keys count as controls in the theme check (`SPACING_CARD_KEYS`).
- The starter has no sticky Add to bag bar and no second-level headings on About and Delivery: the approved design has
  neither (`starterProductFinish.test.ts`, `starterPages.test.ts` say so).

## Layouts any website can pick, and the rebuild

The parts of this design are cards under Add and in each section's Layout: Names beside a photo, Large photos that touch,
Short notes, Form beside a photo, Page words beside a photo, Page words as a story (`sectionDesigns.ts`). Changing a layout keeps an owner's own
card and grid choices (`isOwnLook`).

The whole website was rebuilt in Studio from the bakery one, using only its controls. All eight pages matched the starter pixel for
pixel at 1440 and 390 wide. Not driven by hand: the menu and footer links, and picking the sample products.
It found one fault: Studio added a second copy of the page's words under a "Form beside a photo". `features/site/pageWords.ts`
`showsPageWords` is now the one rule for "this section already draws the page's words", for the page and for Studio.

## Tried on a real shop (stationery, seven products, no sample words)

- Hand-picked product rows are the sample shop's own; a real shop gets its newest products there (`generalSettings`).
- **Built-in button words without capitals** (`sentenceWords`, `storeCopy.ts` `writtenCopy`): ADD TO BAG reads Add to bag.
  Only the built-in words change; words an owner typed stay as typed.
- A long shop name wraps in two even lines on a phone; long small print (over 56 characters) sits above the footer drawing.
- The open look also covers reviews and questions (`openReviewsCss` in `softPagesStyle.ts`).
- In a see-through header the shop's name takes the opening photo's words' colour too (the Dark colours were unreadable).

## Words on a plain photo, on a photo that isn't plain

The "clear" opening draws words straight on the photo. Picked in Studio it now arrives with **Shade behind the words** on:
the photo fades into the page's own colour under the words. Unset or 0 draws none (this starter, and Brunton's). The
screen check (`starterScreens.ts`) also follows a bag on its own page, filters as plain words, choices as photos and a
search kept in the phone menu.
