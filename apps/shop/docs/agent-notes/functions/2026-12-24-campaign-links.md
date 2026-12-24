# Campaign links (24 December 2026)

Marketing › Campaign links (`#campaign-links`): a short address and QR code for each poster, parcel card or post, and what it sold.

- **A link** is `campaignLinks/{slug}` (admin only). The rules for its address, where it may lead and what the visit carries are
  `src/shared/campaignLinks.ts`, used by the page and the server. The address comes from the name and never changes once saved: it may
  be printed. A link only ever leads inside the shop, never to the admin or another link.
- **`/go/<slug>`** is answered by the front door (`frontDoor.js`, `campaignVisits.js`) with a 302 that is never kept. It adds one to
  `visits` and to the shop's own day in `days` (120 days kept). Robots, link previews and prefetches don't count, and one server counts
  at most 1,000 visits an hour for a shop, so a robot can't run up a bill. A deleted or unknown link opens the home page.
- **Orders** join through the saved visit (`acquisition`: medium `link`, campaign = the slug), so an order only shows when the shopper
  allowed visit cookies. Visits need no cookie. `campaignStats.ts` counts the last four weeks, and nothing from before the link was
  made, because an address can be used again after a delete.
- **Saving** a change writes only what the owner chose, never the counts. A new link is made in a transaction that refuses a taken address.
- Fixture: `admin-fixture.html?page=campaign-links&busy=1`, with `campaigns=none`, `new` or `error`.
- `printQr.ts` prints a code for this page and Stockroom › QR codes. The picture now carries the four squares of white a scanner needs.
