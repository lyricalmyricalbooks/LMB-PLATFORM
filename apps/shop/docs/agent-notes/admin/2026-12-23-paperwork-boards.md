# Record a sale, Backups, Quotes, Repeating and Shares on the board kit (23 December 2026)

Second part of the restyle (first: `2026-12-23-everyday-boards.md`).

- **Record a sale**: `quickPicks` offers the six products sold most recently (voided sales left out). `useSaleForm.pickBook`
  moves the price with the product unless the owner typed their own; before, it kept the previous product's price.
  `SummaryRail` takes a `picture`.
- **Backups**: `backupMarks` draws one mark per backup that should be there: 14 days, or 5 weeks in the shared system, where a
  shop's own copy is weekly (days would look like missed nights). A day with no copy is pale, never "failed".
- **Repeating**: `monthsAhead` sums the next six months in the currency most schedules use; other currencies are left out of the bars.
- **Shares and royalties**: "Everyone is paid" shows only when nobody owes either way.
- `admin-fixture.html?busy=1` now has quotes, repeating invoices and makers with a share.
