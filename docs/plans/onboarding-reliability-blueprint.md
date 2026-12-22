# Shop Opening Reliability & Onboarding Blueprint (Pillars O1–O6)

> **Scope**: Pillars O1 through O6 across `signup/`, `join/`, `setup/`, `server/`, `control-room/`, `services/health/`, and `apps/shop/src/app/admin/`. `apps/stockroom/` and `site/` are untouched.

- [x] **Pillar O1 — Self-Healing Shop Opening Engine**:
  - Stale `"making"` auto-recovery (`MAKING_STALE_MS = 10m`) in `signup/shopMaker.js` (`sweep()`, `retry()`, `progress()`).
  - Calm `"securing"` SSL phase (`waitingReason: "securing-address"`) in `signup/making.js`, `signup/frontDoor.js`, and `join/app.js`.
  - Welcome email reordered **after** Step 8 live check (`setup/sharedSteps.js`).
  - `server/jobsNudge.js` transient 5xx/network 1-retry + 4000ms timeout.
- [x] **Pillar O2 — Shop Opening Doctor, Canary & Control-Room Rescue**:
  - Pre-flight Opening Doctor (`setup/openingDoctor.js`).
  - End-to-end synthetic opening canary (`setup/openingCanary.test.js`).
  - Control Room stuck-shop inspector, lock releaser, force-resume, and welcome resend (`control-room/openingRescue.js`).
- [x] **Pillar O3 — Zero-Friction Front Door & Single-Sign-In Handoff**:
  - Spaced/dashed 6-digit code normalization, blocked popup & in-app browser email-code fallback, onboarding draft persistence, and single-sign-in handoff retry (`signup/signInAssist.js`, `join/app.js`).
- [x] **Pillar O4 — Path-Aware Guided Launch, Sample Store & Practice Order** (`apps/shop/src/app/admin/onboardingTracks.ts`). Removed in Phase 29: copy of the live opening wizard.
- [x] **Pillar O5 — Country Starter Defaults & 5-Point Go-Live Gate** (`apps/shop/src/app/admin/launchGate.ts`). Removed in Phase 29: copy of the live opening wizard.
- [x] **Pillar O6 — Stuck-Signup Alerting & First-48-Hour Activation Nudges** (`services/health/stuckSignups.js`, `signup/activationNudges.js`). Activation nudges removed in Phase 29: copy of the live setup reminders.
