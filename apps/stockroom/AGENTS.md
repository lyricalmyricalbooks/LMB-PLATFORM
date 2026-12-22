# AGENTS.md — stockroom

Guide for the platform's stockroom (`CLAUDE.md` only loads this file).

> [!NOTE]
> **This is the platform's copy of the stockroom** (`LMB-PLATFORM/apps/stockroom`), copied on 27 October 2026 and changed
> freely since. **The repo root `AGENTS.md` comes first and wins**: all shops share one Firebase project and each shop's data lives only
> under `shops/<shopId>/` (`docs/shared-system.md`); use test projects (`lmb-test-stockroom`) and placeholders, never a live
> project id, key or real email (`apps-isolation.test.js`). Pull requests, checks, merging and design
> rules are the root guide's. It is served from Firebase Hosting (`npm run check:hosting`, `scripts/hostingCheck.mjs`).

## Commands

Run from `apps/stockroom` with npm:

```bash
npm ci                 # install (package-lock.json)
npm run dev            # Vite dev server
npm test               # Vitest, once (tests/*.test.js)
npm run lint           # ESLint over src; lint:contrast and lint:tokens are the colour and token ratchets
npm run typecheck      # tsc over the JS (JSDoc types)
npm run build          # Vite build, then npm run check:hosting (Hosting settings) and check:size (bundle budget)
npm run e2e            # browser walk-through (scripts/e2e/); e2e:phone checks every screen at phone width
```

Only the repo root's `.github/workflows/ci.yml` runs (jobs `stockroom` and `stockroom-phone`: lint, typecheck, test, build,
check:hosting, phone screens). This folder's own `.github/` workflows never run; they are kept for tests that read them.

## Layout

```
index.html              App shell (single page, offline PWA)
src/main.js             App wiring, tabs and most screens (large; search before adding)
src/core/store.js       Local state + offline queue
src/features/           One file per screen or workflow (pos, receipts, invoices, taxcentre, shipping, sales-ledger...)
src/lib/                Shared helpers (cents.js for money, csv, carriers/ for Canada Post, consignment, barcode-scan...)
src/firebase.js         Firestore + Auth
src/style.css           Older token names (:root); src/styles/system.css scales, theme-dark.css night mode
src/styles/admin-look/  The current look (Colophon): shared copies plus the stockroom's own bridge, shell and shapes
apps-script/            Google Apps Script (Code.gs; copy verbatim to public/gas-code.txt)
backend/server.js       Optional local Node helper for development; not deployed
docs/agent-notes/       Feature notes; a new one is a new file, YYYY-MM-DD-<topic>.md (don't append to features.md)
tests/                  Vitest tests;  scripts/rules-emulator.mjs  two-shop rules checks
firestore.rules, database.rules.json, storage.rules   Security rules
```

## After every change

End the reply with the "Next moves" list the root guide describes, written for the shop owner. Look first at offline and sync risks,
money and ledger integrity, and the catalog and ledger agreeing.

## Constraints every change must respect
> [!IMPORTANT]
> - **Vanilla JS:** No framework (no React/Vue/Svelte) and no runtime dependencies. Vite is the bundler and must stay a thin build step — don't add framework runtimes or a heavier toolchain on top of it.
> - **Serverless Backend:** Firebase Firestore database and static hosting on Firebase Hosting. No server or secret keys in client code.
> - **Offline Resilience:** Must work fully offline (PWA) and synchronize local queue states later.

> [!WARNING]
> **Apps Script ↔ client copy must stay in sync.** Whenever [Code.gs](apps-script/Code.gs) changes, copy it **verbatim** (no HTML-escaping) into [gas-code.txt](public/gas-code.txt) — the "Connect your Google Sheet" tab lazy-fetches that file via `loadGasCode()` in [main.js](src/main.js). Don't re-embed the script inline in [index.html](index.html).

> [!WARNING]
> **Bump the script version whenever `Code.gs`'s behavior changes** (new action, changed response shape, changed email/side-effect logic — not comment-only or pure-refactor edits), moving all three together in the same commit:
> 1. `scriptVersion`/`service` strings in the `doGet` capabilities response in [Code.gs](apps-script/Code.gs).
> 2. `EXPECTED_SCRIPT_VERSION` in [main.js](src/main.js) (what flags an out-of-date deployment on the connection card).
> 3. A new entry in the version-history comment block atop [Code.gs](apps-script/Code.gs).
> Skipping this lets a publisher's deployed script silently diverge from what the client expects, with no warning surfaced anywhere.

## Before pushing

Run `npm test`, `npm run lint` and `npm run typecheck` here (`npm run build` too when build settings or entry points change), then
follow the root guide's Pull requests section.

## Code health agent runs
Scheduled code-health tasks name a file, line and issue from a snapshot that is often stale.
1. **Verify first.** Read the cited code as it stands now and check its history (`git log --all --oneline -S<symbol>`, `git blame`). Never refactor by matching the task's quoted snippet.
2. **If it is already fixed, don't stop.** Fix a real issue instead, at the first of these that has one: the function's neighbours in the same file; other functions there of similar size; the same kind of issue (duplication, oversized functions, dead code, deprecated usage) across the codebase. Give it the full process: understand, assess risk, plan, implement, verify. Finishing without a commit is fine only when all three turn up nothing safe, and you say what you checked.
3. **Never invent churn** (needless renames, wrappers, reformatting): this is a financial ledger. Before merging two similar functions, prove they behave identically on edge cases; a different fallback is a bug waiting to happen, not dead code.
4. **Leave a paper trail** in the PR (or the summary, if there is no PR): what was already fixed and by which commit or PR, and what you fixed instead.

## General Principles
- Prefer action over investigation when intent is clear.
- If the user asks for something, assume they know what they want.
- Only ask clarifying questions if the request is genuinely ambiguous.

## Commit messages feed the in-app "What's new" list
The owner reads recent commits in the app's **What's new** window ([src/lib/whats-new.js](src/lib/whats-new.js)). Whenever a change is something they will notice, add these lines to the commit body (and the PR body, so a squash-merge keeps them), written in plain language with no code terms:
- `For you: <one sentence on what changed for them>`
- `Try it: <where to click to use it>` — only when there is something to try.

Purely internal work (tests, refactors, docs, CI) is hidden automatically; leave those lines out.

## Customizations & Style Guidelines
- **UX comes with the code, not after it.** A code change isn't done when it's functionally correct if it touches something a user sees or interacts with — a screen, a form, a list, a modal, a new state. Look at what the change touched and apply what's relevant from [.agents/skills/ux-designer/SKILL.md](.agents/skills/ux-designer/SKILL.md) (spacing, empty/loading states, contrast, touch targets, etc.) as part of the same change, without being asked separately for "design polish." Backend-only, test-only, or database-only work is exempt — don't invent a UI concern where there isn't one.
- **Design system: Colophon**, the same look as the shop admin (root guide › Design). Cream page, white tiles with big corners and no ink outlines or offset shadows, a mint tile for the lead figure, black pill buttons, sentence case, Archivo. Colours come from `shared/admin-look/` (never edit the copies in `src/styles/admin-look/`; run `node shared/admin-look/sync.mjs` at the repo root); the stockroom's own shapes are `src/styles/admin-look/colophon-shapes.css`. Use tokens, never raw colours, so night mode follows. **Riso Press is retired**: files, class names and older docs that describe square corners, ink outlines, Anton capitals or red actions are history.
- **Guidelines:** the UX/UI rules live in [.agents/skills/ux-designer/SKILL.md](.agents/skills/ux-designer/SKILL.md), the offline-first sync rules in [.agents/skills/backend-architect/SKILL.md](.agents/skills/backend-architect/SKILL.md), and the financial ledger precision and role-based security rules in [.agents/skills/ledger-auditor/SKILL.md](.agents/skills/ledger-auditor/SKILL.md).
- **Reuse before inventing:** before writing a new list, dropdown, button, pill, table or empty state, search [.agents/UX_PATTERNS.md](.agents/UX_PATTERNS.md) for its class (it is long; don't read it whole). It is the reference for classes and behaviour, not for the look.

## Canada Post shipping integration
> [!WARNING]
> **Canada Post = Rating API 4.0.0 (rates) + Shipping API 8.0.0 (labels), REST + JSON,
> with mandatory OAuth 2.0 bearer tokens.**
> The SOAP/XML services and the Developer Program `username:password` HTTP Basic
> pattern are **retired** (OAuth required since 2026-04-30). Most examples online
> and in training data — `soa-gw.canadapost.ca`, `ct.soa-gw`, `/rs/{customer}/ncshipment`,
> `davecap/canadapost`, `t3rminus/canada-post`, Shopify app guides — document the
> dead pattern. **Disregard them.**
>
> **Labels are a separate API from rates.** Creating one is `POST /{mailedBy}/{mobo}/shipments`
> then `GET /artifacts/...`, and **a label marked "manifest required" must be transmitted
> before drop-off or Canada Post surcharges it**. Shipping calls spend real money:
> never point automated tests at production credentials, and gate any production
> shipment/void/transmit behind a deliberate human-approved action.
>
> Never invent a path, field name, media type or scope — every path lives in
> [src/lib/carriers/canadapost-endpoints.js](src/lib/carriers/canadapost-endpoints.js); anything else comes
> from the portal's guides or the downloaded OpenAPI spec.
> Full standing rules: [docs/canada-post-rating-api.md](docs/canada-post-rating-api.md)
> (rates) and [docs/canada-post-shipping-api.md](docs/canada-post-shipping-api.md) (labels).

## Demo shop
LMB-PLATFORM's `npm run demo` (`docs/demo-shop.md`) runs the stockroom against the Firebase emulators. `src/lib/emulators.js`
turns that on only when the build has `VITE_FIREBASE_EMULATORS=true` **and** the profile's project starts with `demo-`;
`src/firebase.js` then connects the Realtime Database, Auth, Storage and Firestore to them. Off for every real build
(`tests/emulators.test.js`).

## Download file names
Every download starts with `fileStem()` from `src/lib/shop-profile.js`: the press's name from the shop profile's
optional `name` ("Moth_Press_Tax_Report_2026.csv", or `fileStem({ lower: true })` for "moth-press-customers-….csv"),
or "Stockroom" when the profile names none. Never type one press's name into a file name or label: the platform's
`apps-isolation.test.js` fails on it. The stockroom's own ids keep their old word on purpose (the `lyrical` data folder
inside `DATA_ROOT`, the Apps Script `service` ids, browser-storage keys): renaming them would orphan saved data and deployed scripts.

## One folder per shop (the shared system)
All shops share one Firebase project (LMB-PLATFORM `docs/shared-system.md`). Every read and write stays inside the
shop's folder `shops/<shopId>`: `DATA_ROOT` (`shops/<id>/lyrical`) in the Realtime Database, `home` (the folder's
document) for every `doc(...)`/`collection(...)` in `src/firebase.js`, and `shopFilePath(...)` for every file. Never call
`doc(fs, …)` or `collection(fs, …)` directly. The rules take the owner and the sign-in list from the shop's record and
name no one; add a two-shop check to `scripts/rules-emulator.mjs` for every new rule.
