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
