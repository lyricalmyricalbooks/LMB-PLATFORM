# Implementation plan

The numbered sequence of development phases for Colophon (the LMB Platform). It carries on from `docs/code-plan.md`,
which ends at Phase 28, so numbering starts at 29. Each phase is one coherent, shippable increment. Earlier phases are
never rewritten or renumbered; later steps only update their status lines.

## Phase 29: Connect the finished pieces to the pages that need them

**Status:** Scrutinized (connect-finished-pieces)
**Defined:** 2026-12-08

### Goal
Every tested piece added on 6-7 December 2026 (PRs #1237-#1239, `docs/plans/*blueprint*.md`) that belongs on a page
shops already use is connected and working for shops, so nothing finished sits unused. The bigger new features from
the same batch wait for Phase 30.

### Requirements
- **Till (Sell in person):** connect `tillOffline` (offline sales queue and stock reconciliation), `tillCustomer`
  (counter customer lookup, gift card / store credit stacking), `tillTender` (split payments, tips, receipts) and
  `tillDrawer` (cash drawer count and end-of-day report).
- **Getting started:** connect `onboardingTracks` (setup steps by Product shop / Services / Both, sample store,
  practice order) and `launchGate` (country defaults and the ready-to-open check) in the shop admin;
  `signup/signInAssist.js` (code normalisation, email-code fallback, draft kept) and `signup/activationNudges.js`
  (first-48-hour nudges) on the platform; confirm `services/health/stuckSignups.js`, `control-room/openingRescue.js`
  and `setup/openingDoctor.js` are really reached by the live server and control room, and connect them if not.
- **Search and AI (Marketing > Search and the publish path):** connect `seoCoach`, `aiReferrals`, `cwvInsights`,
  `crawlBudget`, `geoAnswerBlocks`, `agentDiscovery`, `localSeo`, and the shop functions `indexNow` and
  `singlePageRefresh`.
- **Admin helpers:** connect `bulkKind` and `bulkEditor` (Products table), `lineSheet`, `orderTabs`, `documentKit`,
  `globalShortcuts` (admin shell), `liveAlerts` (top-bar alerts) and `stockroom/moneyDue` (cash forecast and balance
  sheet).
- Each connected piece is removed from `KEPT` in `apps/shop/scripts/unusedFiles.test.ts`.
- The platform's own folders (`signup/`, `setup/`, `services/`, `control-room/`, `server/`, `apps/shop/functions/`)
  get an equivalent unused-module check, so a finished module can't sit unreached again.
- Each feature that ships gets a control room view.

### Out of scope
- Phase 30 pieces: `b2bPriceLists`, `bookingsPlan6`, `emailFlows`, `onix3`, `membershipRules` pages, Studio
  `appBlocks` and `collaboration`, and `experiments` (A/B tests).
- Removing pieces (Julian chose to connect, 2026-12-08).
- New admin pages: every piece fits a page that already exists.
- Anything that adds a running cost for shops.
- Julian's own `LyricalmyricalWebsite` and `lyrical-inventory` repos.
- Switching real-shop sign-up back on.

### Dependencies
- PRs #1237-#1239 and their blueprints in `docs/plans/`.
- Sign-up is still switched off (`shop-making-switched-off`), so getting-started pieces are proven on the test shops
  and the emulator demo.
- Calmer admin plan and page budget (`apps/shop/src/app/admin/CLAUDE.md` › Look and components).
- Julian's picks on before/after mockups for every change shops will see, before it is built.

### Acceptance criteria
- [ ] `KEPT` in `unusedFiles.test.ts` lists only test helpers and the Phase 30 pieces.
- [ ] A platform-side unused-module check runs in CI and passes.
- [ ] Each connected piece is proven in a test shop (Test Press, Test Goods, Test Press US or Test Studio) or the
      control room, with desktop and phone screenshots.
- [ ] Every page touched still fits the page budget (full-page screenshot with realistic data).
- [ ] The control room shows each shipped feature.
- [ ] All CI checks green on every PR; nothing touches Julian's live shop repos.

### Constraints / early decisions
- Two phases, decided 2026-12-08: this one fills existing pages; Phase 30 adds the bigger features.
- Visible changes go to Julian as artifacts first (design-artifact-first rule), in the Colophon look.
- Plain words on every screen; book-only parts stay bookshop-only; every pick-list keeps an "Other" option.

### Key code touchpoints
- `apps/shop/scripts/unusedFiles.test.ts` (the `KEPT` list).
- `apps/shop/src/app/admin/stockroom/till*.ts` and the Sell in person page.
- `apps/shop/src/app/admin/onboardingTracks.ts`, `launchGate.ts`, the Setup guide (#1253) and opener (#1261).
- `signup/`, `join/app.js`, `setup/`, `services/health/`, `control-room/openingRescue.js`.
- Marketing > Search (#1193), `apps/shop/functions/indexNow.js`, `singlePageRefresh.js`, build/publish scripts.
- Products table (#1205), admin shell and top bar (#1198), Bookkeeping Reports (#1223, #1225).
- Confirm the Features & flags wiring (`services/featureRollout.js`) needs no change, or add readers and its test.

### Companion docs
- This file (status line), `docs/decisions.md`, `docs/run-book.md` (alerts for stuck sign-ups),
  `apps/shop/src/app/admin/CLAUDE.md` and `apps/shop/docs/agent-notes/`, `docs/plans/*blueprint*.md` (mark what is now
  connected).

### Scope changes after research (2026-12-08)
Julian chose these on decision cards once the research showed what each piece really was. They narrow the Requirements
and Out of scope above; the build spec is `openspec/changes/connect-finished-pieces/`.
- Delete 8 pieces that copy live features with different rules: `onboardingTracks`, `launchGate`, `bulkEditor`,
  `orderTabs`, `liveAlerts`, `cwvInsights`, `functions/singlePageRefresh.js`, `signup/activationNudges.js`. `tillOffline` is
  dropped too, because today's offline till already works.
- Keep `services/health/stuckSignups.js` as a nightly stuck sign-up alert to Julian (it was first counted as a copy).
- Move to Phase 30: gift cards and store credit at the till (`tillCustomer`), the local stock feed
  (`localSeo.buildLocalInventoryFeedXml`), and till receipts.
- Till gets tips and split payment only. The name/address/phone check is dropped, because it could never fire.
- Control room views only for the search pieces (IndexNow, AI product file, AI visits, missing pages).
- `documentKit`, `moneyDue`, the opening doctor and opening rescue were already live; they get bug fixes and their stale
  KEPT lines go.

### Scrutiny notes (2026-12-08)
17 findings; auto-applied: 6. I applied the six no-downside fixes:
- net cash for the drawer, with Undo removing the movement
- the real bulk save path (`updateBook` with `removeMissing`, with Undo)
- keeping the referrer in the missing-pages list
- adding `join/` and `experts/` to the platform guard
- the companion-doc tasks (admin CLAUDE.md, blueprints, a featureRollout note)
- a set of artifact corrections (signature, kind name "Clothing", level "note", allowlists already containing
  agent-commerce.json)

Julian chose to keep the stuck sign-up checker as a nightly alert, to drop the local details check and move the local
stock feed to Phase 30, and to give only the search pieces a control room view. The finding that the spec drifted from
"connect, don't remove" was settled by Julian's earlier cards, now recorded above under Scope changes.

I took the reviewer's recommended fix on six engineering findings without a card:
- the AI product file moves to `src/shared` so the publish script can load it, and the shop guard counts shared copies
- the IndexNow manifest comes back from the publish step, and the key file gets an upload and serving rule
- split sales are recorded as "Split (Cash … + Card …)", and the stockroom copy learns "Split", so the fair name survives
- the opening doctor reads locks per open sign-up and a last-nudge getter
- the shortcut map is explicit, with Studio going to Design, and chords ignore Ctrl, Meta and Alt
- the platform guard counts self-running scripts as entry points

