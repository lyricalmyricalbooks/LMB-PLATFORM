# The link page opens at once (26 December 2026)

- **Drawn ahead.** `/links` is one of the pages a shop's publish run draws (`shared/sectionPages.ts` `LINK_PAGE`), while the
  shop has one on (`linkPageLive`). It is in `prerender-routes.xml` but never in the site map: the page is noindex.
- **When the copy is taken.** `LinkPage.tsx` puts `data-links="ready"` on the page once every card's answer is in. One
  card that can't be answered means no copy, never half a page. Next free times are left out (`RIGHT_NOW` in
  `scripts/prerenderSections.mjs`) and so is "Open until" (`data-fm-live`).
- **When it stops.** `data-links-until` is the last day the copy is right (a card's own days, an event or class shown). The
  front door hands out the live page after that day. A new "true only for a while" card must add its day in `Drawn`'s `ends`.
- **Taking over.** The page keeps the drawn copy up until all its answers are in (5 seconds at most), so nothing jumps.
  Taps on the copy count from the moment the app has started and open without a page load; one made before that isn't counted. An
  email started on the copy is carried over, and the form sends nothing by itself (`method="dialog"`).
- **Link previews.** Before the first copy, `frontDoorRoutes.js` `linkPageWords` gives the name, line and picture.
- **Hours.** `bookingInfo` answers `week`, the next seven days with holiday hours and days off counted, so "Open until"
  is never wrong on a holiday. `hoursLines` joins days in a row with the same hours.
- **A new page** starts with the newest pictured product on top and the shop's own sentence from Text & labels.
- **Measured** on a built copy of a test shop, processor 4x slower, 1.6 Mbps, 150 ms: first words 1.0 to 1.1 s, was 5.4 to 6.3 s.
