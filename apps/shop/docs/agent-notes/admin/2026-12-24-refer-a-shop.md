# Settings › Refer a shop (24 December 2026)

- `ReferShop.tsx` (page), `shopInvites.ts` (words, tested), `referShop.css`. It reads one platform call, `referrals`, through
  `billingCall`; the admin never works out or gives a free month. Rules: `docs/decisions/2026-12-24-refer-a-shop.md` at the repo root.
- Not the same as Tell a friend (`referrals.ts`, `functions/tellFriend.js`), where a shop's own customers invite each other.
- A bill line's words come from Stripe in two languages. `billWords` goes by the line's `kind`; test shops' lines have none.
- A state the admin doesn't know shows "Paid their first bill" and never promises a month.
- Message it uses the device's share panel, and copies the words where there isn't one.
- Fixture: `admin-fixture.html?mix=1&plan=open&helper=on&page=settings/refer`, plus `&refer=empty`, `all`, `nobill` or `down`.
  Without `helper=on` the fixture isn't a Colophon shop, so the menu hides the page.
