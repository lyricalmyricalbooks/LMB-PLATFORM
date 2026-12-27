# Every starter website in the designer (27 December 2026)

Every starter was gone through in the designer, setting by setting and click by click. Two checks now do that for every
starter in `STARTER_SITES`, with nothing to add for a new one.

## What a part's layout uses (`studio/partSettings.ts`)

A part has one list of settings for all its layouts, and most layouts draw only some of them. The designer listed them all,
so on every starter an owner met settings that did nothing (a filled-box colour on a form with lines, tile colours on photos
that touch). `layoutUses(type, key, settings, item?)` says which ones the layout uses now; `StudioInspector.tsx` leaves the
others out, for the part and for each card in it. What was typed in a setting that waits stays saved.

- A new layout or setting: run `partSettings.test.tsx`. It names a setting that shows and does nothing, and one that is left out
  but would have changed the page. The fix is a line in `PART` or `BLOCK`, or (for something a shopper has to do first) a line with
  its reason in the test.
- The list in the panel used to be worked out again only when `layout`, `wordsLook` or `productSource` changed, so switching
  `design`, `gridStyle` or `cardStyle` left the old list standing. It now follows every change.
- `appliesNow` (`inspectorState.ts`) guessed by key: it hid "Photo shape" from every part but Categories, so the columns with
  photos and the team part could not be given a shape. Those rules moved to the table, by part.
- "Books to show" also shows for the order "The order I picked them", which needs it.
- Taken off the list because nothing ever drew them: "Accent color" on Questions, Feature columns, Text and Video, "Slide text &
  dots colour" on Slideshow. A saved value stays in the design.

## The page being edited is the page shoppers get

- A two-photo opening with one photo (Gallery's) showed half its width while editing, beside an empty dashed place. The place
  is now a small button on the photo (`.fm-photo-slot-more`), and the photo keeps the size shoppers see.

- A page's title can be typed over on the page (it is kept as the part's own title), and the part that holds a page's text has
  "Write this page", which opens it under Pages. Before, a click on either led to a panel with two empty boxes.
- A part clicked within a quarter of a second after Undo lost its buttons to the part picked before (`pickedNow`, StudioEditor.tsx).

## The walk (`scripts/starterWalk.mjs`, run by `studio-e2e.mjs`)

For each starter, on every page it sets out: the edited page is compared with the page as a shopper (every part, photo and line, to
2 pixels), each line of words is clicked and typed in, one part is moved, copied and deleted and Undo puts each back, it saves, is
all there after a reload, and Publish sends it. Then on a phone, and as a shop with nothing to sell, two products, and services.
`STUDIO_ONLY="walk through starter-gallery" STUDIO_WALK_SAY=1 node scripts/studio-e2e.mjs` runs one starter and lists every fault.
