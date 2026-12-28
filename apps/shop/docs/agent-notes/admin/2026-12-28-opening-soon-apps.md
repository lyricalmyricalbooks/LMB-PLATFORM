# The "Opening soon" apps, finished (28 December 2026)

Mailchimp, Slack, Zapier and Shippo connect by pasting one thing. QuickBooks is built (`docs/accounting.md`) and is the only one still in the
strip, until its codes are on the platform. All are Beta, tried only against pretend companies.

- `apps/catalog.ts` holds each page's words and steps. `listed` is the steps for Zapier once Colophon's own app inside Zapier is
  open; `asListed` (`apps/states.ts`) picks between the two.
- Shippo's state comes from the shop's own server (`adminApi.shippoLink("status")`), not the platform, so it works while the platform is away.
  A practice code (`shippo_test_`) connects but the page says its labels have no real postage.
- Settings › Shipping › Carrier & labels: Connect Shippo opens the Shippo page in Apps until the one-tap sign-in is on.
- Look at it: `/admin-fixture.html?page=settings/apps/<id>` with `&pasted=off|on`, `&ship=practice`, `&signin=on`.
