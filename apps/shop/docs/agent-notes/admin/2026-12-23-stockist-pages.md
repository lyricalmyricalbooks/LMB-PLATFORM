# Stockists' own pages (Stockists > Their pages)

- The page is `/track?stockist=<token>` (`features/site/StockistPage.tsx`); the server is `functions/stockistPages.js`, one
  private record per page in `stockistPages/{token}`. The browser never reads or writes that collection.
- **The server works out every amount** from the stockroom (`stockroom/stockistShelf.ts`, bundled for the server by
  `scripts/build-maker-rules.mjs`; run it after any change). The page sends what it showed (`had`, `due`); if either isn't true any
  more, nothing is kept and the page reads the shelf again.
- **A count changes nothing until the owner presses Add it.** `take` freezes the count and closes its card page, and remembers
  whether it was paid, so a retry gets the same answer. `fileCountLine` then files one sale per title with the count's own price and
  commission; its id comes from the count, so a retry adds nothing. `done` clears it from the page.
- Paid means the card company said so (`cardLinks.read`), never the browser. A paid count can't be cleared, replaced or have its page
  closed. A card payment that lands after an unpaid count was added is caught by the watch on `cardLinksToClose` (`why: "counted"`).
- A new link for the same shop replaces the old one and carries the waiting count and ask with it.
- The page never shows a contact, another shop or a title they don't hold. Words are `shelf*` in Text & labels.
- Fixture: `/admin-fixture.html?page=stockroom/consignment&counted=1`.
