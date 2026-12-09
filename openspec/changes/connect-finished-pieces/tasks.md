# Tasks: connect the finished pieces (Phase 29)

Read `design.md` first: every task names the decision (D1-D15) it carries out. Paths are from the repo root.
After each group, run the checks named in it and commit. Open one pull request per group (groups 2-8), ready for review.
Each PR adds a release note file `apps/shop/src/app/admin/updates/YYYY-MM-DD-NN-<id>.ts` when it touches the shop copy.

## 1. Mockups for Julian (stop here until he picks)

- [ ] 1.1 Take real "before" screenshots, desktop 1440 and phone 390, of: Sell in person › Take payment (Cash and Other);
      End of day; Products page with the More menu open and the bulk bar showing; Analytics sources card; Marketing › Search;
      the join page start step. Use the shop admin fixture and the walkthrough (`npm run walkthrough`).
- [ ] 1.2 Draw "after" mockups in the Colophon look (`shared/admin-look/`, bento, cream, mint tile, black pills) for:
      the Take payment sheet with Tip (D2) and with Split (D2); the Cash float dialog and End of day with Count the cash
      (D4); the "Change kind" preview (D5); the line sheet toast (D6); the Keyboard shortcuts dialog (D7); the
      "From AI tools" line and "Pages people couldn't find" card (D8, D9); the two Search checks (D10); the join
      in-app note (D12). Desktop and phone for each.
- [ ] 1.3 Publish them as one artifact, with before and after side by side, and post it to Julian with a decision card per
      screen that has a real choice. Record his picks in this file under each task they change. **Do not start group 2
      until he has answered.**

## 2. Deletions (no visible change)

- [ ] 2.1 Delete `apps/shop/src/app/admin/onboardingTracks.ts` and its test; remove its KEPT line in
      `apps/shop/scripts/unusedFiles.test.ts`.
- [ ] 2.2 Same for `apps/shop/src/app/admin/launchGate.ts`.
- [ ] 2.3 Same for `apps/shop/src/app/admin/bulkEditor.ts`.
- [ ] 2.4 Same for `apps/shop/src/app/admin/orderTabs.ts`.
- [ ] 2.5 Same for `apps/shop/src/app/admin/liveAlerts.ts`.
- [ ] 2.6 Same for `apps/shop/src/app/lib/cwvInsights.ts`.
- [ ] 2.7 Same for `apps/shop/src/app/admin/stockroom/tillOffline.ts`.
- [ ] 2.8 Delete `apps/shop/functions/singlePageRefresh.js` and its test.
- [ ] 2.9 Delete `signup/activationNudges.js` and its test.
- [ ] 2.10 Delete `services/health/stuckSignups.js` and its test.
- [ ] 2.11 Remove the stale KEPT lines for `src/shared/documentKit.ts` and `src/app/admin/stockroom/moneyDue.ts` (both are
      already imported by live code).
- [ ] 2.12 In `docs/plans/onboarding-reliability-blueprint.md`, `platform-improvement-blueprint.md` and `seo-geo-blueprint.md`
      (and `wave-2-pos-and-growth.md` for the till), add "Removed in Phase 29: copy of <live feature>" beside each
      deleted module.
- [ ] 2.13 Run `npm test` (root) and, in `apps/shop`, `pnpm test && pnpm run typecheck && pnpm run lint`. All green.

## 3. Control room opening tools (D13)

- [ ] 3.1 `setup/openingDoctor.js`: read `env.PLATFORM_SENDER_EMAIL` (fall back to the default from `services/settings.js`).
      Update its test: the default sender passes.
- [ ] 3.2 `control-room/controlRoom.js` `openingDoctor()`: pass `locks` (from the shopMaker lock store held in `server/world.js`)
      and `nudgeOk` (the last result kept by `server/jobsNudge.js`; add a getter `lastNudgeOk()` if none exists). Test: an
      expired lock shows in `expiredLocks`, and a failed nudge fails the jobs-nudge check.
- [ ] 3.3 `control-room/openingRescue.js` `resendWelcome`: take `shopEmail` in `createOpeningRescue`, and send `OWNER_WELCOME`
      from `setup/later-steps.js` with `links: { shopAdmin: openUrl + "/admin" }` and key `welcome-resend/<shopId>/<ISO>`.
      Pass `shopEmail` from `server/world.js`. Test with the fake email client: one send, the right kind, the link present.
- [ ] 3.4 Delete `inspectStuck` from `openingRescue.js` and its test cases.
- [ ] 3.5 Run `npm test`. Open the PR.

## 4. Platform guard (D15), security-relevant: never weakens, only adds a check

- [ ] 4.1 Add `unused-modules.test.js` at the repo root as specified in D15, with a `KEPT` map that starts empty. Run it,
      and for each file it reports: if a later group connects it, leave it for that group by listing it in KEPT with reason
      "connected in Phase 29 group N"; otherwise list it with a one-line real reason, or delete it in a separate task
      added here.
- [ ] 4.2 Add `apps/shop/scripts/unusedFunctionsFiles.test.ts` rooted at `apps/shop/functions/index.js` and
      `apps/shop/functions/scripts/*` (D15). `functions/indexNow.js` goes in its KEPT with "connected in Phase 29 group 7".
- [ ] 4.3 Add both tests' file names to the README › What lives here line for their folders if that table names tests.
- [ ] 4.4 Run both suites. Open the PR.

## 5. Products and shortcuts (D5, D6, D7)

- [ ] 5.1 Rewrite `bulkKind.withKind(book, kind)` to the rule in D5, taking the OLD kind from `productKind(book)`. Update its test
      with book→ebook (format blanked), book→apparel, apparel→book (format "Paperback" when blank).
- [ ] 5.2 `BookEditor.tsx` `setKind`: replace the body with `setFormData((prev) => withKind(prev, kind))`. Run the editor tests.
- [ ] 5.3 `BulkChangeDialog.tsx`: add `"kind"` to `BulkKind` and `TITLES` (title "Change kind", description "Choose what these
      products are. Book details like format come off products that stop being books.", button "Change kind"); a
      `SelectField` of `KIND_CHOICES`; the preview from `planKindChange` (changes, then "already" list); save each with
      `adminApi.saveBook(next, { removeMissing: true })`. Test: preview counts, and the save called with removeMissing.
- [ ] 5.4 `BookCatalog.tsx`: add `{ label: "Change kind", onSelect: () => setBulkKind("kind") }` after "Remove a tag" in the bulk
      ActionMenu.
- [ ] 5.5 `BookCatalog.tsx`: `const shop = usePublicSettings();`, then add "Print line sheet" to the page More menu (products in
      view) and to the bulk ActionMenu (selected). Both call `lineSheetRows`, then `printLineSheet(rows, { name, location, terms })`
      from settings, and toast the skipped count per D6. Remove `lineSheet.ts` from KEPT.
- [ ] 5.6 `globalShortcuts.ts`: add `SHORTCUT_TABS: Record<AdminShortcutAction, string | null>` mapping go-to actions to tab ids in
      `riso/nav.ts` (`open_search` → null).
- [ ] 5.7 `Dashboard.tsx`: add the keydown effect and the "Keyboard shortcuts" dialog per D7. Test with a jsdom render: chord
      goes to the tab; typing in an input doesn't; an open dialog blocks it; `?` opens the list. Remove `globalShortcuts.ts`
      and `bulkKind.ts` from KEPT.
- [ ] 5.8 Screenshot the whole Products page (desktop and phone, realistic data, bulk bar showing) and check it against the
      page budget. Run `pnpm test && pnpm run typecheck && pnpm run lint` and `scripts/page-budget-check.mjs`. Open the PR.

## 6. Till (D1-D4)

- [ ] 6.1 `till.ts`: add `toCents`, the optional `tipCents` and `tenders` on `TillSale`, `{ value: "Split", label: "Split" }` in
      `SHEET_PAYS` and `ALL_METHODS`, and `readTillDay` / `writeTillDay` on key `lm-admin-till-day` (D4). Tests for each,
      including a stale-day record being replaced.
- [ ] 6.2 `tillTender.ts`: delete `buildTillReceipt` and the "Gift Card" / "Store Credit" members of `TenderMethod`. Update its
      test.
- [ ] 6.3 `tillDrawer.ts`: delete `buildDailyZReport` and `DailyZReport`. Update its test.
- [ ] 6.4 `PaySheet` (`TillPage.tsx:286`): add the Tip choice and the Split rows per D2. `onCharge` becomes
      `(method: string, extra: { tipCents?: number; tenders?: Array<{ method: string; cents: number }> })`.
- [ ] 6.5 `charge()` (`TillPage.tsx:138`): pass `tipCents` and `tenders` into the sale; add the tip to the day record's
      `tips[cur]`; record the cash part as a `cash_sale` movement when a drawer is open in the same currency (D4). Undo
      (`TillPage.tsx:149`) takes the tip and the cash movement back off the day record.
- [ ] 6.6 Add the "Cash float" MoreMenu action and its dialog (D4).
- [ ] 6.7 `EndOfDay`: add the "Tips (this device)" line when tips > 0, and, with a drawer open, the "Count the cash" field and the
      reconcile line (D4).
- [ ] 6.8 Tests (jsdom) for every scenario in `specs/shop-till/spec.md`. Remove `tillTender.ts` and `tillDrawer.ts` from KEPT.
- [ ] 6.9 Screenshot Take payment (Cash+tip, Split short, Split covered), Cash float and End of day, desktop and phone, and
      run the till e2e (`apps/stockroom` is not touched). Run the shop checks. Open the PR.

## 7. Discovery (D8-D11)

- [ ] 7.1 `referralSource.ts`: map `gemini.google.com` to `gemini` before the google fold. Test.
- [ ] 7.2 `aiReferrals.ts`: replace the exports with `aiEngineOfSourceKey` and `aiVisitsLine` (D8). Test with the stored key shapes.
- [ ] 7.3 `analyticsModel.ts` / `AnalyticsPage.tsx`: the "From AI tools" footer line on the recorded-counters sources card (D8).
- [ ] 7.4 `crawlBudget.ts`: keep only `rankTop404Paths`; delete the rest and its tests. `AnalyticsPage.tsx`: the "Pages people
      couldn't find" card (D9).
- [ ] 7.5 `searchCheck.ts`: add the name/address/phone check and the 90-day tip per D10. `geoAnswerBlocks.ts`: keep only
      `needsFreshnessRefresh`. `seoCoach.ts`: delete with its test. `SearchPage.tsx`: show the shop-level problem with a link
      to Settings › General.
- [ ] 7.6 `agentDiscovery.ts`: keep only `buildAgentCatalogManifest`, with shipping countries from the shop's zones (D11).
      `localSeo.ts`: keep `buildLocalInventoryFeedXml` and `auditNapConsistency`; delete `buildLocalReviewPrompt`. Rebuild
      `functions/shared/` with `build-shared.mjs`.
- [ ] 7.7 `scripts/generate-sitemap.mjs`: write `agent-commerce.json`, `local-inventory.xml`, `.indexnow.json` and `<key>.txt` per
      D11. Tests in the sitemap test file: written when on, removed when off, no feed for a services-only shop.
- [ ] 7.8 Front door: allow the three new paths in `deployConfig.mjs` and `frontDoor.js`, and extend the AI-switch 404 rule to
      `agent-commerce.json`. Tests beside the llms.txt ones.
- [ ] 7.9 `services/release-runner/run-page-refresh.js`: the IndexNow step per D11, using `submitIndexNow` and the registry field
      `indexNowAt`. Tests: first run sends nothing and records the time; changed pages are sent once; a failed ping doesn't fail
      the run; a paused shop is skipped.
- [ ] 7.10 Remove every connected module from both KEPT lists. Screenshot Analytics and Marketing › Search, desktop and phone,
      with realistic data. Run root `npm test` and the shop checks. Open the PR.

## 8. Join page (D12)

- [ ] 8.1 `signup/signInAssist.js`: delete `normalizeCodeInput` and its test cases.
- [ ] 8.2 `join/app.js`: the in-app browser path, the start-form draft and the move-in retry, per D12. Import the module the same
      way `join/app.js` imports its other modules.
- [ ] 8.3 Tests in `join/` or `signup/` for each scenario in `specs/signup-front-door/spec.md`, and a walkthrough screenshot of the
      in-app note, phone width. Run `npm test`. Open the PR.

## 9. Docs

- [ ] 9.1 `apps/shop/docs/agent-notes/admin.md`: dated notes on line sheet, bulk kind, shortcuts, and the till tips/split/drawer.
      `apps/shop/docs/agent-notes/site.md`: the discovery files and IndexNow.
- [ ] 9.2 `docs/run-book.md`: "IndexNow pings" (where the key comes from, how to see the last ping per shop) and "Resend welcome"
      (what it sends).
- [ ] 9.3 `docs/decisions.md`: one dated entry with Julian's four Phase 29 choices and D3/D4 (tips and drawer kept on the device).
- [ ] 9.4 Control room: confirm the AI visits and missing pages show in the shop view if it already mirrors Analytics; if not, add
      them to the shop detail's Search tab (from PR #1264).

## 10. Proof

- [ ] 10.1 In Chrome on Test Goods: Take payment with a tip and a split, a cash float, End of day count. Line sheet print preview.
      Change kind on two products and open one in the editor.
- [ ] 10.2 On Test Press: Analytics AI line (or its absence), Search page checks, `/agent-commerce.json` and `/<key>.txt` live after
      the next refresh, and the registry's `indexNowAt` set.
- [ ] 10.3 Check that every acceptance criterion of Phase 29 maps to a ticked task above, and list any that can't be proven while
      sign-up is off.
