# Google link

**Connect Google** (code plan 6.17 and 6.20). The press signs in with their Google account and allows Colophon once.
One connect job then links everything Google for their shop. One teardown job undoes it on the closing timeline
(plan 6.8). Plain Node 22 ES modules, no packages. Google is called over its REST services with an injected `fetch`.
Tests use a pretend Google (`fakes.js`). **Off unless `GOOGLE_CONNECT_ENABLED=true`.** While it is off, every shop keeps
its older Google Analytics card.

## What one sign-in connects (`connect.js`)

| Step | What happens | Where it is kept |
| --- | --- | --- |
| `firebase` | The shop's own project (made and owned by Colophon) is ready, and its reporting account is named | `google.firebase` |
| `analytics` | A property and web stream in the press's own Analytics account. The measurement ID goes to the shop, where the existing tag and consent rules take over. The property number goes to the admin-only settings. The shop's reporting account becomes a Viewer, so the Overview shows Google's figures | `google.analytics`; the shop's `settings/website.analytics.ga4MeasurementId` and `adminSecrets/googleAnalytics.propertyId` |
| `domain` | The press's own address, once one opens the shop (`services/domains`) | `google.domain` |
| `searchConsole` | The shop's address, verified through a file on its own pages. The own address too, verified through a record that the domain's Allow step adds (plan 6.15). The shop's reporting account becomes an owner, so the existing Search Console code in the shop (`apps/shop/functions/searchConsole.js`) reads it. The sitemap is sent | `google.searchConsole`; the shop's `adminSecrets/googleAnalytics.searchConsoleSite` |
| `merchantCenter` | The press's Merchant Center account (made in their name when they have none), the shop's book feed (`/google-merchant-feed.xml`) as its daily product source, and free listings | `google.merchantCenter` |
| `email` | The press's Gmail, once Julian switches that on. Otherwise Colophon's Google mailbox with the press's name | `google.email`, `gmailSender`, `emailSender` |
| `drive`, `youtube`, `calendar`, `businessProfile`, `ads` | The extras, each one tick box on the same Allow page: nightly backups to a folder the press owns, trailers from their channel, an events calendar, their Maps listing, a link from the book feed to Google Ads (never spends) | `google.<extra>` |

The registry row's `google` also holds `accountEmail`, `connectedAt`, `closedAt`, `deletedAt` and
`steps: [{ step, state: "done" | "failed" | "waiting", at, detail }]`. Each step is also written to the shop's audit log
(`record.js`).

- **Re-runnable.** Each step first reads the registry row and Google, and changes only what is missing. A re-run that
  finds nothing to do writes nothing, not even to the audit log.
- **Skippable.** Google lets the press untick any part on its Allow page. A part whose permission wasn't given waits and
  changes nothing. "No" on the whole page leaves the shop exactly as it was.
- **Plain words.** Every step's `detail` is shown to the press and in the control room, so it never names a technical
  term.

## What the shop can ask for after connecting (plan 16.1, 16.2)

| Door call | What it does | Permission |
| --- | --- | --- |
| `google.productProblems` | Lists the books Google Shopping turned down or demoted, with the reason (Merchant API v1 product status). Reads only | `content`, already asked |
| `google.shelf { do, codeDone }` | In stock near you, on or off: adds the shop's second file (`google-local-inventory.xml`) as a local source, asks to link the Google Maps listing (the owner accepts Google's email), sets up free local listings and asks for the shelf check once the listing is linked and has the shop code. Safe to repeat: it does only what is missing | `content`, already asked |
| `google.sheetSync { tabs: { Stock, Sales, Expenses } }` (or `{ rows }` for Stock alone) | Makes one spreadsheet, "<press> stock from Colophon", in the press's own Drive the first time and rewrites its tabs after that (Sales and Expenses up to 5,000 lines each; an older sheet gets missing tabs added, and tabs the press made are left alone). Cells are written as plain text (never formulas). A sheet the press deleted is made again on the next send. Never deleted by the platform | `drive.file` (Google labels it non-sensitive), the Drive box |
| `google.sheetRead { spreadsheetId, sheet?, gid? }` | Reads one tab of a Google Sheet the press pasted the link of (plan 23.42): the tab named, else the one the link's `gid` points at, else the first visible tab with anything in it. Answers the sheet's title, its visible tabs and the cells as text (up to 10,000 lines of 100 cells). Never changes the sheet. `available: false` until reading is allowed | `spreadsheets.readonly` (sensitive, not restricted), asked with the Drive box |
| `google.bookingEvent { id, title, start, end, location?, details?, meet? }` | Puts one booking into the shop's Colophon calendar (the one the Calendar box made), under an id made from the shop and the booking, so a move replaces it and another shop's booking never lands on it. With `meet`, Google adds a Meet call and the link is answered; the same request id keeps the same link on a move. No guests are added and Google sends no invitations (`sendUpdates: none`). `available: false` until the Calendar box is ticked and allowed | `calendar.app.created` (later round), the Calendar box |
| `google.bookingEventRemove { id }` | Takes that booking's event away; one already gone is fine | same |
| `google.personLink { person }` | A sign-in link for one person on a services shop's team (Services plan 2, B6), to pass on to them. It asks only for the sign-in basics and `calendar.freebusy`, with that person's own Google account; it lasts a day and is used once. They land on a short page from the platform (`teamCalendarPage.js`), not the shop's admin. Their grant is sealed apart from the shop's (`googlePeople/<shop>__<person>`) and the person is listed in the row's `google.people`. `available: false` until the later round is on | `calendar.freebusy` (later round), asked of that person alone |
| `google.peopleStatus { people }` | Which of these people are linked, with which account, and whether Google ended it | none |
| `google.peopleBusy { people, from, to }` | Each person's busy times on their main calendar between two moments up to 62 days apart (only busy or free, never what). `[]` for someone not linked, `null` for someone linked whose calendar couldn't be read, so the shop keeps what it had | `calendar.freebusy` |
| `google.personDisconnect { person }` | Forgets that person's link and gives Colophon's access back to their account, unless it is the shop's own account or another linked person's here (Google keeps one grant per account). Closing the shop forgets every person's link (`giveBackAccess`) | none |

The shop's server builds the rows itself from the stockroom (`apps/shop/functions/googleConnect.js`); the browser never supplies them.

## Teardown (`teardown.js`)

| Stage | Steps |
| --- | --- |
| pause | nothing |
| closing (60 days paused, the press leaves, or the press presses Disconnect) | `stopFeed` (the book feed leaves Merchant Center, the Ads link goes), `stopTag` (the tag stops; the shop's reporting account leaves Analytics and Search Console), `stopGmail`, `stopExtras`, `giveBackAccess` (Google revokes Colophon's grant) |
| deletion (after the 90 days and the 30- and 7-day emails) | `removeDomain` (the own address and its email records, through `domainsCall`), `deleteFirebase` |

The press's own Analytics, Search Console, Merchant Center, Drive, YouTube, Calendar, Business Profile and Ads accounts
are never deleted, so their history leaves with them.

**Plugging it into the closing sweep (`closing.js`).** `googleClosing({ teardown, registry, shopFirebase })` gives the
two things the hosted sweep is built with: `hooks` (`onClose` runs the closing steps; `beforeDelete` runs the deletion
steps) and `projects` (the sweep's project deleter, which skips a project the teardown has already deleted):
`createClosingSweep({ ..., hooks: google.hooks, projects: google.projects })`. `teardownBeforeDelete` refuses
(`{ refused: true }`, nothing deleted) unless the registry row shows the deletion is due:
`closing: { closedAt, deleteAfter, warned30At, warned7At }`, with both emails sent and `deleteAfter` passed
(`deletionDue`). A failed deletion step refuses too, so the sweep tries again on its next run; a failed closing step is
recorded and shown in the control room with Run again, and never holds up the timeline.

**As hosted (`hosted.js`, 12 November 2026).** The server builds the link with the platform's web address service
(`domainsBridge(domains)`, so Google's proof lines and the email sending lines go in through it), and its
`closingHooks` are `onClose` (only for a shop that connected Google) and `beforeDelete` (every shop, so each deleted
shop's own address comes off). A shared shop's project is the shared one, so `deleteFirebase` never deletes it.

## The control room (`status.js`)

`googleStatus(shopId)` gives the stage (not connected, connected, closed, deleted), the account, each part and every
step with `canRunAgain`. `runAgain(shopId, step)` runs one connect or teardown step again. A deletion step never runs
before `deletionDue`.

## Doors (`service.js`, `http.js`)

| Door | Who knocks | What it checks |
| --- | --- | --- |
| `POST /shop` | the shop's server (`apps/shop/functions/googleConnect.js`, `PLATFORM_GOOGLE_URL`) | `X-Shop-Id` plus `Authorization: Bearer <shop service key>`, like the other platform services |
| `GET /google/oauth` | Google, sending the press back with `code` and `state` | the one-use state (15 minutes) |

The shop's calls: `google.status`, `google.connectLink { returnUrl, extras }`, `google.tryAgain { step }`,
`google.turnOff { extras }`, `google.disconnect`.

**One Google account per shop (4 November 2026).** Every part runs on the one grant. Once a shop is connected, Google's
page opens on that account (`login_hint`), and a sign-in that comes back with a different account changes nothing: its
new access is given straight back and the shop is sent back with `?google=other_account`. Switching extras off needs no
new sign-in (`google.turnOff`): the grant stays, the extras' records get `stoppedAt`, their steps leave the list, and the
Ads link to the book feed comes off. Saving fewer extras through Google's page stops the ones left off the same way.
Switching one on again goes through Google's page once, on the same account.

## Files

- `shelf.js`: In stock near you (`google.shelf`): the shelf file, the Google Maps listing's link and Google's shelf check.
- `connect.js`, `teardown.js`, `status.js`, `record.js`: the jobs and how they record. `closing.js`: the teardown as the closing sweep's hooks.
- `service.js`, `http.js`: the doors. `index.js`: `createGoogleLink(...)` puts it all together.
- `googleApi.js`: the Google client. `endpoints.js`: every Google address and permission, with its reference page.
- `tokens.js`: the press's tokens, sealed with `../services/payments/tokenSeal.js` (key `GOOGLE_TOKEN_KEY`) and bound
  to the shop.
- `domainBridge.js`: `domainsCall`, the one way in to `services/domains`. Until the domain service can add records
  (plan 6.15), it answers `{ waiting: true }` and the part that asked waits.
- `gmail.js`: `gmailSend` for the email service, once Gmail sending is switched on. It keeps a per-day count and stops at 80% of Gmail's daily limit (500 for a free address, 2,000 for Workspace); the email goes the usual way until the next day (plan 15.24).
- `config.js`: the settings. `fakes.js`: pretend Google, shop project, domain service and stores. `google.test.js`.

## Settings

`GOOGLE_CONNECT_ENABLED`, `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URL`, `GOOGLE_TOKEN_KEY`,
`GOOGLE_GMAIL_SENDING` (off), `GOOGLE_BUSINESS_PROFILE` (off), `GOOGLE_ADS_DEVELOPER_TOKEN` (none: no Ads box). They
live in this service's environment only.

### The "is Google ready" check (plan 15.4)

`readiness.js` lists what only Julian can do outside the code, in plain words: Google approved the sign-in screen
(`GOOGLE_SIGNIN_APPROVED=yes`), Colophon's Merchant Center account registered and its number saved
(`GOOGLE_MERCHANT_REGISTERED=yes` and `GOOGLE_MERCHANT_PROVIDER_ID`), the service versions checked in the last 90 days
(`VERSION_CHECKS` in `endpoints.js`, automatic) and a separate test project (`GOOGLE_TEST_CLIENT_ID`). **With
`GOOGLE_CONNECT_ENABLED=true` the settings refuse to load until every item is done** and name what is missing;
`GOOGLE_READY_CHECKS=off` skips the check for practice runs with the pretend Google. The control room's Switches page
shows the same list (`GET /api/control/google-ready`). `registerMerchantDeveloper` makes the one-time Merchant
registration call (account and developer email); its path and body follow Google's guide and are confirmed by the
first real run (plan 15.7).

### Switched on by Julian

1. Make Colophon's Google app (a Web sign-in client). Turn on Analytics Admin, Site Verification, Search Console,
   Merchant, Drive, YouTube Data and Calendar in the platform project.
2. Have Google approve the sign-in screen for those permissions (Go-live plan). Then set the keys and
   `GOOGLE_CONNECT_ENABLED=true`.
3. Gmail sending: sending is a "sensitive" permission, so it goes through the same review of the sign-in screen (no
   yearly outside review). Once that is approved, set `GOOGLE_GMAIL_SENDING=on`.
4. Google Shopping: make Colophon's own Merchant Center account (home page verified), register the platform project
   with it once (`registerGcp`), then set `GOOGLE_MERCHANT_PROVIDER_ID` to that account's number. Without it Google
   Shopping waits.
5. The second round of extras (YouTube, Calendar, Business Profile, Ads) is off at launch so the first review asks for
   as few permissions as possible. After it, set `GOOGLE_LATER_EXTRAS=on`.
6. Business Profile: once Google grants Colophon access to its Business Profile tools, set `GOOGLE_BUSINESS_PROFILE=on`.
7. Ads: Google ended developer tokens on 9 September 2026. Once the platform project has an Ads access level, set
   `GOOGLE_ADS_ACCESS` to `explorer`, `basic` or `standard`.

## Hosted (11 November 2026)

The link runs on the platform's web server (`hosted.js`, mounted by `server/world.js` at `/api/google`): shops call
`POST /api/google/shop`, Google sends presses back to `GET /api/google/oauth`. Every shared-system shop's server gets
`PLATFORM_GOOGLE_URL` (`services/release-runner/shared.js`). Tokens are kept in `googleConnections`, sign-in states in
`googleStates` (platform database). A shop's settings are written into its own folder (`shops/<id>/settings/website`,
`shops/<id>/adminSecrets/googleAnalytics`), and Search Console's proof file into `shops/<id>/site/` in the project's
bucket, which the front door serves (`/google<hex>.html`).

**Keys:** three optional secrets in `lmb-platform-prod`'s Secret Manager (`GOOGLE_SECRETS` in `config.js`):
`google-client-id`, `google-client-secret` (the Google app's Web client) and `google-token-key` (32 random bytes,
made once by a command, never typed). Without them every shop's Google page says "coming soon". The redirect address
defaults to `<PLATFORM_URL>/api/google/oauth`.

**Testing mode:** with the keys and without `GOOGLE_CONNECT_ENABLED=true`, only the shop with `testShop: true` gets
Connect Google, for the test users listed on Google's sign-in screen. Google ends a testing-mode grant after 7 days, so
the test shop then shows Reconnect. After Google's review, `GOOGLE_CONNECT_ENABLED=true` opens it to every shop.

**Access:** the `platform-api` account needs `roles/datastore.user` and `roles/storage.objectUser` on each shop
project (`lmb-test-shop`, the live shared project). A person grants them once; the deploy never changes access.

## Not yet

- The deletion-stage hooks on the hosted sweep (the closing stage is wired: `closingHooks` in `hosted.js`), and the nightly Drive backup.
- Hosting the domain service, so `domainsCall` reaches `applyRecords` / `removeRecords` / `removeDomain` for real (plan
  6.15 built them in `services/domains`; teardown passes `deleting: true`).
