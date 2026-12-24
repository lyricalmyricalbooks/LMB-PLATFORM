# Built-in pages have a short panel too (24 December 2026)

Stage 7, first part, of the big designer plan. Account, order tracking, wishlist, page not found, bookings, events, classes, support,
membership, rentals, sets, checkout and the bag open with layouts, look and colours. Everything they had is under More choices.

- `studio/pagePart.ts` says what each page offers, `StudioPagePart.tsx` draws it as the `lead` of `StudioElementInspector`. A click on
  the page or on its `main` region opens the panel. Smaller regions keep their own settings and link to it (`foot`).
- The keys belong to one page (`design.accountPage.pagePhotoPlace` and so on) and are read by `features/site/pageLook.ts`. Every key
  starts with `page`, which `studioCoverage` and `themeCheck` allow without a Style control. With none set, a page draws as before.
- Photos: `PagePhoto.tsx`. `PageBeside` stays in the tree when off (`contents`), so choosing a photo never restarts a half-filled
  form. Beside: sign-in, order look-up, empty wishlist, page not found. On top: pages that list things, never one event or booking.
- `pageLook` is one page's version of `utilityPagesDesign`. Search, menus and pop-ups open over any page, so they follow the shop's.
- `pageSchemeCss` colours what sits between header and footer. Checkout has no shop header, so `withPageColours` makes the colours the
  design's own there.
- The bag can have colours of its own: `elementSchemes.cartDrawer = "scheme-yours"` with `elementOwnColours.cartDrawer`.
- `/cart`, `/links` and `/journal` no longer borrow the missing page's settings (`surfaceDesign.ts`).
- `wordsShown` counts each stretch of the page once, longest words first, so a panel lists only words that are really on it.
- The Helper chat can't change these yet: teaching it needs a paid test run, which waits for the owner's yes.
