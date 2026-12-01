# How the checks stay fast (1 December 2026)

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
- **The `changes` job** (first in `ci.yml`) reads what the pull request changed. The stockroom checks (`stockroom`,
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
