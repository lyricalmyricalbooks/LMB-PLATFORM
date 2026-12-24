# Labels and charts, third polish pass (23 December 2026)

- **Labels are body type.** Small headings, table heads and kickers use `600 12.5px var(--rp-font-body)`, sentence case. The typewriter face is only for ids, codes and the path line above a page title. Don't bring back small spaced capitals.
- **A tile about money shows its own numbers.** `riso/monthBars.ts` gives six months of bars (empty until two months hold something); `RankBars` for "which event / stockist / kind of customer". The `coins` drawing is only for a tile with nothing to chart yet.
- **Charts grow in once** (`riso/board.css`, end of file) and only when the visitor hasn't asked for less motion. Their figures are in the page's words, never only on hover.
- Analytics › Traffic: `Traffic` in `analytics/AnalyticsPage.tsx`. Empty tables are left out; "Connect Google" is one tile.
- Emails: each alert row takes an `icon` and a `tone` (`alertRows.tsx`).
- Shipping › Profiles: products show as photos, the first 23, then "Show all". General has no remove button, since a product can't leave it except by joining another profile.
- Receipts: a missing receipt is a grey dashed slip; orange is only on its tag.

## Home for a services shop

The next seven days are bars inside the Today's appointments card (now the week ahead tile, `HomeTiles.tsx`, `servicesDay().bars`), so they fill the
room a long To do list leaves on a quiet day. They replaced the "Next 7 days" tile; never show the same count in both. Short
words over a bar sit in its middle, also on the first one.
