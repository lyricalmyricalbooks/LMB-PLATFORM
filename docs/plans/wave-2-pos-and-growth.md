# Wave 2 — Area 10 (Omnichannel POS 2.0) & Area 13 (Platform Growth & Migrator)

> **Scope**: Area 10 (`BB 10.1–10.4`) and Area 13 (`BB 13.1, 13.2, 13.3, 13.5, 13.6`) only. `BB 13.4` (AI Copilot / Pressroom Assistant), `apps/stockroom/`, and `site/` are explicitly excluded.

---

## Area 10 — Omnichannel POS 2.0

- [x] **BB 10.1 — Offline-First Fair & Pop-Up Queue** (`apps/shop/src/app/admin/stockroom/tillOffline.ts`): IndexedDB-backed sale queue with `localStorage` fallback, `rowId` deduplication, oldest-first ordering, and stock shortfall conflict reporting without dropping handed-over sales.
- [x] **BB 10.2 — Unified Customer Lookup at the Counter** (`apps/shop/src/app/admin/stockroom/tillCustomer.ts`): QR/email/name/phone lookup and integer-cent stacking of gift cards, store credit, and loyalty points.
- [x] **BB 10.3 — Split Tender, Tips & Instant QR/Email/SMS Receipts** (`apps/shop/src/app/admin/stockroom/tillTender.ts`): Quick tip presets + custom tips, split-tender validation with cash change due and non-cash overpayment protection, plus QR/email/SMS (`<= 160` char) receipts.
- [x] **BB 10.4 — End-of-Day Cash Drawer Reconciliation & Z-Report** (`apps/shop/src/app/admin/stockroom/tillDrawer.ts`): Opening float, cash sales/refunds/drops/payouts, balanced/over/short variance check, and daily Z-report with bookkeeping rows.

---

## Area 13 — Colophon Platform Growth & Migrator (No AI Copilot)

- [x] **BB 13.1 — 1-Click Storefront Migrator** (`services/moving/migrator.js`): RFC-4180 CSV parser, 5-format product normalizer, customer deduplication, hashed/last-4 gift card balance migration, and deduplicated 301 redirect builder.
- [x] **BB 13.2 — Contextual First-48-Hour Onboarding & Parallel Staging** (`signup/onboarding.js`): First-48-hour milestone planner (`<= 15` min to preview), 24-hour nudge trigger, and safe staging preview + cutover checklist.
- [x] **BB 13.3 — Merchant Churn Prevention (Seasonal Pause & Smart Billing Dunning)** (`services/billing/retention.js`): 1–3 month seasonal hibernation pause, 4-step automated payment retry/dunning schedule, and tailored save offers for every leaving reason.
- [x] **BB 13.5 — Social Commerce Channels & Creator Affiliates** (`services/social/commerce.js`): Instagram, TikTok, and Pinterest catalog row builders, direct-to-checkout Drop Links + QR payloads, and creator affiliate attribution with self-referral blocking and refund netting.
- [x] **BB 13.6 — Developer Sandbox & Self-Serve App/Expert Marketplace** (`services/apps/sandbox.js`, `experts/reviews.js`): Isolated 14-day developer test shop specs, signed sample event builder + failed-alert replay planner, and verified app/expert ratings.
