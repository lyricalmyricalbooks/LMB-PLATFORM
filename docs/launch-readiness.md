# Launch readiness

## Order of work (checked 22 December 2026)

Found that day on the live platform: shop making is off (`/api/plans` says `openingAvailable: false`), no test shop can
take a card (`STRIPE_TEST_PUBLISHABLE_KEY` is missing, so the release check buys nothing), sign-up is set to "Anyone"
in test mode, and the repository is public.

1. **Test purchase.** Paste Stripe's publishable test key on Launch (or set `STRIPE_TEST_PUBLISHABLE_KEY` and run "Make the test
   shop"), start "Update the test shops" from Updates, then see all nine checks pass with a
   purchase on all four test shops.
2. **Close sign-up, then make shops.** Set "Who can sign up" to "Invites only" **first**: it is on "Anyone", so switching shop making on
   would let any visitor open a shop. Then choose the domains, connect Google Workspace email, and add
   `SHARED_SHOPS_PROJECT` and `SHARED_SHOPS_DOMAIN`. The shops' domain must differ from the platform's.
3. **Terms without the founding offer.** Done on 24 December 2026: the paragraph is out of `terms/terms.js` and
   `terms/termsFr.js`, in the same change that says Colophon sees each card payment's amount and time.
4. **Invited shops.** An invite already opens a shop while sign-up is closed, so the first real shops need no public
   opening. Real sales need the live setup under Deployment boundaries. Keep under 20 shops until the load balancer is
   on (`docs/plans/wildcard-load-balancer.md`).
5. **Public opening.** The evidence below. It is tied to one deployed revision and every merge to main makes a new one,
   so stop merging while the seven stable days run.

## Evidence before opening

Run `npm test` and `npm run --silent launch:inventory` at the repository root. The inventory scans the platform's published HTML and module graph. It includes conditional service adapters, including some that have real implementations when configured. Treat unreferenced files, missing adjacent tests, empty links and placeholder wording as review candidates. This analysis cannot establish whether a browser control works, data persists or production is available. The shop and Stockroom need their own build, browser and rules checks.

The root test `unused-modules.test.js` compares the inventory with the reviewed exceptions. The shop test `scripts/unusedFunctionsFiles.test.ts` follows the Functions entry point, migrations, manual scripts and direct platform loads. A new disconnected file or a retired exception fails CI. Connect the file to a real caller or document its specific purpose and keep it out of launch claims. Remove the exception when wiring or deleting it. These tests trace literal references only. Generated shared shop copies are checked by the shop build.

Use the twelve journey rows for supervised internal trials on isolated test shops. For each business, country and language combination, record the release, device, start time, help required and first completed test sale or booking. Include an interrupted signup, import, Studio edit, preview, publication, refund, account recovery and export. Require at least 11 of 12 independent dashboard arrivals and 10 of 12 independent transactions within an hour. Retest failures after fixes. Keep personal information out of review references.

## Test-shop checkout evidence

A successful test-shop update may have skipped card transactions. Control Room checks the installed version and the latest release check on every test shop. Each purchase-dependent step must have passed, including payment, stock changes, email, administration and refund. Missing, outdated, waiting and failed checks leave public readiness incomplete.

For a missing test publishable key, paste the matching Stripe publishable test key on Launch, which puts it on every test shop, or set the GitHub Actions repository variable STRIPE_TEST_PUBLISHABLE_KEY and run Make the test shop. Then run Update the test shop. Confirm that every shop reports the same version and a completed purchase. Never use a live key for this procedure.

## Deployment boundaries

Platform merges publish through the production workflow. Inspect its server step separately from site hosting. The test shop and the shared production shop release have distinct workflows. A change to the platform alone does not require a shared shop promotion.

Keep DEPLOY_BILLING_MODE unset or set to test until the owner approves live verification. Never put payment keys in repository variables or logs. The live deploy path requires all of the following.

- DEPLOY_BILLING_MODE set to live, LIVE_MODE_APPROVED set to true and LIVE_BILLING_PROJECT matching the deployment project.
- Gmail sending on, an HTTPS platform address, a shared shop project and a shared domain.
- Secret Manager bindings for stripe-platform-live-key, stripe-connect-webhook-secret-live and stripe-billing-webhook-secret-live. Keep the test merchant checkout bindings for shop setup. The jobs service does not receive webhook secrets.
- Verify both webhook destinations in the correct mode and obtain explicit authorization before any real-money transaction. Confirm receipts, amounts, usage, refunds, payout reconciliation and event retries in both countries. Configuration checks cannot establish that funds moved correctly.

## Recording sign-off

Control room › Behind the scenes › Launch: unfold a check, read what it covers, and press **Sign it off** (the owner only, once Colophon takes real payments). It is written in `platformState/launchEvidence` for this exact project and version, dated, with a few words that say where the proof is. Keep the underlying reports in private storage, and never write credentials or customer data there. Each field below holds an ISO timestamp `verifiedAt` and that short `reference`.

| Field | Required evidence |
| --- | --- |
| transactions | Approved CAD and USD subscription, merchant sale, receipt, refund and reconciliation records |
| journeys | All 12 journeys, first-time sessions, CI, browser, translations, accessibility, performance and support verification |
| recovery | Backup restore, release rollback, shop isolation, recovery and preservation of existing data |
| reviews | Private repository, production permissions, independent security, tax, privacy, agreements and legal review |
| monitoring | A consecutive incident-free week on the candidate. Also supply ISO startedAt and numeric criticalIncidents equal to zero |
| owner | Explicit owner approval for public registration after all other reviews |

The checks display recorded attestations. They do not perform the reviews. An absent, future-dated or mismatched record cannot complete the checklist. An existing open test setting cannot open live registration. The first live opening requires matching evidence, live test shops, all required configuration, services and both markets. Closing signups remains available independently. Reopening after a new deployment requires fresh evidence. Leave the daily cap in place while assessing demand.

## Journey evidence

On Launch, unfold "Someone has tried each kind of shop" and press **Write it down** on the kind that was tried, only after the full owner and customer journey passes. Each is kept under `journeys.cases` by its ID, with a short `reference`, the day and the counts: `testers`, `independent` (reached the dashboard independently) and `withinHour` (completed a test sale or booking in one hour). Count each first-time participant once, including unsuccessful sessions. Include at least one per combination. Keep names and session notes outside this document.

The platform checks overall rates of 90% independent setup and 80% timely transactions. Record the journeys review after the sessions, then obtain owner approval after all reviews. Earlier aggregate-only records need this supporting detail before opening. The CSV contains no approval action.

## Recovery

Close public signup if onboarding or billing fails. Keep existing shops accessible. Review the affected release and restore the prior known-good platform revision with its matching settings and secrets. Verify the API and jobs service separately and reconcile outstanding events before reopening. Never change the billing mode to work around a payment failure. For shop releases use the documented test-first rollback in [Updating the platform](updating.md). For setup alerts follow the [run book](run-book.md).

## Reviewing the inventory

Run npm run --silent launch:inventory from the repository root. The exceptions list combines site/platformExceptions.json with apps/shop/scripts/functionExceptions.json. The platform and Functions reachability checks require exact membership. Remove an exception when its caller is connected. The three dispositions distinguish tools and legacy helpers, deferred features and work that needs integration. None is production evidence.

The conditionalServices section pairs each adapter with its dependency, classification and verification task from site/serviceReadiness.json. Unavailable refers to the hosted server adapter. A separate release workflow can still work. Conditional requires environment configuration and verification. Optional integrations must remain unadvertised until verified.

The initial review found three static fragment links needing runtime values. Account and Control Room setup-link elements receive a generated sign-in setup URI. The account installation support-link starts hidden and receives a mail link only when support details exist. Exercise these paths with controlled test identities. The two Control Room placeholder matches were CSS class names. The scanner now omits markup attributes from placeholder counts.

Hosted support visits wait for step 13 of the "Shared system" run, once, on the shops' project (Launch says how). Shop two-step resets and sign-in summaries work on shops in the shared system. Emergency rollback remains unavailable without a working adapter. Test-shop owner access is separate. Never count a hidden action as working recovery.
