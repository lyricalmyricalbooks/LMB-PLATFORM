# Every admin page tried on a full practice shop (25 December 2026)

All 76 pages, every button, window and menu, and about 20 saves, on `npm run demo` with 40 orders, every feature switched
on and the stockroom linked. What it turned up:

- Photos from a spreadsheet import have no `id`, so removing one removed them all. `withPhotoIds` gives each one an id on
  load; anything that lists photos by id must go through it.
- A refunded website order whose copies didn't come back is neither a sale nor a gift: `SaleRow.refunded`.
- Delivery days are free text and every page adds "days" itself: read them through `daysOnly` (shared shipping rules).
- Times on an order use `shopTimeZone()`, never the browser's.
- `demo/config.js` gives the practice admin its stockroom, as a real shop's profile does. Without it those pages were empty.

Not tried: anything that needs a real card, a real email or a Google sign-in.
