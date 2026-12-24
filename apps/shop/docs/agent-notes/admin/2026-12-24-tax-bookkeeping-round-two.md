# Tax & Bookkeeping, round two (24 December 2026)

Plan and designs: https://claude.ai/artifact/7vxxEUimPrYJM63d9CjRgn (approved 24 December, six steps, one pull request each).

## Step 1: right figures and the new Overview

- **One profit.** Overview, Shares and the year report all use `yearFigures(...).profit` (`yearReport.ts`). Never work out a
  second "net" on a tab.
- **Card fees are worked out, never logged.** `cardFeeRows(orders)` makes one cost line a month and currency; `withCardFees`
  lays them over a copy of the Tax centre's costs (`sourcesOf`). They are never saved. A yearly cost made by the old "Log as
  expense" button steps aside in a year these lines cover. `isAutoLine` marks them: not editable, no receipt, and left out of
  Costs that may be missing (a quiet month isn't a forgotten cost). Anything new that reads `businessExpenses` and lets the
  owner act on a line must check it.
- **Drives.** `mileage.ts` has two ways: `share` (Canada and the default: business distance ÷ whole distance × the car's real
  costs, line 9281) and `rate` (US: the per-mile rate). `taxCenter.carYears[year] = { total, unit, costs }`.
- **Overview** is `MoneyOverview.tsx` + `overviewFigures.ts` (pure, tested). Do these next is `NeedsYou.tsx` (`nextJobs`).
- **The tax pot** is `taxCenter.taxPot = { percent, aside: { [year]: amount } }`. The owner picks the share; the app never
  says which one is right and never guesses the bill.
- Look at it with `admin-fixture.html?page=stockroom/books&busy=1&tax=ca&pot=1`.
