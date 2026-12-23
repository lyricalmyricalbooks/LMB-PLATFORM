# Sales spreadsheet on the board (23 December 2026)

- `stockroom/SheetsPage.tsx` opens with a mint tile (when it was last sent, products / sales / costs) and the copy switch
  beside it, then the newest six lines of the Sales tab (`latestSales` in `sheets.ts`, the same lines the send makes).
- On a phone that table keeps the name and the total; date, place and quantity go under the name (`.rp-sheet-when`).
- `CustomersPage.tsx` ("Buyers in person") is no longer opened by any menu or link: `#stockroom/customers` goes to Customers.
- `riso/board.css`: on a phone every tile is full width, also on a board of two (the "second tile spans two" rule used to win
  and made the first tile 12px narrower).
