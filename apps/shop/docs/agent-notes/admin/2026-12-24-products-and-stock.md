# Discounts, collections, gift cards and stock counts (24 December 2026)

- **Discounts.** `discountResults.ts` reads what each one brought in from the orders that used it (paid orders only).
  A ticket opens `DiscountStory.tsx`: four facts, the orders, and one offer to keep it going (`keepGoing`). Editing is
  a button there, no longer the ticket's own press.
- **Collections.** `collectionSales.ts`: what sells from each one in 90 days, and products in none (`PlaceProduct` puts
  one in a hand-picked collection). Inside a hand-picked collection, Sort puts the products in order; nothing is saved
  until Save.
- **Gift cards.** `giftCardBoard.ts`: what is still to spend and who is worth a reminder (ends soon, or unused for a
  month). The reminder opens the usual resend window; nothing sends by itself.
- **Count.** "Should last" is in words (`lastsWords`) and "Not selling" lists stock that sat still (`isSitting`). Order
  more hands the product over with `handOver("reorder", …)`; `findOrderable` matches it on the Order more page.
- **Short class names clash.** Every page's styles stay loaded, so two pages sharing a class (`.so`, `.cv`, `.bk-card`,
  `.rd-side`) broke whichever loaded first. Order more was squashed to a third of its width this way. Search the
  admin's `.css` files for a prefix before using it.
- A `<dl>` in a window gets grey padding from the shared look; see `.ds-facts` and `.gc-facts` in `marketing.css`.
- Look: `/admin-fixture.html?busy=1&page=` `discounts`, `collections`, `gift-cards` or `inventory`.
