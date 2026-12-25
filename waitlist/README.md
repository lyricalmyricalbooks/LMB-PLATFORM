# Waitlist

The public website's browser files, and the waitlist it shows while sign-up is closed. The pages themselves are drawn by
`site/pages/` (English and French) and published at `/`, `/pricing`, `/websites`, `/services`, `/bookshops/`, `/retail/`
and `/fr/…`; there is no `.html` in this folder.

- `site.css`: the whole look of those pages, separate from `shared/admin-look`.
- `site.js`: the menu, the prices put right from `/api/plans`, the waitlist's email box while sign-up is closed, the
  "New shops are paused" line. With no answer the page stays as built.
- `bill.js`: what a month of a shop costs from its visits, orders, things for sale and newsletters. The one home of
  Google's prices and the exchange rate; `services/billing/runningCost.js` reads them from here.
- `estimate.js`: the pricing page's calculator. `site/pages/pricing.js` draws the page with the same functions.
- `pricing.js`: what `site.js` does with the plans answer, proven by `pricing.test.js`.
- `seeShop.js`: the "See your own shop" box on the Websites page.
- `offeredWebsites.js`: takes a website off the Websites page while the control room isn't showing it to shops.
- `pictures/`: real pictures only (`docs/front-page-pictures.md`).
- `frontPage.js`: the email handed to the front door (`join/`) through session storage, never the address bar.

`signup.js` is the sign-up handler. It checks the form, quietly ignores bots (the hidden `website` field), and stores
each email once, keyed by a hash of the address so the record id doesn't show it. It uses only browser built-ins, so the
page runs it directly.

Sign-ups are stored in Firestore in the platform's own Firebase project, `lmb-platform-prod` (database in Montréal,
delete protection on), which is separate from every shop's project. There is no server: `firestoreStore.js` adds each
sign-up straight from the page, and `firestore.rules` only lets the page add a well-formed record under the right id.
Nobody can read, change or delete sign-ups through the web; the owner reads them in the Firebase console. A repeat email
is refused by the database and counts as done. `config.js` holds the project's public web values; empty `projectId`
switches the form off.

Check it: `npx firebase-tools@15.32.1 emulators:exec --only firestore --project demo-waitlist "node firestore-emulator.mjs"`
(CI job `waitlist-rules`).

Publish it: GitHub does, on every merge to main, as the front page of the whole platform site (`site/`, with the
rules in this folder). This folder's `firebase.json` is no longer used for a deploy.

The product is called Colophon (`page.test.js` keeps the page on that name). Which domain to buy: run
`node waitlist/domain-check.js` (it only reads, over RDAP) and see `docs/name-and-domain.md`.

Copy rules: never name a rival shop platform, never type a price or a trial length into a page (`site/pages/index.js` takes
them from the platform's settings), and nothing about the Helper until `site/pages/switches.js` says it is open.
