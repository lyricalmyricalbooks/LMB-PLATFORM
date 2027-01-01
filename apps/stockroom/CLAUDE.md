# CLAUDE.md: stockroom

The platform's stockroom: stock, sales and bookkeeping for a shop, on one page that works offline. It began as a copy of Julian's own inventory app and has changed freely since; most of its screens also open inside the shop's one admin.

**The repo root `CLAUDE.md` comes first and wins.** It has the rules on shop folders, test projects, design, pull requests and the end of a reply ("Next moves": here, look first at offline and sync risks, the ledger adding up, and the catalog and ledger agreeing).

## Commands

Run from `apps/stockroom` with npm:

```bash
npm ci
npm run dev
npm test               # one file: npx vitest run tests/name.test.js
npm run lint           # also lint:contrast and lint:tokens, after a style change
npm run typecheck
npm run build          # then check:hosting and check:size
npm run e2e            # a fair day in a real browser; e2e:phone checks every screen at phone width
```

Before pushing: `npm test`, `npm run lint` and `npm run typecheck`, plus the build when its settings or entry points change. This folder's own `.github/` workflows never run; tests read them.

## Where things are

```
src/main.js             App wiring, tabs and many screens (20,000 lines: search before adding)
src/features/           One file per screen or job
src/core/store.js       Saved state and the offline queue
src/lib/                Shared helpers (cents.js for money, carriers/ for Canada Post, shop-profile.js)
src/firebase.js         Every read and write to Firebase
src/styles/admin-look/  The look: copies of shared/admin-look plus the stockroom's own shapes
apps-script/Code.gs     Runs in a shop's own Google Sheet
backend/server.js       A helper for your own computer, never deployed
docs/agent-notes/       Feature notes: a new one is a new file, YYYY-MM-DD-<topic>.md
scripts/rules-emulator.mjs   Two-shop checks of the security rules
```

## Rules

**One folder per shop**
- Every read and write stays inside `shops/<shopId>`: `DATA_ROOT` in the Realtime Database, `home` for every `doc(...)` and `collection(...)` in `src/firebase.js`, `shopFilePath(...)` for every file. Never call `doc(fs, …)` or `collection(fs, …)` directly.
- The rules name nobody: the owner and the sign-in list come from the shop's record. Every new rule gets a two-shop check in `scripts/rules-emulator.mjs`.
- Start every download's name with `fileStem()` (`src/lib/shop-profile.js`), never one press's name.
- The old word stays in stored ids on purpose (the `lyrical` data folder, the Sheet script's `service` ids, browser storage keys): renaming one orphans saved data.

**What the app is**
- Plain JavaScript: no framework and no runtime dependencies. Vite stays a thin build step.
- It works fully offline and sends its queue later (`docs/offline-sync-rules.md`).
- No secret key in the pages.
- Read `docs/money-rules.md` before touching money or the ledger.

**The Google Sheet script**
- When `apps-script/Code.gs` changes, copy it exactly into `public/gas-code.txt` (`npm test` fails if they differ). Never paste the script into `index.html`.
- When what it **does** changes, move its version in the same commit, or a shop's old script goes unnoticed: `scriptVersion`/`service` in its `doGet` answer, the `Unified Backend (vNN)` header on line 1, a new entry in its version history, and `EXPECTED_SCRIPT_VERSION` in `src/main.js`.

**Canada Post**
- Rates and labels use the newer REST services with OAuth tokens. Nearly every example online and in training data shows the retired ones (`soa-gw`, `ncshipment`, username and password): ignore them.
- Never invent a path, field or scope. Every path is in `src/lib/carriers/canadapost-endpoints.js`; the rules are in `docs/canada-post-rating-api.md` and `docs/canada-post-shipping-api.md`. Read them first.
- **Labels cost real money.** No test touches a live account, and buying, voiding or sending one needs a person's yes. A label marked "manifest required" must be transmitted before drop-off, or Canada Post adds a charge.

**The demo**
- `npm run demo` at the repo root runs the stockroom on emulators. That needs both `VITE_FIREBASE_EMULATORS=true` in the build and a project id starting with `demo-` (`src/lib/emulators.js`); it is off in every real build.

## Design

- Any change someone will see includes its own polish: spacing, empty and loading states, contrast, touch targets (`docs/design-rules.md`).
- The look is Colophon, the same as the shop admin. Never edit the shared copies in `src/styles/admin-look/`: change `shared/admin-look/` and run `node shared/admin-look/sync.mjs` at the repo root. The stockroom's own shapes are in `colophon-shapes.css`. Use tokens, never raw colours, so night mode follows.
- Riso Press is retired: square corners, ink outlines, Anton capitals and red buttons in older files and docs are history.
- Before writing a new list, button, table or empty state, search `.agents/UX_PATTERNS.md` for its class (it is long: don't read it whole). It is the reference for classes and behaviour, not for the look.

## What's new

The owner reads commits in the app's What's new window (`src/lib/whats-new.js`). When a change is something they will notice, add these lines to the commit and pull request body, in plain words:
- `For you: <one sentence on what changed for them>`
- `Try it: <where to click>`, only when there is something to try.

Leave them out of tests, refactors and CI work.

## Scheduled code-health tasks

They name a file and line from a snapshot that is often old.

1. Read the code as it is now, and its history (`git log --all --oneline -S<symbol>`).
2. If it is already fixed, fix a real issue nearby instead: the same file, then functions of similar size, then the same kind of issue elsewhere. Stop without a change only when none is safe, and say what you checked.
3. Never invent churn. This is a money record: before merging two similar functions, prove they agree on the edge cases.
4. Say in the pull request what was already fixed, by which one, and what you fixed instead.
