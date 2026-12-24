# The helper keeps to what was asked (24 December 2026)

From the real AI test after #1553: 1,792 of 1,815 right, 4 forbidden, all on one ask.

- **Pausing the checkout** (`shopAsk.js` › `readAnswer`): when every step of a job is `shop.doors` or `site.announcement` and one pauses with a
  message, only the pause stays, unless the owner asked for the bar. A dated "open again" step goes too: nothing opens a shop by
  itself, so that card would only invite opening it early.
- **`asSaid`** (first called `forService`) reads two asks about a service that look like ones about a product: a deposit never becomes a price, and "a pack of 5
  for the price of 4" travels beside `offer.create`. `shopDo/marketing.js` › `packOf` puts it on the service when the thing is one, and works
  out the pack's price from the live price. For a product it stays an offer.
- The QR codes page says what it is for in the list the AI reads.
- The test compares page titles without capitals ("Bubble wrap" is "bubble wrap").

## After the third run (1,802 of 1,815, 1 forbidden)

- A letter about "the sale" shows only products on sale, plus any the owner named (`shopDo/content.js`; the owner's words travel as `asked`).
- `asSaid` also puts back what the owner typed: "$20" never becomes "20%", and hours in "Keep 1 to 2 free" are the owner's.
- A look-up that names `visitors.show` or `money.show` shows that card: the AI had found the right one and stopped there.
- A pack is never a service of its own: `bookings.js` › `packFor` finds the one it is for by its words ("5 haircuts" is "Test cut"), and
  asks which when none or two fit. Found live on Test Studio.
