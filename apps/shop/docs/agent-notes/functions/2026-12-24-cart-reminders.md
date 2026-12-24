# Cart reminders (24 December 2026)

Marketing › Bring people back › Left in the cart: up to three emails about a cart left at checkout.

- **Settings** sit with every other email in `settings/notifications`: `abandoned_cart` (on unless `enabled: false`, as it
  always was), `abandoned_cart_step2` and `abandoned_cart_step3` (off until `enabled: true`). `waitHours` is the wait since
  they left. Step 3 also has `offer`: missing means the 10% the page shows, `null` means no offer. All reading goes through
  `shared/cartReminders.ts`, on both sides.
- **Which one is due** is `functions/cartRecoveryCadence.js` (pure). Two reminders are never under 18 hours apart, and a cart
  is forgotten after 7 days, so the longest wait is 6 days.
- **Who may get it** is `functions/cartReminderJobs.js`: one set of reminders per address, ever, kept under a hash of the
  address with no expiry. An order since the cart was started stops them, and so does emptying the cart (`CartContext`
  writes `items: []`).
- **The code** is a real `discounts` row for one address that works once, marked `madeFor: "cart"`. Everything that lists the
  shop's discounts must skip rows with `madeFor`. Unused ones go 14 days after they end.
- The first reminder's words and table are unchanged. The second and last need the shop's postal address.
- The checkout reads a code from a reminder's link only after `?cartId` has put the shopper's email back, or it is refused.
