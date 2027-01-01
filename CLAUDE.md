# CLAUDE.md: LMB Platform

The platform behind **Colophon**: a self-serve shop and stockroom for small presses and any shop that sells things or services. All shops share **one Firebase project, each in its own folder** (`docs/shared-system.md`). The owner is Julian, who is not a developer.

This guide covers this repository only. If others are open in the same session, each one's own guide rules its files. Inside `apps/shop/` and `apps/stockroom/`, read that app's `CLAUDE.md` too; where they disagree with this file, this file wins.

## Where things are

- `README.md` › *What lives here*: every top-level folder in one line. Add a line for a new folder (`repo-layout.test.js`).
- `apps/shop/CLAUDE.md`, `apps/stockroom/CLAUDE.md`: the two app copies. The shop's areas have their own short guides beside the code.
- `docs/decisions/` and the older `docs/decisions.md`: choices made and why.
- `docs/shared-system.md` (one folder per shop), `docs/updating.md` (how a release reaches shops), `docs/run-book.md` (what to do about each alert), `docs/test-shop.md`, `docs/ci-speed.md`.

## Commands

```bash
npm test                  # every platform test; one file: node --test path/to/name.test.js
npm run walkthrough       # every platform page on made-up data
npm run demo              # test shop, admin, Studio and stockroom on emulators (docs/demo-shop.md)
cd apps/shop && pnpm install --frozen-lockfile && (cd functions && npm ci) && pnpm test && pnpm run typecheck && pnpm run lint
cd apps/stockroom && npm ci && npm test && npm run lint && npm run typecheck
```

Node 22, plain ES modules. Only the root `.github/workflows/` run; the copies' own never do. CI runs only the checks the changed files can affect, and a push to main runs only the quick ones.

## Rules

- **Never change Julian's own repos for the platform.** `LyricalmyricalWebsite` and `lyrical-inventory` keep working whatever happens here. Product work happens in `apps/`. `apps-isolation.test.js` fails on a live Lyricalmyrical id or key, on "lyricalmyrical" in code, on a real email address and on an unknown Firebase project: use placeholders (`owner@example.com`, `*.example`, `lmb-test-shop`, `yourpress.*`).
- **One folder per shop.** A shop's data and files live only under `shops/<shopId>/`. Every rule sits inside `match /shops/{shopId}` and trusts a sign-in only through `signedInHere()`. No collection-group query and no `{path=**}` rule. Every new rule gets a two-shop check in the rules emulator script.
- **Platform keys stay here.** The Stripe platform key lives only in `services/payments`. Email has no key: it goes out through Gmail from the platform's mailbox (`services/email`). Neither ever reaches a shop's folder or the browser.
- **Card payments go through Stripe only.** Square is dropped: its code stays, switched off. Don't add to it.
- **Every step can run twice.** Setup steps and data changes are safe to repeat and record what they did in the shop's `audit-log` and the shop registry. Retry a half-made Google Cloud project, never delete it: its name can't be used again.
- **No AI test or practice run without the owner's yes to that run and its price,** never an automatic one, never on GitHub. That includes asking a live helper test questions. `paid-ai.test.js` lists the only files that may reach a paid AI; adding one or raising a limit needs that yes too.
- **No live keys and no paying shop in a test.** Use the test shops (`docs/test-shop.md`): Test Press (books), Test Goods (general), Test Press US and Test Studio (services).
- **Keep a feature Julian doesn't want;** turn it off with its switch in the control room. Every new feature gets a switch and a view there.
- **Colophon is for any kind of shop.** Book-only features (authors, royalties, ISBN) show only in bookshops. Never assume a shop is in Toronto or Canada: its address decides currency, time zone and examples.

## Words people read

- **Plain words.** Shop owners never read technical words (Firebase, key, webhook…) or see setup plumbing; `plain-words/` holds the list and the tests.
- Never name a rival ("Bring your shop with you"), and never suggest hiring a lawyer or accountant.

## Design (Julian's top rule)

- **Every screen is world-class,** on desktop and phone, in every state (empty, loading, error, success): admin, templates and starters, control room, sign-up, emails. "Works but looks rough" never ships.
- **The look is Colophon bento:** cream page, white tiles, mint lead tile, black pills, its own fonts. Shared styles are in `shared/admin-look/` (`docs/admin-look-plan.md`). Follow Julian's mockups exactly (the newest is `admin-redesign/v4` in the project files).
- **Adding to a page re-checks the whole page** with realistic data, inside the page budget in `apps/shop/src/app/admin/CLAUDE.md`.
- **Prove it with screenshots** at desktop and phone width, and look at them first. Show the real Studio and admin, never a drawn mock.
- **A redesign is finished only when the screen compare is clean** (`screens/README.md`).
- Every shop-facing feature lives in the one admin, help included. Every template and starter is fully editable in Studio.

## How to work

- **A new feature needs Julian's yes to a plan first** (show it as an artifact). Then finish every step; message him only for a sign-in, a 2FA code, a test card or another company's key.
- **Do the checking yourself.** With Claude in Chrome, try the work in the control room and the test shops instead of giving Julian click-steps. Fix failing checks at the cause without being asked.
- **A merge to main** puts the platform site live and updates the test shops. Real shops get it only when Julian sends it (`docs/updating.md`).

## Pull requests

- **Every finished change gets a pull request, without being asked** (every AI tool; unless the owner wants it kept local). Open it ready for review. If your tool can't, say so in the reply.
- **Codex cloud:** use the GitHub connector to check open work and open the pull request, and Git or the GitHub CLI for what it can't do.
- Before pushing, run `npm test`, plus the checks of any app copy you changed.
- **Merge it yourself** once `ready to merge` is green and nothing clashes: a merge commit, pinned to the head SHA. A skipped check counts as passed. Never merge while it is red, pending or missing. `/release-manager` has the steps, the proof and the way back.
- **If `stuck-pulls.yml` comments on yours, fix it then.** One waiting for the owner's yes is kept ready, not merged.

### Working next to other threads

Several threads change this repository at once.

- **Before starting on a screen, see what the open pull requests change** (`gh api repos/{owner}/{repo}/pulls`, then each one's `/files`). If one changes the same file, build on its branch or wait.
- **Lists stay one entry to a line** (menu pages, page ids, icons, what a save leaves alone), and a new page goes beside its own kind.
- **A new note is a new file,** and its name is the index: `apps/shop/docs/agent-notes/<admin|studio|site|functions>/YYYY-MM-DD-<topic>.md`, `apps/stockroom/docs/agent-notes/YYYY-MM-DD-<topic>.md`, `docs/decisions/YYYY-MM-DD-<topic>.md`. Older shared files are only corrected.
- **If main is broken, fix it once, in its own small pull request,** and tell the coordinator. Look for an open fix first.
- **Merge main into your branch once,** right before the last push. Notes keep both sides by themselves on your machine, even when GitHub shows a clash; read them once for doubled lines.

## End of the reply: "Next moves"

After a code change, end with up to five suggestions, best first, tied to what just changed. Each has three lines:

- **What:** one concrete action, said as you would out loud.
- **Why it matters to you:** a real sale, customer, screen or order.
- **Effort:** quick, medium or larger, and what that means in time.

Write them for the shop owner, with no code names in the sentences. Offer to do the top one. If nothing is worth doing, say "nothing pressing".
