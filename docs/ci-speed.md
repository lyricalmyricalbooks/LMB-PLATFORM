# How the checks stay fast

## 24 December 2026: two new checks, two machines

`websites-before-after` (about 5 minutes) and `designer-settings` (about 10) run only when a change can reach the pages or the
designer's settings (`websites` and `settings` in `affected.mjs`). Each does its work side by side on one machine.

## 22 December 2026: fewer machines, not faster ones

Julian: "optimize the github setup for all 3 repos, cut timing to merge". Pull requests here waited a median of 39 minutes
that day (up to 69), while the slowest check took 8. The rest was the queue: GitHub gives the account **20 machines at once
for all three repositories together**, and one pull request asked for 26 to 31 of them (about 100 machine-minutes). So the
way to merge faster is to ask for fewer machines.

- **Only the checks a change can affect.** The `changes` job runs `.github/scripts/affected.mjs` on the changed files. For the
  browser checks it follows the imports of the page each check opens (`importGraph.mjs`), so an Orders page change skips Studio,
  the starters and the storefront checks. On 77 recent merges the typical pull request goes from 30 machines to 8 and from
  100 machine-minutes to 18.
  - Everything runs when `.github/` changes, when the list of files can't be read, and after a merge to main.
  - Packages, Vite settings and `public/` run every browser check. A folder nobody listed runs the shop's tests.
  - **The list proves itself:** each browser check ends with `listCovers()` (`apps/shop/scripts/ciCoverage.mjs`), which fails if
    its pages loaded a source file the list misses.
- **Checks run side by side on one machine.** Studio runs four checks at once (`STUDIO_WORKERS`) on 2 machines, not 4;
  accessibility four themes at once (`A11Y_WORKERS`) on 1, not 3; template buttons, admin phone pages and the page budget too.
  A Studio check that fails beside others is tried once more alone, so a busy machine never fails a pull request but a real
  fault still does.
- **Windows after the merge.** The same unit tests ran twice, on Linux and on Windows. One failed pull request in 140 failed on
  Windows alone, so Windows now runs on every merge to main, and on a pull request only when packages, settings or scripts change.
- **One run at a time on main.** Ten merges in a row ask for two or three runs instead of ten.
- **One check to wait for: `ready to merge`.** It passes when every other check passed or was skipped. A new job goes in its
  `needs` list (`ci-affected.test.js` fails otherwise).
- **Notes files join by themselves.** `.gitattributes` marks `docs/decisions.md` and the agent notes `merge=union`: `git merge
  origin/main` keeps both sides' lines. GitHub's own page doesn't read this, so if it shows a conflict there, merge main into the
  branch and push.

Adding a check: add it to `CHECKS` in `affected.mjs`, give its job `needs: changes` and the matching `if:`, and run its pages
side by side before asking for another machine.

## 1 December 2026

Julian: "GitHub takes too long to merge, help improve and make it faster". Before this change a pull request waited
11 to 15 minutes for its checks (median ~12). Where the time went, from the job timings of the last 30 runs:

| What | Before | Fix |
| --- | --- | --- |
| `shop-speed` (speed budget, then every starter page by page) | 10 to 14 min, the slowest job of every run | Both scripts open three pages at once (`SPEED_WORKERS`, `STARTER_WORKERS`, default 3; `--update` stays one at a time) |
| `shop-studio (1)` | 8.5 to 9.5 min while shards 2 and 3 took 5 | The "every part's buttons" checks (4½ and 3 minutes as one check each) are split by row into 3 and 2 checks, and Studio runs on 4 machines (`STUDIO_SHARD=k/4`) |
| `starter-screens` (every screen of the fully checked starters, added the same day) | ~9 min for Larder alone (local) | Its kinds of shop and both widths walk at once: 532s → 179s locally |
| `shop-accessibility (1)` | 5 to 6 min (shards 2, 3: 3) | `test:template-buttons` moved to `shop-admin-phone` |
| `windows (shop)` | 5 to 7 min | The shop's tests split in two (`vitest run --shard=k/2`) |
| Waiting for a machine | 1 to 4 min per job when two PRs ran together: 22 jobs per run against GitHub's 20 machines at once, plus a full run for every merge to main | See below |

Fewer machines asked for:

- **A newer push cancels the older run** of the same pull request (`concurrency` in `ci.yml`). A push to main is never
  cancelled.
- (Replaced on 22 December by `affected.mjs`.) **The `changes` job** (first in `ci.yml`) reads what the pull request changed. The stockroom checks (`stockroom`,
  `stockroom-phone`, `stockroom-rules`, `windows (stockroom)`) are skipped when every changed file is in `apps/shop/`
  (except `src/shared/` and `src/app/admin/bookkeepingCsv*`, which the stockroom's tests import), `control-room/`,
  `release-check/`, `docs/` or a `*.md` file outside `apps/stockroom/`. `waitlist-rules` runs only when `waitlist/` or
  `.github/` changes. Anything else, a push to main or a failed diff runs everything. About 85% of recent PRs touch
  only the shop side. When a stockroom test starts reading another file outside `apps/stockroom/`, add that path to
  the `stockroom=true` line.
- **A push to main runs only the quick checks** (`workflow-security`, `test`, `shop`, `stockroom`, `windows`, the rules
  jobs). The browser checks already ran on the pull request, against its merge with main; a clash between two PRs merged
  close together shows up on the next PR's run.
- A skipped check counts as passed, for GitHub's required checks (`test`, `shop`, `shop-rules`, `stockroom`) and for
  merging our own PRs.

What stays the same: every check still runs on every PR it can affect, nothing was deleted, and each script still checks
the same pages, themes, starters and buttons.
