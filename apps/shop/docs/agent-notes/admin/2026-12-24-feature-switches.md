# Features the control room has off (24 December 2026)

The platform's control room (What shops get › Features) can take a feature away from a shop. `src/shared/featureSwitches.ts`
is the one list of what goes with each: admin pages, website parts, sections, settings.

- **Where it is written** (platform only; `firestore.rules` refuses a browser): `platform/features` `{ off, kept, closed }` for
  the admin and server, `settings/website` `featuresOff` and `waysClosed` for the pages and server. `updateSettings` drops both.
- **Website:** `useSiteData` and Checkout read settings through `withFeaturesOff`, so an off feature reads as never set up.
  Never save what it returns. `readPublicStorefront`, the sitemap and `functions/frontDoorRoutes.js` do the same.
- **Server:** `functions/featureGate.js` `shopHas(db, "id")` before anything new starts; a failed read counts as on. Emails of an
  off feature are switched off in `loadNotificationSettings`. What was already sold is never gated (gift cards spend, links pay,
  repeats run).
- **Bookings and the ways:** `closed.<id>` means nobody new, while sweeps, member pages, tickets and the owner's page keep going.
- **Admin:** `featuresApi.ts` `useAdminFeatures()`: `hidden` pages leave the menu and search (a direct link shows a calm "away"
  page), `paused` pages carry one line. Try it: `admin-fixture.html?off=reviews,till&kept=giftcards&ways=events&closed=events`.
- **A new feature** needs a line in `control-room/features.js` and one here; `control-room/features.test.js` fails otherwise.
