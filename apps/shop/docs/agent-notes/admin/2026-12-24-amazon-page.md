# Marketing › Channels › Amazon (24 December 2026)

The same `MarketPage.tsx` as eBay (`#channels/amazon`), with its own listing window, `channels/ListOnPages.tsx`.

- `byPage` in `channels/market.ts` picks the window. The owner says which Amazon page each choice of a product is. One choice is
  open at a time and picking moves on to the next one still empty. A choice with no page stays off Amazon.
- A barcode match (`sure`) or the page it is on already is picked for them. A guess from the name never is.
- Two choices can't share a page (`samePage`; the platform checks it again).
- `closed` lists pages this seller may not sell on, with Amazon's words and its link to ask.
- No logo: `PlaceLogo` draws a plain tile. Use it wherever a place's `logos` can be empty (why: `shared/brand-logos/README.md`).
- Preview: `/admin-fixture.html?busy=1&page=channels/amazon`, `&amazon=off|account|empty|lost`. The cardigan has three sizes there.
