# Colophon Platform Improvement Blueprint (Areas 1–4)

> **Scope**: Areas 1, 2, 3, and 4 only (Area 5 Stockroom and Area 6 Growth/App Store/Platform Polish are explicitly excluded).
> **Rollout**: Executed in 4 Phases with per-phase verification, PR, CI-gated merge, and `/deploy` monitoring.

---

## Area 1: Reliability, SRE & Multi-Tenant Scale Foundations (Phase 1)

- [x] **BB 1.1** — Immediate P0 Reliability Bugfixes & Webhook Hardening (`statusNote` preservation, paginated retention pruning, atomic Stripe/PayPal webhook claims, dual-secret Stripe rotation & Square replay window, stockroom-only rules stamp lookup)
- [x] **BB 1.2** — Server-Side Guest Order Creation & Firestore Rules Relief (`create_guest_order` with idempotency & paused-shop enforcement)
- [x] **BB 1.3** — Structured Observability, Health Probes & Request Correlation (`/healthz`, `/readyz`, structured JSON logs, RED metrics, Control Room SLO & Speed desk)
- [x] **BB 1.4** — Multi-Channel Alerting, Dead-Man's-Switch & Resilient Queues (secondary webhook alert sink, `jobLocks` TTL leasing, heartbeat ping, Gmail retry outbox, App Alerts circuit breaker + bounded concurrency + replay, Stripe `Retry-After` + jitter)
- [x] **BB 1.5** — Rate-Limiting Hardening & Contention-Safe Protection (in-memory burst pre-filter + contention fallback in `rateLimit.js`, rate limits across unguarded `/api/*` routes)
- [x] **BB 1.6** — Canary Deploys, Shared Migrations, Full DR Drills & Status Page Accuracy (`--canary` deploy & rollback helpers, per-shop migrations, platform DB backup/drill + sample integrity check, oldest `checkedAt` + `errors` in status summary)
- [x] **BB 1.7** — Shared-System Scale Readiness (>40 Shops) & Cost/Spending Wiring (`bot-check` scheduled job, `/api/internal/budget-notice` spend guard, BigQuery cost reader, External HTTPS LB + Certificate Manager domain adapter)

---

## Area 2: Security, Privacy & Compliance Posture (Phase 2)

- [ ] **BB 2.1** — Token Revocation, Expanded MFA & Tiered Platform RBAC
- [ ] **BB 2.2** — Strict CSP, Security Headers & Self-Hosted Fonts
- [ ] **BB 2.3** — Secret Hygiene & Automated Scanning
- [ ] **BB 2.4** — End-to-End Privacy Compliance (GDPR / CCPA / PIPEDA / Law 25)
- [ ] **BB 2.5** — Storage/RTDB Isolation Parity & Live-Mode Pre-Flight Gate

---

## Area 3: Storefront Conversion & Modern E-Commerce Parity (Phase 3)

- [ ] **BB 3.1** — True 1-Click Express Checkout (PDP, Cart Drawer & Top-of-Checkout)
- [ ] **BB 3.2** — Baymard-Grade PDP, Buy-Box Transparency & Rich Reviews/Q&A
- [ ] **BB 3.3** — Promotion Engine 2.0 (Discount Stacking, Volume Tiers & B2B Price Lists)
- [ ] **BB 3.4** — Retention Flywheel (Shopper Loyalty Hub, Referrals & Instant Store Credit)
- [ ] **BB 3.5** — Smart Merchandising & Multi-Step Cart Recovery
- [ ] **BB 3.6** — Bilingual (EN/FR) Storefront Switcher & Expanded Multi-Currency
- [ ] **BB 3.7** — Bookshop & Small Press Superpowers (Bookshop-Gated ONIX 3.0, Pre-Order Flip, Special Editions)
- [ ] **BB 3.8** — Zero-Violation A11y Baseline (29 Themes), Storefront PWA & Agentic Discovery

---

## Area 4: Merchant Admin, Studio & Bookings Superpowers (Phase 4)

- [ ] **BB 4.1** — Analytics 2.0 (Cohorts, Retention, LTV, Profit Margins & Exports)
- [ ] **BB 4.2** — High-Velocity Admin UX (Bulk Editor, Global Shortcuts & Live Alerts)
- [ ] **BB 4.3** — Visual Lifecycle Email Automation
- [ ] **BB 4.4** — Studio Collaboration, App Blocks & Storefront Experiments
- [ ] **BB 4.5** — Bookings Plan 6 (Two-Way Calendar, Auto-Waitlist, Video & Recurring)
- [ ] **BB 4.6** — Shop Backend Modularization & Dependency Hygiene
