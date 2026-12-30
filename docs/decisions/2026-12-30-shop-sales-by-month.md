# What every shop sells, month by month

30 December 2026.

The control room could say what Colophon earns, never what its shops sell. The nightly count keeps 84 days, so a year could
not be looked back on.

**Decided**

- **Money › Sales**: this month beside the same days of the last one, a year of bars, and each shop. A spreadsheet of every
  shop and month. Currencies are never added together.
- **Each month keeps its two totals for good** on the shop's own row (`sales.months`). The first count reads a year of orders
  once; after that a month is added up from the days already kept.
- **An order refunded the next day still counts as sold.** The daily count used to lose it when the refund came within three
  days and keep it when it came later. Now it is one rule: what shoppers paid, before any money back.
- **Refunds aren't counted yet.** The terms tell shops "each night we keep two totals for the day". A third total means a
  line in the terms, which is the owner's to change and shops' to be told of first.

Code: `control-room/salesMonths.js`, `control-room/ui/salesPage.js`, `control-room/sales.js`.
