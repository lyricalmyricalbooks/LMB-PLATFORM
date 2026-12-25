# A faster designer (25 December 2026)

Julian: "Make the designer faster, it's laggy". Timed on made-up data (a computer slowed four times, small shop and 300 products).

- **The page follows a change as it is made** (`previewPace.ts`). It used to wait 100 ms without a change, so nothing moved
  until a slider was let go. It now redraws at once and then rests at least as long as the redraw took.
- **A snapshot is handed over once** (`deliverPreviewState`). It was dispatched and posted, so every change was drawn twice.
- **Products, pages and settings are copied once** per list (`buildPreviewState`), so the shop also sees they are the same.
  Never change one of those lists in place: make a new one, or the preview keeps showing the old one.
- **Another page opens inside the loaded shop** (`openInFrame`) instead of loading it again. It loads again only on Retry,
  after an error, or after the owner tried it as a shopper. `location.state.studioPage` makes Home open as Home after the
  shop page. The iframe's `src` is therefore not the page shown: read `contentWindow.location`.
- **Prices don't depend on the design** (`sameButDesign` in `useSiteData.ts`): a colour change no longer prices every product.
- **A picture of the shop page draws 36 products**, not all of them (`pictureCards`), and stops when its list is closed. The
  publish check (`camera.look`) still draws every product.

Guard: `scripts/studio-speed-check.mjs` runs with 300 products and also times a drag and a page switch.
