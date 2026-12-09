# Design: connect the finished pieces (Phase 29)

Source: `docs/phases/implementation-plan.md` › Phase 29. The research behind every line below was four read-only passes
on 2026-12-08, against HEAD f1afda5. File:line references point at that tree.

## Context

The tested modules from PRs #1237-#1239 sit in `KEPT` in `apps/shop/scripts/unusedFiles.test.ts`, or have no importer on the
platform side. Julian chose these on decision cards on 2026-12-08:

1. Connect, don't remove: the phase goal.
2. Delete the 9 copies of live features.
3. Gift cards and store credit at the till go to Phase 30. The offline-store piece is dropped.
4. Till: tips and split payment only, no receipts.

Every decision below that is not one of those four is mine. Each one says what was rejected and why.

## Goals / Non-goals

**Goals:** each module left in the tree is reached by something that runs; every visible change fits the page that
already holds it, within the page budget (`apps/shop/src/app/admin/CLAUDE.md` › Look and components); a platform guard
stops the next pile-up.

**Non-goals:** new admin pages, new Firestore collections, new scheduled jobs, new emails, receipts, gift-card
spending at the till, anything in Julian's own repos.

## Decisions

### D1. Till money stays in dollars on the page; the modules are called in cents at one boundary
The live till works in decimal dollars (`till.ts:105` rounds `Math.round(n*100)/100`); `tillTender`/`tillDrawer` take
integer cents. A new helper `toCents(n: number) = Math.round(n * 100)` in `till.ts` is the only crossing point, and
the results come back through `/ 100`.
*Rejected:* moving the whole till to cents, which would be a large rewrite of tested live code for no visible gain.

### D2. Tips and split payment live inside the existing Take payment sheet, single-currency carts only
- **Tip:** a `FormChoice` labelled "Tip" with No tip / 10% / 15% / 20% / Other, from `QUICK_TIP_PERCENTS`, shown under
  "How they pay". "Other" opens a money field and uses `computeTipCents({customCents})`. The tip is added to the
  amount the cash maths and the Charge button show.
- **Split:** a fifth `SHEET_PAYS` entry `{ value: "Split", label: "Split" }`. It shows two rows, each a method
  (Cash / Card / Stripe QR) and an amount. "Add a way to pay" adds a third row, and there are at most 4 rows.
  `validateSplitTender` decides whether Charge is allowed, and its `remaining` shows as "Still to pay". Charging
  records `method: "Split (Cash 10.00 + Card 30.00)"`, a bracket form the stockroom's `fairNameOf` already skips (as it
  does for "Stripe QR (…)"), so the fair name survives and the breakdown is kept in stored history. "Split" is added to
  `FAIR_METHODS` in `apps/stockroom/src/lib/fair-mode.js` (the platform's stockroom copy, not Julian's repo) and
  `saleMethod` reads any "Split (…)" as Split. The till's `ALL_METHODS` labels it "Split".
- In a two-currency cart, Tip and Split don't show, the same way cash maths is already turned off (`TillPage.tsx:317`).
- `tillTender` methods "Gift Card" and "Store Credit" are not offered (Phase 30).

*Rejected:* a separate tip screen after charging (an extra tap at a busy fair); allowing split in mixed-currency carts
(no single total to split).

### D3. Tips are not income on any book
`TillSale` gains optional `tipCents?: number` and `tenders?: Array<{ method: string; cents: number }>`. `addTillLine`
does not change: book history rows carry the line price only, so tips never count as book sales or royalty income.
Tips and tenders are kept on the device in the till's day record (D4), and End of day shows "Tips" as its own line.
*Rejected:* writing a tip as a stockroom history row, which would mix it into a book's sales and its author's share.

### D4. The cash drawer is a per-device day record in localStorage
A new key `lm-admin-till-day` holds `{ day, drawer: CashDrawerState | null, tips: Record<cur, cents>, splits: number }`,
read and written by new functions `readTillDay(day)` / `writeTillDay(rec)` in `till.ts` (same style as `readQueue`).
A record from another day is ignored and replaced.
- **Open the drawer:** a new MoreMenu action "Cash float" (`TillPage.tsx:166`). It opens a dialog with one money field,
  "Cash in the drawer at the start", and calls `openCashDrawer` in the shop currency (`SHOP_CURRENCY`).
- **Cash sales:** `charge()` records a `cash_sale` movement of the cash that stays in the drawer, only when a drawer is open
  and the sale's currency is the drawer's. For Cash it is the total including the tip; for Split it is the sum of the Cash
  rows minus `changeDueCents`. A movement of 0 is skipped (`recordDrawerMovement` refuses 0). The movement's `note` is
  the sale's `num`. Undo removes the movement with that note from the day record's `drawer.movements`.
- **End of day:** when a drawer is open, End of day adds a "Count the cash" field and a line showing "Expected $X ·
  Counted $Y · Balanced / $Z over / $Z short" from `reconcileCashDrawer`.
- `buildDailyZReport` is deleted. End of day keeps reading stored history (`fairDaySummary`), which already handles
  currencies correctly.

*Rejected:* storing the drawer in Firestore (writes per sale, and a drawer is one physical box at one device);
`buildDailyZReport` (adds currencies together, counts free copies as sales, would disagree with End of day).

### D5. One kind rule for the editor and the bulk action
`bulkKind.withKind` is rewritten to match `BookEditor.setKind` (`BookEditor.tsx:1262-1267`): going to book deletes
`kind` and sets `format` to "Paperback" when blank; any other kind sets `kind` and blanks `format` when the OLD kind was
a book kind. `BookEditor.setKind` then calls `withKind`, so there is one rule. Bulk: `BulkKind` gains `"kind"` in
`BulkChangeDialog.tsx`, with a `SelectField` of `KIND_CHOICES`; the preview uses `planKindChange`. `planKindChange` also returns the titles already of that kind, so the preview can list them. Saving: `BookCatalog`'s
`runBulk` gains a full-record mode for `"kind"` that calls `adminApi.updateBook(id, next, book, { removeMissing: true })`
(`api.ts:354-364`; `book` is the loaded record) for each change, and Undo writes each old record back the same way.
Other bulk kinds keep `savePatches`. "Change kind" is added to the bulk bar's ActionMenu (`BookCatalog.tsx:360`),
after "Add a tag".
*Rejected:* a patch-only save, which can't remove `kind`; no Undo for kind changes, unlike every other bulk action.

### D6. Line sheet comes back in the Products page More menu
`ActionMenu` at `BookCatalog.tsx:291` gains "Print line sheet" (rows from the products in view). The bulk ActionMenu
gains "Print line sheet" for the selected products. Shop name, location and terms come from a new
`usePublicSettings()` call in `BookCatalog` (`stockroom/shopSettingsHook.ts`). `skipped` (products without both
prices) shows as a toast: "N left out: they need both a retail and a wholesale price." No new row on the page.

### D7. Keyboard shortcuts: chords and a help list; Cmd/Ctrl+K stays in the shell
A `useEffect` keydown listener in `Dashboard.tsx` (beside `shortcut={...}` at :1197) calls `matchShortcut`. It ignores
`open_search` (`shellParts.tsx` keeps Cmd/Ctrl+K and its dialog guard). It does nothing when
`isEditableTarget(e.target)`, when `document.querySelector('[aria-modal="true"]')` exists, or on the editor and Studio
views (the same condition that sets `shortcut` off). Go-to actions map to tab ids through a `SHORTCUT_TABS` record in
`globalShortcuts.ts`: orders→`orders`, products→`catalog`, customers→`customers`, analytics→`analytics`,
bookings→`bookings`, studio→`design` (the Design home; its label becomes "Go to Design"), open_search→null. A chord is
not completed when Meta, Ctrl or Alt is held, so "g" then Ctrl+C copies as usual; a tab missing for this shop type (bookings on a product shop) does nothing. `?` opens a
`Dialog` "Keyboard shortcuts" listing `ADMIN_SHORTCUTS` minus open_search, plus "Cmd/Ctrl K: search" from the shell.

### D8. AI visits come from the counters already kept
`referralSource.ts` gains `gemini.google.com → "gemini"` before the google fold, and `chatgpt`, `perplexity`,
`claude.ai`, `copilot` keep their host-based keys. `aiReferrals.ts` gains `aiEngineOfSourceKey(key: string): AiEngine | null`
(matches the stored counter keys such as "chatgpt com", "chatgpt", "perplexity ai", "gemini", "claude ai", "copilot
microsoft com"). `classifyAiReferrer` and `summarizeAiTraffic` are replaced by `aiVisitsLine(sources: Record<string, number>,
orderSources: Record<string, number>)`, which returns `{ visits, orders } | null`. The Analytics sources card gets one footer line,
"From AI tools: N visits · M orders", only when visits > 0, and only on the recorded-counters path (not the GA4 path).
No new writes.

### D9. "Pages people couldn't find" uses the GA4 data already fetched
`crawlBudget.rankTop404Paths` is extended to take `{ path, count, referrer }` and return `{ path, hits, topReferrer }`
(the referrer with most hits per path). An adapter maps GA4's `notFound` rows `{ pagePath, pageReferrer, eventCount }`
(`googleAnalytics.ts:61`). AnalyticsPage shows a card with the top 5
paths, "found from" referrer, and count, only when GA4 is connected and the list is not empty. The rest of `crawlBudget`
(canonicalizer, faceted robots, orphan finder) is deleted: canonicals already drop every query (`canonicalUrl.ts:23`), the
robots rules name filter parameters the shop doesn't use, and nothing produces the links the orphan finder needs.

### D10. Search page: one more check inside searchCheck, not a second score
- The name/address/phone check (`localSeo.auditNapConsistency`) is deleted (Julian, 2026-12-08): every source it would compare
  reads the same settings, so it could never fire.
- `needsFreshnessRefresh(page.updatedAt)` adds a "Not updated in 90 days" problem at level "note" (not "fix") to published
  pages only. Products are not flagged, because a product page doesn't go stale.
- The rest of `seoCoach` is deleted: the score repeats searchCheck, the SERP preview repeats `BookSeoPane`, the
  zero-result list repeats Analytics, and the SVG share card can't work, because Facebook, X and iMessage don't show
  SVG preview images. `buildAnswerFirstSummary` is deleted: its shopper words are hard-coded English, which breaks the
  Studio words rule.

### D11. Publish adds two files and IndexNow pings
In `apps/shop/scripts/generate-sitemap.mjs`, beside the llms.txt write at :51:
- `buildAgentCatalogManifest` moves to `apps/shop/src/shared/agentDiscovery.ts` (compiled to `functions/shared/` by
  `build-shared.mjs`), and `generate-sitemap.mjs` requires the compiled copy the way it loads `aiCrawlers.js`
  (the script is plain Node and can't load `.ts`). `unusedFiles.test.ts` learns that a `src/shared/*.ts` file counts as
  reached when `scripts/*.mjs` or `functions/` code requires its `functions/shared/` copy.
- `agent-commerce.json` from `buildAgentCatalogManifest`, written only when `aiCrawlersAllowed(settings)`, removed otherwise.
  Shipping countries come from the shop's shipping zones (no made-up `["CA","US"]` default; when a shop has no zones,
  the field is left out). `buildEnhancedLlmsTxt` is deleted (the live llms.txt is richer).
- No local inventory feed in this phase (Julian, 2026-12-08): `buildLocalInventoryFeedXml` stays in `src/shared/localSeo.ts`
  and in KEPT as a Phase 30 piece (it needs a store code, honest untracked stock and a place on the Google feeds card).
  `auditNapConsistency` and `buildLocalReviewPrompt` are deleted.
- `.indexnow.json`: `{ key, urls: [{ loc, lastmod }] }` from the sitemap list, and `<key>.txt` containing the key.
  The key is `sha256(siteUrl + ":indexnow").slice(0, 32)`. It is public by design; IndexNow only proves you own the
  site.
- `/agent-commerce.json` is already in the front door allowlists (`deployConfig.mjs:40/44`, `frontDoor.js:28`). The
  key file is added with a `/^[0-9a-f]{32}\.txt$/` rule in both `frontDoor.js` and `buildShopSite`'s upload filter
  (`setup/shopSite.js`, which uploads only names in `SITE_FILES`), and `frontDoor.js:316-318`'s AI-switch 404 rule covers
  `agent-commerce.json` too.
- The build's work folder is deleted after publishing (`setup/shopSite.js` `buildAndPublish`), so `buildShopSite` reads
  `.indexnow.json` from the work folder and returns it, and `buildAndPublish` passes it back to `publishShop`.
- `services/release-runner/run-page-refresh.js`: after a shop's pages deploy succeeds, take that returned manifest,
  keep URLs with `lastmod` after the registry field `indexNowAt` (or none on a shop's first run, which only sets the
  field), call `submitIndexNow` (from `apps/shop/functions/indexNow.js`, which never throws), then
  `registry.updateShop(shopId, { indexNowAt: <run start ISO> })`. A test shop runs it too; a paused shop does not.

*Rejected:* a Firestore write trigger per product change, which would fire on every stock change and run before the
15-minute rebuild has republished the page.

### D12. Join page: three small additions from signInAssist
In `join/app.js`:
- Before opening the Google popup (`:93`), call `shouldFallbackFromPopup("", navigator.userAgent)` (positional: error code, then user agent). Inside an in-app browser,
  skip the popup and show the existing email-code path with a note: "Opened inside an app? Sign in with a code
  instead, or open this page in your browser."
- The start form (near `:310`) saves with `saveOnboardingDraft` on each change, restores with `loadOnboardingDraft` on
  load, and clears it with `clearOnboardingDraft` once the sign-up is sent. Only the form's answers are saved, never
  codes or tokens.
- `goInside` (`:635-643`) calls `resolveStoreEntry`, which makes one retry before the plain address.

`normalizeCodeInput` is deleted, since join already normalises at `:171-172`. Sign-up is switched off live, so this is
proven in the walkthrough and emulator demo, not live.

### D13. Control room opening tools: fix, don't add
- `setup/openingDoctor.js:51` reads `env.PLATFORM_SENDER_EMAIL` (the real setting, `services/settings.js:150`).
  `controlRoom.js:1062-1065` passes `locks`, built as `registry.readLock(shopId)` for each sign-up in queued, making
  or waiting, and `nudgeOk` from a `lastNudgeOk()` getter: `server/world.js` wraps the jobs nudge to keep its last
  boolean and passes the getter to `createControlRoom`. With no nudge yet, the check reports "not checked yet" as a
  warning, never as fine.
- `openingRescue.resendWelcome` sends the real owner welcome. `createOpeningRescue` receives the per-shop email
  client used by `setup/later-steps.js` step 14 (passed from `server/world.js`) and calls
  `email.send(shopId, { kind: OWNER_WELCOME, to, pressName, links: { shopAdmin: `${openUrl}/admin` }, idempotencyKey })`.
  The key is `welcome-resend/<shopId>/<ISO time>`, so each press of the button is one email.
- `inspectStuck` (no caller) is deleted.

### D14. Deletions, each a separate task
Modules: `apps/shop/src/app/admin/{onboardingTracks,launchGate,bulkEditor,orderTabs,liveAlerts}.ts`,
`apps/shop/src/app/lib/cwvInsights.ts`, `apps/shop/src/app/admin/stockroom/tillOffline.ts`,
`apps/shop/functions/singlePageRefresh.js`, `signup/activationNudges.js`. (`services/health/stuckSignups.js` is kept and
connected instead, see D17: Julian chose a nightly alert on 2026-12-08.) Each goes with
its test file and its `KEPT` line. Docs that name them (the three blueprints in `docs/plans/`) get a line "Removed in
Phase 29 (copy of …)".

### D15. The platform guard
New `unused-modules.test.js` at the repo root (picked up by the root `*.test.js` glob). Entry points:
- `server/main.js`
- every `<script type="module" src>` in a served `*.html` outside `apps/`, `node_modules/` and fixtures
- every `node <file>` in `.github/workflows/*.yml`
- the `scripts` in `package.json`
- any file that runs itself when started directly (it compares `process.argv[1]` with its own `import.meta.url`, or
  checks `require.main === module`), so hand-run tools such as `server/deploy.js` don't fill the kept list

It follows static `import`/`require` and literal `import()`. It covers `.js`/`.mjs` in `profile waitlist setup services
clients release-check signup accounts control-room status help terms trust demo google walkthrough plain-words shared
security features server site join experts`, skipping `*.test.js`, `fakes.js` and fixtures. It has a `KEPT` map with reasons. A
second test fails a `KEPT` entry that no longer exists.
`apps/shop/functions/` gets the same kind of check in `apps/shop/scripts/unusedFunctionsFiles.test.ts`, rooted at
`functions/index.js` plus `functions/scripts/*`, and it also counts a functions file as reached when platform code
loads it with `createRequire` (so `functions/indexNow.js`, called from `run-page-refresh.js`, is reached).
*Rejected:* one check covering both. The shop copy has its own package, build and test runner.

### D17. Stuck sign-ups alert Julian nightly (Julian's choice, 2026-12-08)
The scrutiny found that `stuckSignups` is not a copy: it is the only check that would alert on a shop stuck while being
made. The opening doctor only looks when someone opens it. Julian chose to keep it as a nightly alert. `services/health/checks.js`
gains a `stuck-signups` check that calls `findStuckSignups(await signups.list(), now)` and, when the list is not empty,
raises `buildStuckSignupAlert(list)` through the existing alert path (`withAlertFallback`, `services/health/alertSink.js`).
It runs in the existing nightly health run (`services/health/run.js`), with no new job. The same shop is alerted at most once
a day, because the run is nightly. While sign-up is off there are no rows, so it stays silent. `docs/run-book.md` gets a
"Stuck sign-up alert" entry: what it means, then open the control room's Sign-ups page and use Force resume.

### D18. Control room views: search pieces only (Julian's choice, 2026-12-08)
The shop detail's Search tab (from PR #1264) gains lines for: the last IndexNow ping (registry `indexNowAt`, or "Not yet"),
whether `/agent-commerce.json` is published (follows the shop's AI crawler switch), AI visits in the last 30 days, and the
number of missing pages reported by the shop's GA4 (or "Google Analytics not connected"). Shortcuts, the line sheet, bulk
kind, the join changes and till tips/split/drawer get no view, and no tracking writes are added for them. This is recorded
in `docs/decisions.md`.

### D16. No new flag
Nothing in this change adds a feature flag or control room switch, so `services/featureRollout.js` and its guard test need no
new reader. This is recorded in `docs/decisions.md`.

## Risks / Trade-offs

- Tips stay on the device: a tip taken on a phone and End of day on a laptop won't match. This is accepted for now,
  because the till is used on one device at a fair. The End of day tips line says "on this device".
- IndexNow can't tell a shop's real address from a test address: test shops ping too. This is harmless, since search
  engines ignore unknown hosts.
- The join changes can't be tried live while sign-up is off.
- `withKind` changing to match the editor changes what bulk would have done (book→ebook now blanks the format). The
  bulk action is new, so no live behaviour changes.

## Migration

None. No stored data changes shape. `TillSale` fields are optional, and old queued sales read as before.
