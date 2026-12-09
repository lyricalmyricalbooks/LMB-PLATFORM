# Proposal: connect the finished pieces (Phase 29)

## Why

Phase 29 of `docs/phases/implementation-plan.md`: PRs #1237-#1239 (6-7 December 2026) added tested modules that no live
page reaches. Some of them fill real gaps (a lost line-sheet button, till tips, AI visits). Others repeat features
that already work, with different rules. Leaving them half connected makes the code lie about what the product does.
A check is also missing on the platform side, so the same pile-up could happen again.

Research on 2026-12-08 (four read-only passes over the shop admin, the till, search and sign-up) found that the
28 pieces fall into four groups, not one. Julian made these choices that day, each on a decision card in the project
thread:

- **Connect, don't remove**, as the phase goal. This was refined below once the research showed what each piece is.
- **Delete the 9 copies.** These repeat live features with different rules, or are built on wrong guesses.
- **Gift cards and store credit at the till move to Phase 30**, because they need a new server step. **The
  offline-store piece is dropped**: today's offline till already works.
- **Till: tips and split payments only.** Receipts (QR, email, text) wait for a later phase, because they need a
  public receipt page and texts cost money.

## What Changes

**Connected (13 gaps):**
- Till (Sell in person): tips and split payment in Take payment; an opening cash float and a counted-cash check in
  End of day (`tillTender`, `tillDrawer`).
- Products: "Print line sheet" restored (`lineSheet`); "Change kind" for selected products (`bulkKind`). The product
  editor and the bulk action share one kind rule.
- Admin shell: `g` key chords to jump between pages, and a `?` list of shortcuts (`globalShortcuts`). Cmd/Ctrl+K stays
  where it is.
- Analytics: a "From AI tools" line (`aiReferrals`, through an adapter onto the counters already kept, plus a `gemini`
  source key), and "Pages people couldn't find" from the shop's Google Analytics data (`crawlBudget.rankTop404Paths`).
- Marketing > Search: a "not updated in 90 days" note (`geoAnswerBlocks.needsFreshnessRefresh`), added to the existing
  `searchCheck`, not a second score. (The name/address/phone check is dropped: it could never fire. Julian, 2026-12-08.)
- Publish: `/agent-commerce.json` for AI shopping assistants (`agentDiscovery.buildAgentCatalogManifest`), under the
  existing AI crawler switch; IndexNow pings for pages changed since the last refresh (`functions/indexNow.js`).
- Sign-up (join): an "open this in your browser" note inside Instagram/Facebook/LinkedIn/TikTok, the start form
  remembered across a reload, and one retry when moving into the new shop (`signup/signInAssist.js`).

**Fixed (4 already live):** `documentKit` and `moneyDue` are already used, so only their stale `KEPT` lines go. The
control room's opening doctor gets the real sender-email setting and its lock and nudge checks.
"Resend welcome" in opening rescue sends the real owner welcome instead of a template that doesn't exist.

**Deleted:** 8 of the 9 copies (`onboardingTracks`, `launchGate`, `bulkEditor`, `orderTabs`, `liveAlerts`,
`functions/singlePageRefresh.js`, `signup/activationNudges.js`, `cwvInsights`),
`tillOffline`, and the unused parts of connected modules (listed in design.md).

**Kept and connected after scrutiny:** `services/health/stuckSignups.js` becomes a nightly stuck sign-up alert to Julian (his choice, 2026-12-08).

**Moved to Phase 30:** `localSeo.buildLocalInventoryFeedXml` (local stock feed, Julian 2026-12-08), `tillCustomer` (gift card and store credit spending at the till).

**New guard:** a platform-side unused-module check, so a finished module can't sit unreached again.

## Capabilities

### New Capabilities
- `shop-till`: taking payment at the till (tips, split payment) and the cash drawer count.
- `shop-admin-tools`: product line sheet, bulk kind change, admin keyboard shortcuts.
- `shop-discovery`: what the shop publishes for search engines and AI assistants, the Search page checks, and the
  Analytics lines about AI visits and missing pages.
- `signup-front-door`: the join page's in-app-browser note, remembered start form and move-in retry.
- `control-room-opening`: the opening doctor and opening rescue tools.
- `unused-code-guard`: every source module is reached from something that runs, in the shop copy and on the platform.

### Modified Capabilities
- None: `openspec/specs/` is empty in this repo.

## Impact

- Stockroom copy: `apps/stockroom/src/lib/fair-mode.js` (Split payment label).
- Shop copy: `apps/shop/src/app/admin/stockroom/{TillPage.tsx,till.ts,tillTender.ts,tillDrawer.ts}`, `BookCatalog.tsx`,
  `BookEditor.tsx`, `BulkChangeDialog.tsx`, `bulkKind.ts`, `lineSheet.ts`, `Dashboard.tsx`, `globalShortcuts.ts`,
  `analytics/*`, `SearchPage.tsx`, `searchCheck.ts`, `scripts/generate-sitemap.mjs`, `scripts/unusedFiles.test.ts`,
  `functions/indexNow.js`.
- Platform: `join/app.js`, `signup/signInAssist.js`, `setup/openingDoctor.js`, `control-room/{openingRescue.js,controlRoom.js}`,
  `server/world.js`, `setup/shopSite.js`, `services/release-runner/run-page-refresh.js`, front door rules, a new `unused-modules.test.js`.
- No new Firestore collections, no new scheduled jobs, no new emails to owners (the stuck sign-up alert goes only to Julian, through the existing health run), no new running cost per shop. IndexNow adds
  one outbound POST per shop refresh, and only when pages changed.
- Each visible change goes to Julian as a before/after mockup first (task group 1), per his design-artifact-first rule.
