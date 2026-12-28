# Shop Admin Helper UI Expansion (2026-12-26)

Covers zero-AI frontend enhancements (F14–F18) under `apps/shop/src/app/admin/helper/`, `apps/shop/src/app/admin/shopHelper.ts`, and `apps/shop/src/adminFixture/main.ts`. All flows operate locally or against owner-confirmed server actions at \$0 AI cost and preserve zero-PII and plain-words invariants.

## Changes

- **F14 — Zero-AI quick-asks & EN/FR parity (`quickAsks.ts`, `goTo.ts`, `data.ts`, `chat.ts`)**:
  - Added Canadian French phrasing and 9 new local intents: `price`, `on_sale`, `sold_out`, `codes`, `waiting_yes`, `goals`, `rules`, `booked`, and `link_page`.
  - Report builders exclude customer-specific discount codes (`madeFor`) and customer details from bookings (showing only service name, time, and status).
  - Preserved leading `"show me "` in `plain()` so `goTo.ts` guide and navigation matching (`"show me how to refund an order"`, `"show me my products"`) keeps working.
  - Added dynamic imports in `data.ts` for `bookingsApi` and `linkPageResults` to prevent cycles.
- **F15 — Follow-ups & suggestions (`nextSteps.ts`, `suggest.ts`)**:
  - Added zero-AI next-step offers for `sale.end`, `linkpage.switch` (when turned on), `linkpage.feature`, `linkpage.card_add`, `rule.add`, `redirect.add`, `discount.disable_expired`, and `linkpage.feature` on single-product `product.launch`.
  - Synced instant suggestions in `suggest.ts` for the new quick-asks, Link Page, and playbooks.
- **F16 — Zero-AI workflow playbooks (`playbooks.ts`, `chat.ts`, `suggest.ts`, `HelperPage.tsx`)**:
  - Added 4 bilingual EN/FR playbooks: `weekend-sale`, `holiday-away`, `launch-check`, and `month-end`, computed purely from local shop records with zero AI calls and zero customer PII.
- **F17 — Governance & recovery UI (`shopHelper.ts`, `activity.tsx`, `activity.css`, `approvals.tsx`, `routines.tsx`, `ownAi.tsx`, `rules.tsx`, `HelperChat.tsx`, `adminFixture/main.ts`)**:
  - Extended `shopHelper.ts` types and `shopActionsApi` union for activity filters/search, job step recovery (`needs-you`, `skipped`, `jobStepRetry`/`jobStepSkip`/`jobStepMove`), numeric approval limits, routine `lastRun`/`pausedUntil`/`routinePreview`, and external AI usage stats.
  - Updated `Activity` with filter pills (`All`, `Waiting`, `Done`, `Your AI`, `Routines`, `Jobs`), search, `"Needs you"` badge/undo, and step recovery controls (`Try again`, `Skip`, `Move day`).
  - Added optional numeric owner guardrails (`maxSalePercent`, `maxPriceDropPercent`, `maxBatchProducts`) to `WhoCanSayYes`.
  - Updated `WhileAway` with `lastRun` summaries, `pausedUntil` snooze/resume, and `"See what it would do today"` dry-run preview showing `"Nothing was changed."`
  - Displayed per-link `callCount`, `errorCount`, and plain-word tool labels in `UseYourOwnAi`.
  - Added structured rule creation (`note`, `never_sale`, `keep_stock`) directly via `ruleAdd` in `Remembered`.
- **F18 — Multi-thread persistence & owner shortcuts (`chatStore.ts`, `chat.ts`, `HelperPage.tsx`, `helperChat.css`)**:
  - Added uid-scoped `localStorage` storage (`colophon-helper-threads:${uid}`, `colophon-helper-shortcuts:${uid}`) capped at 10 threads × 30 messages and 12 shortcuts.
  - Scrubs emails/phone numbers and strips photos, write jobs, waiting customer messages, reply drafts, `open.prefill`/`open.rows`, and private change lines before persistence; handles `QuotaExceededError` via oldest-first eviction and malformed JSON safely.
  - Added sidebar controls for `"New chat"`, `"Playbooks"`, collapsible searchable `"Past chats"`, and `"Saved shortcuts"` without modifying the `HelperChat` export contract mocked by `HelperPage.test.tsx`.

## Verification

Verified strictly offline via Vitest (`quickAsks.test.ts`, `goTo.test.ts`, `nextSteps.test.ts`, `suggest.test.ts`, `playbooks.test.ts`, `chatStore.test.ts`, `chat.test.ts`, `HelperPage.test.tsx`, `governance.test.tsx`), `platformPlainWords.test.ts`, `sells.test.ts`, `adminApiImports.test.ts`, `unusedFiles.test.ts`, `typecheck-ratchet.mjs`, and `lint-ratchet.mjs`.
