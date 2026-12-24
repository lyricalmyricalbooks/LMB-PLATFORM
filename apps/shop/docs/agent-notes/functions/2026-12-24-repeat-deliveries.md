# Repeat deliveries (24 December 2026)

Plan step 1 of 11 (https://claude.ai/artifact/C2oyLSVgdg81Z4QBC5WmAK), designs https://claude.ai/artifact/FqW8zkCskfhtfRDyqUd37u.

- **Each delivery is an ordinary order**, made by our own sweep and charged on the card saved with the first one. Stripe's
  subscription service isn't used, so there is no extra fee and stock, shipping, tax, emails and refunds work as always. The
  verified webhook still marks it paid.
- Records: `repeats/{firstOrderId-every}`, server-only (they hold a saved card). Rules: `functions/repeatOrders.js`; what a
  product offers and the calendar: `src/shared/repeatDeliveries.ts` (`every` is "2w", "1m"…; months keep their day, 31 → 30 → 31).
- One order per delivery day at a fixed id, so a sweep that runs twice never charges twice. Orders are made from 7am on the
  shop's clock. A refused card is tried again after 2, 3 and 4 days, then waits for a new one. Out of stock: nothing is
  charged, and it tries again the next day.
- Never sold with: trade prices, digital files, gift cards, pre-orders, or a way to pay that can't save a card.
- Shop: the choice on the product page is `extras/pdp-repeat`; the account page is `account/AccountRepeats.tsx`
  (`?preview=true&account=1` shows sample ones). Bag lines carry `repeat`, part of `cartLineKey`.
- Admin: product editor `RepeatOfferEditor.tsx`; Orders › Repeat deliveries is `admin/repeats/` (figures in `repeatsView.ts`).
  Look at it with `admin-fixture.html?page=repeats&busy=1` and `&repeats=none|few|error`.
- Practice deliveries count in the page's figures only while there is nothing real.
- An abandoned bag that is recovered comes back as bought once: the saved bag doesn't keep the rhythm.
