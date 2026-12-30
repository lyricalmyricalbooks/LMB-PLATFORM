# server/

The platform's server program, hosted in the platform project `lmb-platform-prod` (code plan 15.6). It runs the
platform's own services for real: sign-up, accounts, billing, payments, email, the control room and every scheduled job.
Automated tests use simulated Google and Stripe services. Check the deployment workflow and the Control Room for current operational evidence.

## Two servers, one program

One program (`main.js`) starts as one of two Cloud Run services in Montréal (`northamerica-northeast1`), chosen by
`PLATFORM_ROLE`:

| Service | Who can reach it | What it does |
| --- | --- | --- |
| `platform-api` | Anyone. The waitlist site (https://lmb-platform-prod.web.app) sends `/api/**`, `/tips/off` and `/checkup/off` to it (`waitlist/firebase.json`). | The web door: every `/api` address the walkthrough has, plus Stripe's events and the emails' turn-off pages. |
| `platform-jobs` | Only the scheduler's own account (`platform-scheduler`). Anyone else gets 401 or 403 from Google before the program sees the call. | `POST /jobs/<name>` runs one scheduled job, records the run, and answers 200, or 500 when the run failed. An unknown name answers 404. |

Plain `node:http`, no npm packages. Google sign-in tokens come from the machine's own metadata server
(`metadata.js`), never from a key file. Keys come from Secret Manager, which Cloud Run hands to the program as settings.
Billing defaults to test mode and rejects live Stripe credentials there. See [production readiness](../docs/launch-readiness.md) for the separate live deployment and public opening checks.

## The web door's addresses

| Address | Goes to |
| --- | --- |
| `POST /api/billing/events` | Stripe's plan events (services/billing) |
| `/api/payments/...` | The payment service: shops' calls, `/api/payments/stripe/events`, Square's sign-in and events |
| `POST /api/email/shop` | Shops sending an email through the platform (services/email) |
| `GET /tips/off`, `GET /checkup/off` | The "stop these emails" links in trial tips and the monthly check-up |
| everything else under `/api` | The same routes as `walkthrough/world.js`, through `signup/api.js` (sign-in checked with Google's keys, fair-use limits, new-device alerts). `world.test.js` fails if the two lists drift. |

## What is real and what isn't connected yet

Real, in the platform project's Firestore: the shop registry and audit log, sign-up accounts and sign-ups, fair-use
counters, the waitlist and its invites, plans, subscriptions and billing events, payment events (each handled once), the
per-order fee ledger, memberships and team invites (`teamInvites`, kept apart from the waitlist's `invites`), access
requests, support, repairs, recoveries, devices, activity, income history, job runs, delivery numbers, notes, messages
to presses, data-export requests, trial-tips and check-up records, and each shop's and stockroom's own data read with the
platform's token. Real outside services: Google sign-in links, the sign-in check, email through Google (Gmail, once `GMAIL_SENDING` is on) and Stripe (test mode).

Not connected yet (`notConnected.js`). Each answers in plain words, never with made-up data:

| Piece | Waits on |
| --- | --- |
| Making new shops | `SHARED_SHOPS_PROJECT` and `SHARED_SHOPS_DOMAIN` in `env.yaml` (the shared system, `docs/shared-system.md`): with both set, a shop is made in seconds in the shared project and the Launch page shows making shops on |
| Putting a shop's pages live again, rolling back, self-checks | The release runner's hosted home (4.1) |
| Opening a shop's admin from the control room | A support sign-in per shop, after 15.5 and 15.7 |
| Downloading all of a shop's data | The export bucket and its download links (19.16) |
| Keeping a product file until the shop opens | Set IMPORT_BUCKET and IMPORT_SIGNER_ACCOUNT after the private bucket is provisioned. See the setup notes below. |
| Deleting a closed shop's project | Your go, once the organization exists |
| Deleting a closed app's records after its 90 days | Server access to each shop's project, after 15.5 (until then the Apps closing list shows each one waiting) |
| Marking a closing email that bounced | Reading returned mail in the platform's Google mailbox (Gmail has no delivery events) |
| Web addresses for shops | Nothing for a press's own domain: `/api/domains` and the `web-addresses` job always run (`services/domains/hosted.js`), for every shop in a shared project. The server's account needs Firebase Hosting Admin and Firebase Authentication Admin on each shared project (the test one too). Free addresses need `SHARED_SHOPS_DOMAIN`; a free address's lines are written once `SHOP_ADDRESS_ZONE` and `SHOP_ADDRESS_ZONE_PROJECT` name its Cloud DNS zone |
| QuickBooks | The platform's QuickBooks app keys (`docs/accounting.md`) |
| Facebook & Instagram, Pinterest and TikTok | Each network's app keys and `SOCIAL_ENABLED` (`docs/social.md`): `/api/social` already answers "off" |
| What each shop costs | Google's billing export to BigQuery (the Costs page shows its empty state) |

## The schedules

`schedules.js` turns each job in `services/jobs` into a Cloud Scheduler job, `platform-<name>`, in Toronto time.
`setup-schedules.js` creates or updates them and pauses the four that can't run yet.

| Job | When | |
| --- | --- | --- |
| health-checks | every 5 minutes | on |
| shop-maker | every minute | paused |
| ads | every hour | on (reads each running ad; does nothing until `ADS_PLACES` names a place) |
| shop-pages | every 5 minutes | on (starts a drawing run on Google when a shop changed: `services/release-runner/drawing.js`) |
| web-addresses | every 10 minutes | paused until the shared system is on |
| press-messages | every hour, at 7 past | on |
| letters | every 5 minutes | on (one small read unless a message was just approved) |
| nightly-backups | 01:00 | on |
| keep-times | 01:30 | on |
| closing | 02:00 | on |
| dropped-apps | 02:15 | on |
| income-record | 02:30 | on |
| self-checks | 03:00 | paused |
| bookkeeping | 03:30 | on (warns QuickBooks owners before their connection ends) |
| connection-check | 03:45 | on (asks Google about each connected shop; the Shops page lists every Google, QuickBooks and social connection that stopped working) |
| trial-tips | 09:00 | on |
| shop-checkup | 10:00 (each shop gets one a month) | on |
| deletion-note | 08:00 on Mondays (only when a closed app's records go that week) | on |
| weekly-summary | 08:10 on Mondays | on |
| morning-note | 07:30 | on |
| autopilot | every 15 minutes | on |
| restore-drill | 04:00 on the 1st of each month | on (only asks for it: GitHub's "Shared system" workflow does it, `services/health/drillRequest.js`) |

A daily or monthly job is tried twice more if Google can't reach it; a frequent one just waits for its next turn. A late
or failed job emails `HEALTH_ALERT_TO`.

## Files

`http.js` (reading requests, safety headers), `verifyIdToken.js` (the sign-in check), `metadata.js` (Google tokens),
`world.js` (every piece put together), `jobs.js` (one runner per job), `schedules.js` and `setup-schedules.js`,
`main.js`, `Dockerfile`, `.gcloudignore`, `cloudbuild.yaml`, `deploy.js`, `env.example.yaml`, `smoke.js`. The pretend
Google for the tests is `fakes.js` and `clients/fake-firestore.js`.

## Your steps, once

GitHub now does steps 3 and 4 on every merge to main, as soon as the five secrets exist and the repository variable
`SERVER_SETTINGS` holds step 2's lines (`site/README.md`). The steps below are the same thing by hand.

Each command prints what it would do and changes nothing. Add `--apply` to do it. Every step is safe to run twice.
Run them from the repo's top folder, signed in with `gcloud auth login` as an owner of `lmb-platform-prod`.

1. **Store the five passwords the server needs in Google's safe.** In the Google Cloud console for `lmb-platform-prod`,
   open Secret Manager and create these secrets, each with its value as the first version:
   - `stripe-platform-test-key`: the platform Stripe account's test secret key (`sk_test_...`). Never the live one.
   - `stripe-billing-webhook-secret`: the signing secret of the plan-events address (step 6).
   - `stripe-connect-webhook-secret-test`: the signing secret of the Connect events address (step 6).
   - `trial-tips-secret` and `checkup-secret`: any two different random phrases of 16 characters or more.

   The two Stripe signing secrets only exist after step 6. Put a placeholder in first, then add the real value as a new
   version and run step 3 again.
2. **Fill in the server's settings.** Copy `server/env.example.yaml` to `server/env.yaml` (it is never committed) and put
   in your addresses: who may open the control room, where alerts go, and the platform's web address. No passwords go
   in this file; the deploy refuses one that looks like a key.
3. **Put the server online.** Run `node server/deploy.js` and read the plan, then `node server/deploy.js --apply`. It
   makes the three service accounts and their roles, checks the secrets exist, lets both servers send email as `platform-mail` and prints its client id, builds the program, starts both
   servers and sends the platform site's `/api` addresses to the web server (`site/build.js --api`).
4. **Switch on the schedules.** Run `node server/setup-schedules.js`, then `node server/setup-schedules.js --apply`.
5. **Check every door.** Run `node server/smoke.js --jobs-url <the platform-jobs address>`. The address is on the
   console's Cloud Run page, next to `platform-jobs`, and step 4 prints it too. Every line must say ok. It also checks
   the jobs server turns strangers away.
6. **Point Stripe at the server.** In the platform Stripe account (test mode), add two event addresses:
   `https://lmb-platform-prod.web.app/api/billing/events` (the plan events) and
   `https://lmb-platform-prod.web.app/api/payments/stripe/events` (Connect, events on connected accounts). Copy each
   signing secret into step 1's secret and run step 3 again.
7. **Tell the server how many hops sit in front of it.** Once, open `/api/plans` and look for `x-forwarded-for` in the
   web server's log. If it holds more than the visitor's own address, set `LIMIT_PROXY_HOPS` in `env.yaml` to the
   number of extra addresses and run step 3 again. The fair-use limits count visitors by that address.
8. **After the Google organization exists:** give the `platform-jobs` account its roles on the shops folder (it reads
   and backs up each shop) and run step 4 again. The shop maker, web addresses, self-checks and QuickBooks stay paused
   until their own code steps land.

If the build in step 3 stops with a permissions error, give the project's Cloud Build account the
"Artifact Registry Writer" and "Storage Object Viewer" roles once, then run step 3 again.

Live payments require separate approval and verified live event destinations. Keep test credentials for merchant setup.

## Email through Google

Every email (sign-in links, billing, receipts, the terms notice, alerts) goes out through the Gmail API from one Google
Workspace mailbox, `PLATFORM_SENDER_EMAIL` (notifications@ the platform domain). There is no sending key: the servers
sign in as that mailbox through the `platform-mail` service account (`services/email/gmail.js`). Julian, once:

1. **Google Workspace on the platform domain**, with a real (licensed) user `notifications@<domain>`. Make
   `support@<domain>` a group or an alias of yours so replies reach you.
2. **Prove the domain sends its own mail.** Workspace admin: Apps › Google Workspace › Gmail › Authenticate email:
   generate the DKIM key and add its TXT line at the domain's DNS, then press Start authentication. Add SPF
   (`v=spf1 include:_spf.google.com ~all`) and DMARC (`_dmarc` TXT `v=DMARC1; p=quarantine; rua=mailto:<you>`).
3. **Allow the mail account to send as the mailbox.** The deploy prints `platform-mail`'s client id. Workspace admin:
   Security › Access and data control › API controls › Manage domain-wide delegation › Add new: that client id, scope
   `https://www.googleapis.com/auth/gmail.send` only.
4. **Switch it on.** In the control room, Behind the scenes › Set up › Email: it checks each step above and has the switch
   (`services/email/switch.js`). `GMAIL_SENDING: "on"` in the repository variable `SERVER_SETTINGS` does the same from the
   next deploy, and wins.
   The control room's Launch page shows "Email through Google" ready.

Limits to know: a Workspace mailbox sends about **2,000 emails a day** (10,000 recipients). Over that, Gmail refuses for up
to 24 hours and the email is logged as failed (retryable). Shops whose own Gmail is connected send from it and don't
count. Google's rules forbid bulk marketing from Workspace, so shop newsletters should go from the press's own Gmail.
When the platform outgrows one mailbox, the next step is more mailboxes or Google's SMTP relay (10,000 a day each).

## Receipts by email (beta)

Each shop can get its own receipts address, `receipts+<shop>.<8 letters>@<platform domain>`. The owner forwards
receipts to it and checks them in the shop admin (Bookkeeping › Receipts) before any becomes an expense
(`services/receipts`). The addresses are plus-addresses of the same mailbox as above, so there is nothing to make per
shop, and nobody's own Gmail is read. Julian, once, after "Email through Google":

1. **Give the mailbox the receipts address.** Workspace admin: Directory › Users › the notifications user › Add
   alternate emails: `receipts@<domain>` (or set `PLATFORM_RECEIPTS_EMAIL` to another address of that mailbox).
2. **Let the mail account read that mailbox.** Workspace admin: Security › Access and data control › API controls ›
   Manage domain-wide delegation › the `platform-mail` line › Edit: add the scope
   `https://www.googleapis.com/auth/gmail.modify` beside `gmail.send`. It covers Colophon's own mailbox only.
3. **Switch it on.** Add `RECEIPT_MAIL: "on"` to the repository variable `SERVER_SETTINGS`; the next deploy carries it.
   The Launch page shows "Receipts by email (beta)" ready, and shops' "Opening soon" becomes "Set up".

A receipt is binned in the mailbox once the owner adds or dismisses it (Google deletes binned mail after 30 days). A
shop is handed at most 150 emails a day.

## Bank feed (beta, a paid add-on)

A shop adds the bank feed under Settings › Plan, connects its bank in Plaid's own window, and its bank transactions
arrive in Bookkeeping › Transactions to be matched to card payouts and expenses (`services/bankfeed`). Read-only: only
Plaid's "transactions" product is asked for. Plaid bills Colophon for every month a bank stays connected, so banks are
disconnected at Plaid when the add-on is turned off and, by the daily `bank-feed` job, when a shop is paused or closed.
The same job puts last month's add-on on each shop's next bill ("Bank feed, November 2026"): only for a month in which
a bank was connected, and nothing during the free trial.

Julian, once:

1. **Get the Plaid test keys.** Sign up at dashboard.plaid.com; Developers › Keys shows the client id and the
   **Sandbox** secret (pretend banks, free).
2. **Store three secrets** in the platform project's Secret Manager: `plaid-client-id`, `plaid-secret`, and
   `bank-feed-token-key` (32 random bytes in Base64: `openssl rand -base64 32`; it seals each shop's bank access).
3. **Switch it on.** Add `BANK_FEED: "on"` to the repository variable `SERVER_SETTINGS` (leave `PLAID_ENV` unset, or
   `"sandbox"`); the next deploy carries it. The Launch page shows "Bank feed add-on (beta)" ready, and each shop's
   Plan page gains the add-on. In the sandbox, Plaid's window takes the test sign-in `user_good` / `pass_good`.
4. **Real banks, later.** Ask Plaid for production access (Transactions, Canada and the US), store the production
   secret as `plaid-secret` and set `PLAID_ENV: "production"`.

Prices are settings, in cents: `BANK_FEED_PRICE_CAD` (400), `BANK_FEED_PRICE_USD` (300), `BANK_FEED_EXTRA_CAD` (150),
`BANK_FEED_EXTRA_USD` (100) for each bank past `BANK_FEED_INCLUDED_BANKS` (2). A shop can connect up to 6 banks.

## Text reminders (booking reminders by text, at cost)

A shop with Bookings switches on Calendar › Hours & rules › **Send reminders by text too**; clients who tick
"Text me reminders" and give a mobile number then get the reminder and the second reminder by text as well as email
(`services/texts`). Each text part is billed to the shop at cost on its next bill ("Text messages, November 2026"),
nothing during the trial. Until the keys are in, shops see "Opening soon".

Julian, once:

1. **Make a Twilio account** at console.twilio.com and buy a **toll-free number** (Canada and the US); fill in
   Twilio's toll-free verification form (business name, sample message, opt-out "Reply STOP"). Texts may be held
   until it is approved.
2. **Store two secrets** in the platform project's Secret Manager: `twilio-account-sid` and `twilio-auth-token`
   (Twilio console › Account info).
3. **Switch it on.** Add `TWILIO_FROM: "+1…"` (the number) and `TEXTS: "on"` to the repository variable
   `SERVER_SETTINGS`; the next deploy carries it and the Launch page shows "Text-message reminders" ready.
4. **Let clients answer (Y, C, M).** In Twilio's console, open the number › Messaging › "A message comes in": Webhook,
   `https://<platform address>/api/texts/inbound`, HTTP POST. Replies are checked against Twilio's signature, so
   nothing else is needed. Shops then see Calendar › Hours & rules › **Let clients answer by text**.

Prices are settings, in millionths of a dollar per text part: `TEXT_PART_MICROS_CAD` (16000) and
`TEXT_PART_MICROS_USD` (11600). Change them if Twilio's price changes.

## Shop cards in Google Wallet

Optional (`services/wallet`). One sign-up covers every shop, and no key is stored. Until it is on, the shop card still opens
in the customer's account. The Launch page has the same steps, with buttons.

1. **Sign up as Colophon** at pay.google.com/business/console, open Google Wallet API and copy the issuer number.
2. **Let the platform in.** Under Users, invite `platform-wallet@<platform project>.iam.gserviceaccount.com` as a Developer.
   The deploy makes this account and lets the web door sign as it.
3. **Turn on the Google Wallet API** in the platform's Google Cloud project.
4. **Switch it on.** Add `GOOGLE_WALLET: "on"` and `GOOGLE_WALLET_ISSUER: "<number>"` to `SERVER_SETTINGS`.
5. **Test, then ask Google for publishing access** on the same page. Before that, only testers you name can add a card and it
   says TEST ONLY.

## Start updates at once

Optional. The control room's Updates page starts Colophon's own runs on GitHub: an update to every shop, the test shops,
putting the platform live (`services/release-runner/githubRuns.js`). Without this key a request waits for a job GitHub
runs a few times a day; with it, the run starts in seconds. The Launch page has the same steps, with buttons.

1. **Make the key** on GitHub: Settings › Developer settings › Fine-grained tokens. Only this repository, only
   **Actions: Read and write**. It can start and read runs, and can't change code, settings or anything else.
2. **Keep it** in Google's secret store as `github-start-key`, then put the platform live again. The server alone reads it.
3. **When it runs out** (GitHub allows a year), the page says GitHub didn't take the key, and requests wait as before.

## Private CSV imports

Use a dedicated private bucket with public access blocked. Keep both import settings blank until a test deployment can verify a browser upload. The API service needs permission to sign blobs as the dedicated upload signer. The signer only needs to create objects under press-imports/. Grant the API and jobs services only the object read and deletion permissions they need for verification, handover and expiry. Restrict browser uploads to the setup origin with PUT, Content-Type and x-goog-if-generation-match. Configure orphan cleanup consistent with the setup retention period.

The front door issues a 15-minute, create-only link for the exact CSV byte length. Only the signed-in owner can confirm or remove a pending import. Verify with two different businesses on test infrastructure. Check that a retry cannot replace a kept file, the shop sees the correct preview, and the temporary copy disappears after handover. To disable new imports, first drain pending transfers, then remove both settings. Keep the bucket until pending files and any orphans are accounted for.
