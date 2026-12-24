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

Anything new that changes the profit must also go in the accountant's copy (`apps/stockroom/src/lib/bookkeeper-copy.js`),
or their desk shows another figure.

## Step 2: close each month

- `closedMonths.ts` (pure): `taxCenter.closedMonths` and `taxCenter.monthLog` (who closed or opened it, when).
- The lock is in the write layer, not the buttons: `stockroomWrite.ts` compares the money lines before and after a save
  (`changedMonths`) and answers `month-closed` when a closed month would change. A new screen is covered by itself.
- Three writers pass `evenClosed: true`: paid website orders, filling in exchange rates, and putting a backup back.
  Anything else that does so needs the same kind of reason. The month then says "Changed since you closed it".
- Fixture: `&closed=1` closes every month before last.

## Step 3: Money in and out

- `MoneyInOut.tsx` replaced the bank feed card, the ledger card and `ReconcilePage`. Top: `BankHero.tsx` (what the accounts
  hold) and `WhatIsThis.tsx` (one bank line at a time). Below: one list, days grouped by month, In and Out columns (`moneyList.ts`).
  Julian rejected a first design with unlike coloured tiles, rows that each had a black button, and pills everywhere.
- Bank files: `bankFile.ts` reads the file in the browser; `BankFileDialog.tsx` shows the lines before anything is kept;
  `functions/bankFiles.js` stores them (`docs/decisions/2026-12-24-bank-files.md`).
- `bankAccounts.ts` (pure): a balance is worked out from the bank's own figure and the lines around it. `cluesFor` lists what
  could explain a difference. `bankMonth` lays a difference at one month only, never at the whole year.
- `useBank.ts` holds the one read of the bank's side. The Overview shares it (`bankOnce` in `TaxCenterPage.tsx`).
- Fixture: `&bank=soon|off|connect|signin|empty|files`; without it, a live bank with a card that is CA$48 off.

## Step 4: Expenses and receipts

- `ExpensesView.tsx` is the whole page: the board (`ExpensesTop.tsx`), then one card with five tabs. Costs is `CostsList.tsx`;
  the others are `BillsBoard embedded`, `RecurringSubscriptionsCard look="row"`, `MileageCard look="row"` + `HomeCard`, and
  `BigPurchasesTab`. Every tab uses the same `rp-ex-row`. Rarer things (costs that may be missing, costs to come, trips,
  sorting rules, receipts by email) open from More in a side panel.
- Pure and tested in `costsRules.test.ts`: `costLines.ts` (one shape for every cost, limits, bars), `loggedTwice.ts`,
  `bigPurchases.ts`, `homeShare.ts`. Saved in the Tax centre as `costLimits[year]`, `bothRight`, `homeYears[year]`, and on a cost
  as `capital: true` + `big`. The accountant's copy carries them all.
- `loggedTwice` never offers to take out a cost the shop makes by itself, and moves the receipt to the one that stays.
- A bill opens as its own page (`BillPage`), drawn by the page around the board, so the list can go away without losing it.
- Why big purchases and the home don't move the profit: `docs/decisions/2026-12-24-expenses-and-income-tax.md`.
- The tax rules in `usualWay` and `homeShare.ts` carry the day they were checked. Check them again each autumn.


## Step 5: the Tax centre

- `TaxCentreView.tsx` puts it together and saves: `TaxDatesCard` (one line of dates), then `SalesTaxView` or `IncomeTaxView`.
  A sales date opens its return (`ReturnDialog` in `TaxReturnsCard.tsx`, unchanged), an income date a window to tick it.
- Pure and tested: `src/shared/taxDates.ts` (every date, moved off weekends and holidays; the reminder emails read it too),
  `salesTaxFigures.ts` (which return leads, its boxes), `incomeTax.ts` (form lines), `stockCount.ts`.
- Saved in the Tax centre as `incomeTax` (`runs`, `yearEnd`, `ahead`, `lines`, `done`) and `stockCounts[year]`.
- Reminders: `functions/taxDateAlert.js`, inside `dailyOrderDigest`; marks in `systemStatus/taxDates`; switch `shopAlerts.taxDates`.
- `TaxTop.tsx` no longer draws the Tax centre, only the single pieces the older parts and tests use.
- A window (`Dialog`) inside a `.rp-board` is hidden on phones: put it after the board.
- Fixture: `&tax=ca|quick|us|none|notyet`; `&filed=1` (with `tax=ca`) has three sent returns, one unpaid, and "Just me" picked.

## Step 6: Shares, and Reports

- `MakersView.tsx` is the whole Shares tab: the board, the list, `MakerDrawer.tsx` (one person) and `MakerWindows.tsx` (pay,
  statements, slips, add). It took over from `ArtistPayouts` and `MakerPagesCard`. Pure and tested: `makers.ts` (who, earned, paid,
  owed; the same person is matched by `makerKey`), `yearSlips.ts` (form and box). Kept as `taxCenter.makers[key]`.
- The tab shows for book tools, or once `sellsMakers` is on (`WhatYouSellCard.tsx`); the accountant's desk shows it when any share exists.
- `ReportsView.tsx` picks the report; `ReportPaper.tsx` draws the list and the paper for the owner and the accountant alike.
  `reportSheets.ts` (pure, tested) turns figures into a `Sheet`: columns, rows, notes, the spreadsheet. A new report is one more
  function there and one line in `REPORTS`. Columns: `wide` is left out on a phone, `under` is said below the words there instead,
  `slim` shows only there, `short` never wraps.
- `salesTaxOwed.ts` is the one answer to "what sales tax is owed on this day"; use it, not `unfiledSalesTax`, for a registered shop.
- The accountant's copy of the reports is saved about a second after the owner opens Reports (`saveBookkeeperReports`).
- Fixture: `&accountant=1` for the accountant's desk, reports included. The preview server keeps an old copy of files in
  `apps/stockroom`: restart it after changing one.
