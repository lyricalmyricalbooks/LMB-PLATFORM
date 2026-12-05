# Tax centre and Bookkeeping redesign (5 December 2026)

Julian's mockups ("Tax Centre and Bookkeeping UI", project files) rebuilt in the stockroom pages. Every old feature kept.

- **Tax centre** (`stockroom/TaxTop.tsx`): three tiles (tax to remit with the due date, sales, fees), Before you file,
  tax by rate, Past filings (mint Filed tag + ⋯ Mark as not filed, apricot Mark as filed) with `TaxSeasonCard` beside it
  (`seasonCard` prop). The old Next filing tile was dropped: the due date sits in the first tile. The in-person tax form
  now opens in a dialog from "Change".
- **Bookkeeping** (`stockroom/TaxCenterPage.tsx`, BOOK_PARTS): one More menu (export, Log several at once, Note a cost to
  come). Overview: four tiles, P&L, top 7 categories, Cash flow, reports as rows. Transactions: `.rp-bk-pair` of
  `BankFeed variant="review"` and `ReconcileView variant="list"`, then the ledger (search + Everything/Money in/Money out).
  Expenses: `GapsCard tone="apricot"` beside "Waiting for you" (`PendingExpensesCard`/`EmailReceipts variant="waiting"`),
  then `ExpenseTabs` (Recurring / Sorting rules / Trips and mileage). Receipts: `ReceiptsGrid` filters All/Missing/Kept/
  Not needed (Over $50 dropped). Artist payouts: Owed now, Paid in year (from settlements), Net after payouts.
- **Tab counts** (`admin/pageCounts.ts`): a page part calls `setPageCount(page, part, n)`; Dashboard adds the sum to the
  page's tab, never on the open tab (its tiles show it).
- Bills to pay and Reports tabs stay after the mockup's five; tab and More styles stay app-wide (pills, "More").
- Styles: end of `stockroom/money.css` and `taxTop.css`. Hooks in BOOK_PARTS sit before the early return for adding.
- Not done yet: the Accountant desk (`BookkeeperDesk.tsx`) mockup, next change.

## Tax & Bookkeeping, one page (5 December 2026, plan https://claude.ai/artifact/SqzUAhBikAfSx8jfsgeLJi, PRs #1223, #1225)

- One menu item, Tax & Bookkeeping (`riso/nav.ts` `TAX_AND_BOOKS`), six tabs: Overview (`books`), Money in and out
  (`reconcile`), Expenses and receipts (`expenses`), Tax centre (`taxcenter`), Shares and royalties (`artists`, bookshops
  only) and Reports (`bkreports`). Old `bills` and `receipts` addresses open Expenses and receipts (`MOVED`).
- Overview opens with Needs you (`NeedsYou.tsx`, rows from pure `needsYouList.ts`): bills, bank lines, missing receipts,
  noted and possibly missing costs, category checks; one button per row, the rest in ⋯ (set aside, remind me, Ask my
  bookkeeper, Always file like this = a sorting rule from `taxRules.ts`). Tags filter, See all opens a Drawer with tick
  boxes (ask the bookkeeper or set aside several at once). Emailed receipts are rows too (Log cost opens Log expense filled in), and
  the Revenue, Expenses and Paid to artists tiles open their lists. The tabs carry no counts any more (never show a number twice).
- Every download lives in Reports (tax pack first, then Your records, stock value, card fees). The Tax centre's own
  Download summary is gone on this page; its figures are in the tax pack.
- One picker on every tab: `2026 · Whole year`, narrowed to Q1-Q4 (`MoneyPeriodMenu`, `useMoneyQuarter` in
  `YearSwitch.tsx`; pure `moneyPeriod.ts`). A period is `2026` or `2026-Q2`; `yearFigures`, `serviceLedgerRows`,
  `artistEarningsInYear` and `receiptsModel` take either. Picking another year opens it whole.
- Accountant desk = the same tabs read only. Overview shows "Questions for you" (the owner's Ask my bookkeeper rows),
  carried in the key-free copy as `questions` (`bookkeeper-copy.js`) and read back as `bookkeeperQuestions`.
