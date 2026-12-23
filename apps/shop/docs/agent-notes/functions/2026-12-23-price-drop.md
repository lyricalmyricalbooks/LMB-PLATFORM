# It's cheaper now (price drop email)

- `functions/priceDrop.js` holds it all. Off by default (`settings/notifications.price_drop.enabled`).
- A reader who said yes to email and saves a product is noted in `savedProducts/{hash}` (server only, proved with
  the same `readerProof` as the "still thinking" email). Removing it from the saved list, or unsubscribing, deletes the note.
- The offer sits under Sale pricing on the product page (`admin/PriceDropOffer.tsx`). It shows only when the new price is
  at least `dropPercent` below the lowest price of the last 30 days, so raising a price first can't make a false drop.
- Nothing is sent without the owner's press. The page saves first, then asks `tellPriceDrop`, which reads the saved price
  again and queues a leased job in `priceDrops/{bookId}`; the regular sweep sends the rest.
- One email per person every `everyDays` days, never to someone who bought it, never without the shop's postal address.
- `savedProducts` is in the privacy export and erase.
- Fixture: `/admin-fixture.html?page=catalog/book/b1&told=1` (`off`, `address`).
