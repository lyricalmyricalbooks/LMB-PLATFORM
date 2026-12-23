# Admin speed with years of records (23 December 2026)

Measured with `admin-fixture.html?busy=years` (`src/adminFixture/bigShop.ts`: 300 products, 3,000 orders, 1,500 expenses,
250 bank lines) by `pnpm run test:admin-speed` (`ADMIN_PAGES=orders,catalog` for a few pages, `SPEED_WIDTH=390` for a phone).

| Page | Ready before | After | Longest freeze before | After |
|---|---|---|---|---|
| Tax centre | 19 s | 1.0 s | 8.7 s | 0.2 s |
| Reports | 90 s | 2.2 s | 47 s | 0.5 s |

- **A new date format per order.** `new Intl.DateTimeFormat` (and `toLocaleDateString(locale, options)`) costs about 50 times
  more than using one. The money pages made one per order, per tax period, per month. Use `dateFormat()`; `dayOf` and
  `shopDayKey` also remember their answers. `bookkeepingLinesBetween` reads any run of days in one pass.
- **What's new in the first download.** Over 1,000 notes were in the Dashboard's code (789 KB, now 195 KB) and all were drawn
  behind the closed window on every page. They load by themselves after the page, and are drawn only when open.
- **`tr:last-child td`.** Adding anything after a table (a pop-up, a toast) made the browser recheck every cell: about 5,000
  on Products. The row now sets `--rp-row-line: 0` and its cells read it.
- **Orders in small trips.** `getAllOrders` reads 1,000 at a time (each trip waits for the last), and the private order records
  come alongside. The number of reads, so the cost, is the same.

The control room and Studio were measured the same way and needed nothing: under 0.2 s per page, about 1 s to open Studio,
no wide rechecks.
