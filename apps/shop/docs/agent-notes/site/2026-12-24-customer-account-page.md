# Customer account page (24 December 2026, "Better customer accounts" stage 1)

Plan and designs approved by Julian on 24 December 2026: https://claude.ai/artifact/JBmzMRNNwTewQUMjnBoXob (five stages).

- **One page per address.** `/account` (greeting, latest order, three earlier orders, next bookings, membership, library, four saved
  items), `/account/orders`, `/account/orders/:id`, `/account/saved`, `/account/details`, `/account/bookings`, `/account/membership`.
  `account/accountRules.ts` › `accountView` reads the address; anything unknown opens the first page. All are noindex as before.
- **Parts live in `features/site/account/`.** `Account.tsx` keeps every state, read, save and sign-in; the parts only draw.
  `handleSaveAddress` stays in Account.tsx with its exact keys (the rules allow no others; `securityRules.test.ts`).
- **Look:** `accountStyle.ts` (`ACCOUNT_CSS`, scope `.fm-acct.fm-track`), tokens only. The root carries `fm-track` so the bookings,
  membership and data parts keep their buttons, and `softPagesStyle.ts` applies. `--acct-shape` is the shop's own product photo shape;
  `--acct-case` follows the shop's heading capitals, except on the soft and quiet page styles.
- **Never claim a day that wasn't recorded.** "Delivered October 14" needs `deliveredAt`; "Expected by" needs a carrier quote and
  `shippedAt`, counts working days, and disappears once the day has passed.
- **An old order opened by its address** and not among the loaded ones is read by itself; the rules only allow the customer's own.
- **The designer's preview shows a made-up customer** (`accountPreview.ts`), built from the shop's own products: a signed-in owner
  never sees or changes their own orders there. `&account=1` opens it without a sign-in; it needs `preview=true` and Studio's snapshot.
- The regions `accountVitals` and `accountGlow` (signed in) are gone; the ids that stayed keep an owner's saved hide/show choices.
- `AccountBookings` takes `brief` (next two visits, on the first page). A menu item shows only for parts the shop runs.
