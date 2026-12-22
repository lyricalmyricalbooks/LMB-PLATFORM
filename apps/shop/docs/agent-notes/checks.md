# How the shop's checks work

Detail behind `AGENTS.md` › Verification, moved word for word from the old guide. Only the repo root's
`.github/workflows/ci.yml` runs: where a note below names this folder's own workflow or its jobs (`studio-browser`,
`studio-controls`, `storefront-smoke`), read it as the original shop's setup and a script you can still run by hand.

## Verification

- **CI** (`.github/workflows/ci.yml`) runs `pnpm test`, `pnpm run typecheck`, `vite build`, the Studio browser
  checks (`pnpm run test:studio`) and the Studio control check (`pnpm run test:studio-controls`) on every PR.
  **Faster checks (20 October 2026):** the two Studio suites (~15 min each on one machine) run split across machines
  (`STUDIO_SHARD=k/3` in `studio-e2e.mjs`: every third check; `AUDIT_SHARD=k/4` in `studio-control-audit.mjs`: every
  fourth control, section fields one device per shard), and jobs `studio-browser` / `studio-controls` report the shards
  under the old check names. They run on pull requests only (a push to main runs `test`), and a PR touching only
  `functions/`, `docs/`, release notes, rules or root `*.md` passes them at once (`changes` job). Every check must stay
  independent (its own page); a new check is placed on a shard by its position, so nothing to update.
  **Faster merging (22 October 2026):** browser jobs set up Chromium with `.github/actions/chromium` (cached browser; apt
  packages only when `ldd` finds one missing — `--with-deps` sometimes hung 10 min). Section fields are dealt across all
  control shards. The control baseline is one file per control in `scripts/studio-control-baseline/` (`~` for `:`), read
  and written only through `scripts/studioControlBaseline.mjs`, so parallel PRs adding controls never conflict. A branch that still edits the old `.json`: merge main, run
  `node scripts/studioControlBaseline.mjs scripts/studio-control-baseline.json`, then delete the `.json`.
- **Shopper click-through:** CI job `storefront-smoke` (same pull requests as the Studio checks) serves `vite build` and runs
  `pnpm run test:storefront` (`scripts/storefront-smoke.mjs`): home, book page, add to bag, checkout (filled in up to Pay: name, a Toronto address, a delivery choice), collection, wishlist,
  tracking, account, admin sign-in, 404, search and phone against the live published catalog. It fails on a page error,
  on the error panel and on a caught section/page crash ("failed to render" / "Storefront render error"), never writes
  (cookies rejected, no email typed, nothing paid). `CHROMIUM_PATH` reuses a local browser; `SMOKE_URL` checks a running site.
- **Demo shop (28 October 2026):** LMB-PLATFORM's `npm run demo` (`demo/`, `docs/demo-shop.md`) runs this shop, the stockroom and
  the Functions on the Firebase emulators (project `demo-colophon-test`). `src/lib/emulators.ts` switches Firestore, Firestore Lite,
  Auth, Storage and the Functions address to the emulators only when the build has `VITE_FIREBASE_EMULATORS=true` **and** the
  profile's project starts with `demo-`; App Check is then skipped. Off for every real build (`emulators.test.ts`).
- **Accessibility (plan 8.8):** root CI job `shop-accessibility` runs `pnpm run test:a11y` (`scripts/a11y-check.mjs`):
  axe-core 4.14.1 (WCAG 2.1 A/AA) in Chromium over every `THEME_LIBRARY` theme and the starting look, on home, a book
  page and checkout, through `a11y-fixture.html` (sample books, shop data never answered). Known problems sit in
  `scripts/a11y-baseline.json` (`<theme> <page> <rule>`: nodes); more fails, `--update` only lowers it. Fix, never raise.
- **Studio in this repo's CI:** root job `shop-studio` runs `pnpm run test:studio` (four shards since 1 December 2026, `STUDIO_SHARD=k/4`) on every pull request; the control check is not in CI yet.
- **Studio fixture:** `pnpm dev` then open `/studio-fixture.html` — the real Studio with in-memory data
  (`studio/fixture/fakeStudioApi.ts`; writes are recorded in `window.__studioFixture.calls`, nothing reaches
  Firestore). `pnpm run test:studio` drives it in Chromium (`CHROMIUM_PATH` to reuse an installed browser,
  `STUDIO_SHOTS=dir` for screenshots). Extend `scripts/studio-e2e.mjs` when Studio behaviour changes.
  `pnpm run typecheck` (`scripts/typecheck-ratchet.mjs`) fails when any file gains type errors over
  `scripts/typecheck-baseline.json`; after fixing errors run it with `--update` to lower the baseline.
- `npm test` (vitest, node env): includes the registry/renderer parity test, nav,
  discount-state, order-status/CSV, cart-quantity and the **theme draft/publish
  separation** test (Firestore mocked) — a draft/discard must never write `design`.
- **Unused files (11 November 2026):** `scripts/unusedFiles.test.ts` fails on any file under `src/` that no page the build
  serves reaches (entry scripts of the `*.html` files, then imports, `import()` and `import.meta.glob`); tests don't count.
  Delete it or wire it in; one kept on purpose goes in its `KEPT` list with the reason.
- `tsconfig.json` (`strict: true` since 25 October 2026, `noEmit`) exists for type-checking only; Vite does not use it.
  The 70 errors strict mode found in older files were all fixed on 27 October 2026, so `scripts/typecheck-baseline.json` is
  empty and any type error now fails CI; keep new code strict-clean.
- **Lint:** `pnpm run lint` (`scripts/lint-ratchet.mjs`, CI step in `test`) runs oxlint with `.oxlintrc.json` (correctness
  rules, `react-hooks/rules-of-hooks`, unused variables; `_`-prefixed names are allowed) over `src`, `functions`, `scripts`
  and fails when a file gains problems over `scripts/lint-baseline.json`; run with `--update` after fixing some. The baseline has been empty since 27 October 2026 (all 94 old unused names removed), so any new
  problem fails CI. React
  Compiler rules and `exhaustive-deps` are off on purpose (fixing them changes behaviour). Functions named `use…` are hooks
  to the linter: don't name a plain helper that way.
- Use `pnpm install` (`react`/`react-dom` 19.3.1 are optional peer deps that pnpm installs from the lockfile —
  a plain `npm install` leaves them out). Vitest also runs `functions/*.test.js`, so run
  `npm ci` in `functions/` first.
- Older page-level visual checks used a throwaway harness that mounts a page with mocked
  `adminApi` data (not committed). Screenshots: `docs/screenshots/riso/`.

