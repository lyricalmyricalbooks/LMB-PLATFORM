# Is it working? (29 December 2026, plan https://claude.ai/artifact/TsLUuRBrvTYVJEGGxRphKq, part 2)

Marketing › SEO, control room switch `searchsales` (needs `onesearch`). `SalesFromGoogle.tsx` draws, `searchSales.ts` decides.

- **Pages that bring sales**: the shop's own paid orders whose `acquisition` says source google, medium organic, by landing page,
  less refunds. No ads, tests or the owner's own orders. Works before Google is connected. `ordersSince` reads only as far
  back as the period. Bookings don't record where people came from, so they aren't in it.
- **New people**: visits from searches with and without the shop's name (`asksByName`). Google never names rare searches, so
  the two don't add up to all visits: never say "of all". Both periods must ask Google for the same number of searches
  (500), or the days before look bigger; `functions/adminReports.js` passes `wide`.
- **Pages compete** (What people typed): each page shown 20 times or more and none above three quarters. Never for the shop's own name.
- Fixture: `admin-fixture.html?page=search-check&sales=none|loading|busy`.
