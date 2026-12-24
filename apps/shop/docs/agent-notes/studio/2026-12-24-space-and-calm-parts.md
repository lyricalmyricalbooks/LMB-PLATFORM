# Space: one press lines the whole website up (24 December 2026)

Step 3 of "Designer ready for primetime". Look › **Space** offers Off, Close, Calm and Airy (`studio/pageSpace.ts`). Each is the
four numbers of the page grid (`pageGrid*`, `features/site/pageGrid.ts`), which stay under More choices one by one. Off removes
`pageGrid` and keeps the four numbers saved. It is not "as the website came": Tilbrook's website came with the grid on.

- `pageGridCss` now reaches every part: openings, joined photos, tiles, names, ruled columns, big introduction, words on their own,
  the shop page, product page, goes well with and plain pages. With the grid off nothing is drawn, so older websites stay as they were.
- A new part with edges of its own needs a line there. Its words start at `--page-side`; things side by side use `--page-gap`.
- Words on their own keep a reading width (`.fm-words-col`), so a line never runs the whole screen.
- Photo beside words (`.fm-split`): two halves, words at the top, buttons at the foot, headline sized by its longest word (`fitChars`).

Drawn for every website, grid or not, because they were faults:
- A headline beside a photo with no size of its own shrinks when its longest word would be cut off.
- A solid button on a card as dark as the button swaps its colours (`--block-btn` in `themeTokens.ts`).

New opening layout **Only your drawing** (`PhotoOpeningSection` `layout: "drawing"`): the drawing, else the logo, else the name.
Check pictures: each layout on the Calm grid, on desktop and phone, with a serif, a condensed and a side-menu website.
