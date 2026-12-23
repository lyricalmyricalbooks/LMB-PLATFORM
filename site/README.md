# site/

The platform's live web site, https://lmb-platform-prod.web.app, put live by GitHub on every merge to main
(`.github/workflows/deploy.yml`, also "Run workflow" on the Actions tab).

- `pages/` draws the public website (front page, pricing, websites, services, books, shops and markets, not found) in English
  and French. Each page is one file; `layout.js` holds the bar, the last tile and the footer, `switches.js` the one switch
  that shows the Helper. Prices come from the platform's settings, never typed. Its look and script are in `waitlist/`.
- `build.js` builds everything into `site/out`: those pages, and from the other pages' own folders
  the front door (`/join/`), See your own shop (`/see-your-shop/`), sign-up, account and Plan & billing, help, terms, trust, status, the control room
  (`/control/`) and setup mode (`/app/`) and the designer before a store (`/design/`), both from `pnpm run build:setup` in `apps/shop`. Only files a page loads are copied;
  a page that reaches a server file stops the build. `--api` sends `/api/**` to the server and turns on the pages'
  plans and sign-up links; the deploy adds it only once the server (`server/`) is live.
- `seo.js` is what search engines and link previews see: every page Google may list gets its one real address (the
  front page's copy at `/waitlist/` points at `/`), a share preview with `share.png`, and the front page Colophon's
  business label. The build writes `robots.txt` and `sitemap.xml` from the same list. Moving to Colophon's own
  domain means changing `SITE_URL` there.
- Pages whose words a script draws from fixed text (the trust page) are drawn into the page at build too
  (`DRAWN_AHEAD` in `build.js`), so AI search crawlers, which don't run scripts, read them.
- `check-live.js` opens every page on the live site after a deploy and fails the run if one is missing.
- `github-access.sh` lets GitHub deploy, once (below).

Check it: `npm test` (`build.test.js`). Build it yourself: `node site/build.js`, then from `site/out`,
`npx firebase-tools@15.32.1 deploy --only hosting,firestore:rules --project lmb-platform-prod`.

## What each deploy does

1. Every platform test passes, and setup mode is built.
2. When the server's two link phrases are in Google's safe (the script below makes them) and the repository variable
   `SERVER_SETTINGS` holds `server/env.example.yaml`'s lines with real values, the server goes live
   (`server/deploy.js --apply`, then the schedules). The email and Stripe keys are optional: until they are added,
   those parts say "not connected". Until then the run's summary says what it is waiting on, and the pages go live
   without it.
3. The pages and the platform's database rules (`waitlist/firestore.rules`) go live.
4. `check-live.js` checks every page.

## Let GitHub deploy (once)

GitHub signs in to Google with its own short-lived identity: no key or password is stored anywhere. Only this
repository's main branch can use the `github-deploy` account, and only in `lmb-platform-prod`.

1. Open Cloud Shell for the platform project, signed in as its owner:
   https://shell.cloud.google.com/?project=lmb-platform-prod&show=terminal
2. Paste this line and press Enter:
   `curl -fsSL https://raw.githubusercontent.com/lyricalmyricalbooks/LMB-PLATFORM/main/site/github-access.sh | bash`
3. When it says Done, the next merge (or Run workflow) deploys.

The pages need no billing on the project. The server (Cloud Run, Cloud Build, Secret Manager, Cloud Scheduler) does:
without a billing account the script leaves those off and says so; add billing and run it again for the server's part.
Safe to run again. With billing it also makes the server's two link phrases (`trial-tips-secret`, `checkup-secret`) as
random values, gives Cloud Build the roles `server/README.md` mentions, and turns on Identity Platform with
authenticator-app two-step sign-in (the control room asks for it). Google sign-in itself is one switch in the Firebase
console: Authentication, Sign-in method, Google, Enable.

## The test shop

The platform's own test shop lives in the shared test project `lmb-test-shop` (made once by hand), as the folder
`test-press`, at lmb-test-shop.web.app (docs/shared-system.md, phase 8). After the script above has run with that
project there (section 7), turn on Google sign-in once in that project's Firebase console (Authentication, Sign-in
method, Google, Enable), then press **Run workflow** on the "Make the test shop" workflow
(`.github/workflows/test-shop.yml`). It runs `setup/make-test-shop.js`: it readies the project for shops, sends it its
first release (rules, the shared server, the one site), then makes the test shop with the shared shop maker's steps:
its sign-in list, record, address, five sample books and the platform admin as its owner. Run it again any time: it
resumes where it stopped. Payments and the welcome email wait until those services are connected. The test shop from
before the shared system (`lmb-test-shop`, with the project to itself) is marked abandoned; its data stays.
