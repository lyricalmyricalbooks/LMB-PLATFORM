# CLAUDE.md — LMB Platform

The one guide for every AI helper working in this repository. Add new repo-wide rules here.

> **Scope:** this guide covers this repository only. If other repositories are open in the same session, follow each one's own
> guide for its files. Inside `apps/shop/` and `apps/stockroom/`, read that app's `CLAUDE.md` too; where they disagree with
> this file, this file wins.

The platform behind **Colophon**: a self-serve shop and stockroom for small presses and any shop that sells things or
services. Shops sign up as a Bookshop, a General shop or a Services shop. Every shop lives in **one shared Firebase
project, each in its own folder** (`docs/shared-system.md`, decided 10 November 2026; it replaced one project per shop).
`apps/` holds the platform's copies of the shop and stockroom (see `apps/README.md`); the folder map is in `README.md`.

## Where things are

- `README.md` › *What lives here* is the folder map (every top-level folder in one line; `repo-layout.test.js` keeps it
  honest). Read it before adding a folder, and add the new folder's line there.
- `apps/shop/CLAUDE.md` and `apps/stockroom/CLAUDE.md` guide the two app copies; each area of the shop has its own short
  guide next to its code, with feature notes in `apps/shop/docs/agent-notes/` (newer ones: a dated file in the area's folder).
- `docs/decisions/` and the older `docs/decisions.md` (choices made and why), `docs/shared-system.md` (one folder per shop), `docs/run-book.md` (what to do
  about each alert), `docs/updating.md` (how a release reaches shops), `docs/test-shop.md`, `docs/code-plan.md`.

## Commands

```bash
npm test                  # every platform test (node --test; the list of folders is in package.json)
npm run walkthrough       # every platform page on made-up data, no emulators (walkthrough:all also starts the demo)
npm run demo              # test shop, admin, Studio and stockroom against the Firebase emulators (docs/demo-shop.md)
cd apps/shop && pnpm install --frozen-lockfile && pnpm test && pnpm run typecheck && pnpm run lint   # shop copy
cd apps/shop/functions && npm ci                                                                     # before shop tests
cd apps/stockroom && npm ci && npm test && npm run lint && npm run typecheck                         # stockroom copy
```

Only the root `.github/workflows/ci.yml` runs (the copies' own workflows never do). Its jobs: `changes` (decides what runs), `workflow-security`, `test` (platform),
`shop`, `shop-studio`, `shop-accessibility` (also the template buttons), `shop-admin-phone`, `shop-speed`, `starter-screens`, `starter-pictures` (the website cards still show the real website), `websites-before-after` (every page of every starter, main against the change), `designer-settings` (designer speed, and every setting still changes the page), `stockroom`, `stockroom-phone`, `windows`,
the rules jobs (`shop-rules`, `stockroom-rules`, `waitlist-rules`: the real rules engine via
`apps/shop/scripts/firestore-rules-emulator.mjs` and `apps/stockroom/scripts/rules-emulator.mjs`), the browser checks
(`release-check-browser`, `walkthrough-browser`, `demo-keeps-stockroom`), and `ready to merge`, which is green only when everything
the change needs has passed.
A **skipped** check counts as passed when merging: the `changes` job runs only the checks a PR's files can
affect, a newer push cancels the older run, and a push to main runs only the quick checks (`docs/ci-speed.md`).

## Rules

- **Never change Julian's own repos for the platform.** `LyricalmyricalWebsite` and `lyrical-inventory` must keep working in
  all circumstances. Product work happens only in `apps/`. Outside `shops/`, `apps-isolation.test.js` fails the build on a
  live Lyricalmyrical project id or key, on "lyricalmyrical" in code, on a real email address and on a Firebase project
  that isn't the test shop's, the platform's or a made-up one. Use placeholders (`owner@example.com`, `*.example`,
  `lmb-test-shop`, `yourpress.*`); extend its lists only for a company's sender address or a made-up test fixture.
- **One folder per shop (the shared system, `docs/shared-system.md`).** All shops share one Firebase project; each shop's data and files live only under `shops/<shopId>/`, and every rule sits inside `match /shops/{shopId}` and trusts a sign-in only through `signedInHere()`. Never write a path outside the shop's folder, never use a collection-group query or `{path=**}` rule, and add a two-shop check to the rules emulator script for every new rule.
- **Platform keys stay here.** The Stripe platform key lives only in `services/payments`. Email has no sending key: it
  goes out through the Gmail API from the platform's Google Workspace mailbox (`services/email`, Resend was dropped on
  10 November 2026). Never copy a platform key or sign-in into a shop's folder or into client code.
- **Every step can be re-run.** Setup steps and data changes must be safe to run twice and must record what they did, per shop, in that shop's `audit-log` and in the shop registry.
- **Prefer retry over delete.** Never delete a half-made Google Cloud project to start over: deleted projects linger 30 days and their names can't be reused.
- **No AI test runs without the owner's yes (24 December 2026).** A test that asks a real AI costs real money. Never give one
  an automatic start or put one on GitHub, and never run one until he has said yes to that run and its price. That
  includes asking a live helper test questions. Test with made-up answers. `paid-ai.test.js` lists the only files that may
  reach a paid AI and fails on any other; adding one there, or raising a limit, needs his yes too.
- **Real money and real shops.** Never point tests at live keys or a paying shop. Use the test shops: Test Press
  (books, `lmb-test-shop.web.app`), Test Goods (general, `lmb-test-goods.web.app`), Test Press US
  (`lmb-test-press-us.web.app`) and Test Studio (services) (`docs/test-shop.md`).
- **Customer-facing words never name a rival** (say "Bring your shop with you").
- **Plain words.** Shop owners never read technical words (Firebase, key, webhook and the rest); `plain-words/` holds
  the list and the tests. Never show setup plumbing to a shop owner, and never suggest they hire a lawyer or accountant.
- Node 22, plain ES modules. Each folder picks its own tools when its work starts and records it in `docs/decisions/`
  (the shop copy is React + Vite, the stockroom copy plain JavaScript, `setup/` and `signup/` have no framework).

## Design (Julian's top rule)

- **Every screen must be world-class**: the shop admin, website templates and starters, the control room, sign-up and
  emails. Clear hierarchy, excellent typography, generous spacing, polished on desktop and phone, and every state
  designed (empty, loading, error, success). Never ship "works but looks rough".
- Follow the Colophon look (one admin look: bento layout, cream, mint tile, black pills; shared styles in
  `shared/admin-look/`, `docs/admin-look-plan.md`) and Julian's mockups exactly (the newest is
  `admin-redesign/v4` in the project files).
- **Adding to a page re-checks the whole page** (Julian, 4 December 2026): screenshot the full page with realistic data and keep it inside the page budget in `apps/shop/src/app/admin/CLAUDE.md` › Look and components, so no page ever needs a clean-up redesign.
- **Prove UI work with screenshots** at desktop and phone width, review them yourself before calling it done, and show
  the real Studio and the real admin, never a drawn mock.
- Every shop-facing feature lives in the one admin, every website template and starter is fully editable in Studio,
  and help lives only inside the shop admin. Book-only features (authors, royalties, ISBN) show only for bookshops.
  When a feature ships, give the control room a view of it.

## How to work

- **New features: plan first, then Julian's yes.** Put the plan in front of him (an artifact) before building.
- **Finish approved plans without stopping.** Once Julian approves a plan, work through every step and message him only
  when a step truly needs him (a sign-in, a 2FA code, a test card, a key from another company).
- **Do the checking yourself.** Use Claude in Chrome to try work in the control room and the test shops' admins instead
  of giving Julian click-steps. Fix failing checks and root causes without being asked.
- **How updates reach shops** (`docs/updating.md`): a merge to main puts the platform site live and updates the test
  shops by itself; real shops get it only through the "Send the update to shops" workflow.
- The guides inside `apps/shop/` and `apps/stockroom/` were copied from Julian's own repos. Their code notes still
  apply, but where they disagree with this file (check names, deploys, which project, who merges), this file wins.

## Pull requests

- **Every finished change gets a pull request, without being asked** (every AI tool; unless the owner wants it kept local). If your tool can't, say so in the reply.
- **Codex cloud sessions:** For completed code changes, use the GitHub connector to check open work and create the pull request after pushing a task branch. Use authenticated Git or the GitHub CLI for steps the connector cannot perform. Follow the merge rule below. After merge, verify the platform and test shop workflows for the merged commit and report the PR and deployment links. Keep customer shop rollouts separate. Respect requests for local-only work, drafts or review before merging.

- `/release-manager` (`.claude/skills/`) has the steps from merge to live, and going back.
- Run `npm test` before pushing, plus the checks of any app copy you changed, from its folder.
- After a change, end the reply with a "Next moves" list written for the shop owner, in plain words: up to 5 suggestions, best first, each with **What** (one concrete action), **Why it matters to you** (a real sale, customer, screen or order) and **Effort** (quick, medium or larger, and what that means). No code names in those sentences, tie them to what just changed, and offer to do the top one. If nothing is worth doing, say "nothing pressing".
- **Merge your own PRs automatically (owner's instruction, 27 October 2026).** Open PRs ready for review and wait for the
  check named `ready to merge`. It is green only when every check this change needs has passed. Skipped checks count as
  passed: a pull request runs only the checks its files can affect. Then merge (merge commit, pinned to the head SHA) if
  there is no conflict. Never merge while it is red, pending or missing: fix it first.

### Working next to other threads

Several threads change this repository at once. These rules come from replaying every clash since 8 December 2026.

- **Before starting on a screen, look at what the open pull requests change** (`gh api repos/{owner}/{repo}/pulls`, then
  each one's `/files`). If one changes the same file, build on its branch or wait until it merges.
- **Lists stay one entry to a line** (menu pages, page ids, icons, what a save leaves alone), and a new page goes beside its
  own kind, not at the end. Two threads adding a page then never clash. Never fold such a list back onto one line.
- **A new note is a new file, never an addition to a shared one.** Feature notes: `apps/shop/docs/agent-notes/<area>/YYYY-MM-DD-<topic>.md`
  (area: `admin`, `studio`, `site` or `functions`), or
  `apps/stockroom/docs/agent-notes/YYYY-MM-DD-<topic>.md`. Decisions: `docs/decisions/YYYY-MM-DD-<topic>.md`. The file name is the
  index, so add no line anywhere else. Edit the older files (`agent-notes/<area>.md`, `docs/decisions.md`) only to correct them.
- **If main itself is broken, fix it once, in its own small pull request,** and tell the coordinator so the other threads
  know. Look for an open fix first, and never carry the same fix inside your own pull request.
- **Merge main into your branch once, right before the final push,** not after every merge. Merge again only for a clash or
  a fix you need.
- **A check after every merge (`stuck-pulls.yml`) comments on a pull request that clashes with main, whose checks never started or that stayed red.** If one lands on yours, fix it then; one waiting for the owner's yes is kept ready, not merged.
- When a notes file does clash, GitHub's page shows a conflict, but merging main on your machine keeps both sides by
  itself (`.gitattributes`). Read the result once for doubled lines.
