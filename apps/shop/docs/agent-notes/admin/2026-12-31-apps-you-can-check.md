# Apps an owner can check (31 December 2026)

Follows `2026-12-23-app-connections.md`. Julian: "Continue improving the app store in colophon".

- **What it got lately** (`apps/SentList.tsx`): the platform keeps `recent` on each connection (`services/connectors/connectors.js`
  `remember`): the newest 10 that went and up to 20 still to go, by order number and id only, and readers as one count a day.
  It is written with the row that is saved anyway, so it costs no extra reads.
- **Send again** (`appsApi.again`, step `again`, owner only): one order or all. An item on its way carries `claimedTo`, so two
  presses, or a press during the job, never send it twice. Connecting an app again brings the waiting orders forward by itself;
  the ones given up on wait for the press.
- Control room switch `applog` (Features › Helpers and connections) takes the lists, Send again and the alert away; the count stays.
- **Alert** (`appTrouble.ts`, `adminAlerts.ts` `appAlert`): asked when the admin opens, then at most hourly, and only again in a shop
  with an app connected. Never make it part of the 5-minute check.
- States (`apps/states.ts`): `resend` works but orders didn't go; `quiet` is a saved chat or ad ID in a shop whose cookie banner is
  off, so nothing can run. Those apps say "It's on", never "It's working": nobody has checked that anything arrives.
- `catalog.ts`: `words` (everyday search words), `off` (what Disconnect stops and what stays), `only` (couriers for one country),
  `job` and `best` ("Not sure which?"). `states.test.ts` checks each entry has them.
- `pnpm run test:apps` (`scripts/apps-check.mjs`) uses it as an owner would on a computer and a phone; `APPS_SHOTS=dir` saves pictures.
- Look at it: `/admin-fixture.html?page=settings/apps/anyapp&pasted=on` (two didn't go; `&again=refused`), `.../stallion&pasted=on`
  (stopped with orders waiting), `.../klaviyo` (which one, and Mailchimp already connected).
