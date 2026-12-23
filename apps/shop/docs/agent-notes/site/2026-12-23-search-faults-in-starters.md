# Search faults found by checking all 14 starters (23 December 2026)

Every starter was opened (home, all products, a product, About, Contact, Book a time, Journal). Each page has one main
heading, a canonical address, real links and structured data. Fixed:

- A banner photo that opens the home page loads first (`ImageBannerSection`, `__mainHeading`); it was `lazy`.
- A page with no search description uses `autoSeo` (searchWords.ts): opening sentences, headings left out.
- The journal's description is its newest posts' names when it has no words of its own, and an empty journal is `noindex`.
- `setSiteIdentity(design, photo)`: a page with no picture and no share image chosen is shared with the first product's photo.
- The helper's new products get the shop's own kind (`startingKind`, now in `src/shared/shopSells.ts`). With no kind they
  were read as books, so Google was told a mug is a `Book`.

Not faults: in `demo.html` the shop says `ClothingStore` and products say `Book`, because the demo's sample kind is
clothing and its sample products carry no kind. A real shop says what it sells. Category photos have an empty `alt` on
purpose: their link already carries the category's name.
