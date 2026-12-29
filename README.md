# LMB Platform

The platform behind Colophon, the shop and stockroom subscription. Every shop lives in one shared Firebase project, each in its own folder (`docs/shared-system.md`).

The shop and the stockroom used by the platform are copies in `apps/`:

- `apps/shop/`: the product's shop, a copy of [LyricalmyricalWebsite](https://github.com/lyricalmyricalbooks/LyricalmyricalWebsite).
- `apps/stockroom/`: the product's stockroom, a copy of [lyrical-inventory](https://github.com/lyricalmyricalbooks/lyrical-inventory).

Julian's own website and stockroom repos are never changed for the platform; they must keep working in all circumstances.



## What lives here

| Folder | What it does |
| --- | --- |
| `.codex/` | Points Codex at the existing project guides in trusted checkouts. |
| `apps/` | Copies of the shop and the stockroom for the platform. Julian's own repos are never changed. |
| `setup/` | The shop maker. It creates a press's Firebase copy in numbered steps, each safe to re-run. |
| `server/` | The platform's server program, hosted in the platform project: the web door every `/api` address goes to, and the scheduled jobs. How to put it online is in its README. |
| `clients/` | The platform's real connections to Google (Firestore, the registry, sign-in for the test owner), each tested with a fake `fetch`. |
| `release-check/` | The full purchase every update must pass on the test shop: buy, stock drop in the shop and stockroom, email, refund. |
| `releases/` | Notes on how a new shop and stockroom version reaches every press. |
| `status/` | The public status page: whether pages, checkout, payments and backups are working, counted across shops and naming none. |
| `services/support/` | The support inbox: presses ask from their account page, the platform team answers from the control room, and every answer is emailed. |
| `services/health/` | Checks every shop's pages, checkout, payment events and backups every 15 minutes, emails the platform when one fails, and backs up what the shops don't each night. |
| `services/release-runner/` | Builds a release once and sends it to the test shop, then every other platform shop; stops and rolls back at the first failed check. |
| `control-room/` | Platform admin: every shop's health, plan and version, and a logged "act as this shop" button. |
| `services/marketplaces/` | Lists shops' products on eBay and Amazon, keeps stock and prices in step, and brings the orders back. Off until switched on (`docs/marketplaces.md`). |
| `services/payments/` | The one service that holds the Stripe platform key. It handles checkout and Stripe events for all shops. |
| `services/billing/` | Each press's Colophon plan (shop, stockroom or both) on the platform's own Stripe account: free trial with no card, card, cancel, plan changes and the billing emails. |
| `services/email/` | The one service that holds the email sender key. |
| `services/trial-tips/` | Setup tips by email on days 2, 4, 7, 21 and 60 of a press's trial, each for the next step of their shop's setup guide they haven't done; tips can be turned off, billing emails can't. |
| `services/domains/` | A press's own web address from their shop's settings: saved, allowed to call the shop's server code, served by Firebase Hosting, then registered for Apple Pay and Google Pay. |
| `google/` | Connect Google: one sign-in links the press's Analytics, Search Console, Google Shopping, own web address, email sending and the optional extras, and one teardown undoes it on the closing timeline. Off until switched on. |
| `services/accounting/` | The QuickBooks link: a press connects their QuickBooks company from their shop's settings and each night's sales, refunds, card fees and payouts are sent once. Off until switched on (`docs/accounting.md`). |
| `services/costs/` | What each shop costs the platform: Google's bill per shop project from the billing export, next to what the shop pays, for the control room's Costs page and the spend guards. Waits for the billing export to be switched on. |
| `services/tax-rates/` | The full US sales tax rate for each address (state, county, city, districts) from the states' own free files, built monthly and published on the platform site for the shops' checkout. |
| `services/export/` | A press's data, on request: every collection of its shop and stockroom as spreadsheet files and one zip, with a download link emailed to the owner that works 7 days. |
| `see-your-shop/` | See your own shop: type the address of the shop you have (or a name and three photos) and see it in our websites before signing up. |
| `signup/` | Sign-up, plan choice and billing. |
| `accounts/` | One sign-in for every shop a person belongs to: the shop switcher, and invites with a role for each shop's team. |
| `waitlist/` | The public website's look, script and pictures (its pages are in `site/pages/`), and the waitlist it shows while sign-up is closed. |
| `site/` | The platform's live web site at https://lmb-platform-prod.web.app: every platform page built into one folder and put live by GitHub on every merge to main. `site/pages/` draws the public website in English and French. |
| `help/` | Plain answers to the questions presses ask most, one for every first-week step, and what our help includes, as one static page with search. |
| `experts/` | A page of independent people for the work help doesn't cover (design, photos, packing, bookkeeping, writing); no booking, payment or fee here. |
| `terms/` | The terms, privacy policy, data agreement and shutdown promise on one page, with the version sign-up records. |
| `plain-words/` | The list of words no press may read (Firebase, key, webhook and the rest), and the tests that read the sign-up, account, billing and help pages, the setup steps, the emails, the shop's admin and the stockroom against it. Also a phone-width check of the press-facing pages. |
| `demo/` | `npm run demo`: the test shop, admin, Studio and stockroom on your own computer, against the Firebase emulators (`docs/demo-shop.md`). |
| `walkthrough/` | `npm run walkthrough`: a start page linking every page as the platform owner and as a press (the control room, waitlist, sign-up, account and Plan & billing) on made-up data on your own computer, no emulators needed (`npm run walkthrough:all` also starts the demo); also the whole platform put together with pretend services, which the road test (`road.test.js`) walks. |
| `screens/` | The screen finder: the full list of screens, pop-ups, menus, emails and printed pages, photos of every one on practice copies, and the before-and-after check that stops a redesign being called finished with anything left over. |
| `shared/` | What the shop and the stockroom share, written once and copied into both: the admin look (`shared/admin-look/`, colours and Pressroom styles, `docs/admin-look-plan.md`). |
| `profile/` | The shop profile format: what differs between shops, read by both apps when the page opens. |
| `docs/` | Decisions and plans: `code-plan.md` (the build order, one pull request per line), `shop-setup.md`, `payments.md`, `test-shop.md`, `name-and-domain.md`, `first-hour-test.md`, `demo-shop.md`, `accounting.md`, `run-book.md` (what to do about each alert, and how to pause a shop, refund a fee, restore a backup and stop a release), `decisions.md`. |
| `openspec/` | Build specs for each phase in `docs/phases/implementation-plan.md`: one folder per change under `changes/` (proposal, design, tasks), finished ones moved to `changes/archive/`, and the agreed behaviour in `specs/`. |

The plan behind all of this is the "Press platform build plan" doc.

## Launch readiness

Run `npm run --silent launch:inventory` to list published pages, platform module reachability, conditional services and the twelve launch journeys. See [the release checklist](docs/launch-readiness.md) for evidence and rollback.

## Checks

```bash
npm test
```

CI runs the same check on every pull request.

> This repo is public for now. Make it private before the first paying press.
