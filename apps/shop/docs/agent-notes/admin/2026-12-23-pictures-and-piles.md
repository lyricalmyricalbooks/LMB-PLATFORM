# Pictures in the money pages, piles and calmer lists (23 December 2026)

Fourth polish pass of the admin (Julian: "make designs look even better").

- **`PicName`** (`riso/board.tsx`) puts a picture before a name in a table's first column: a product `Photo`, a person's or
  supplier's `Initials`, or a `RowPic`. Used by the ledger, bills and the spreadsheet's latest sales.
- **Costs have an icon by category** (`stockroom/costIcon.ts`). Decoration only: the category is always written too.
- **Ledger**: a sale's product is `sourceId`, not `itemId` (that is the sale's own id). The foreign amount sits under the
  amount only when its currency differs.
- **Repeated receipts are one pile** (`pileUp` in `ReceiptsGrid.tsx`): three or more with the same words, product and state.
- **Tax rates by place** (`TaxesSettings.tsx` `ratePlaces`): five places or more fold into a line each; a place with an
  unsaved change stays open. A handful of rates is still a plain table.
- **Colour is for what needs the owner.** A state that needs nothing ("Plenty", "Paid out", "Matched") is `.rp-allgood`
  words, not a badge. A sale's place is a small colour block and plain words.
- **Google's services are lines in one card**, not cards in threes: cards left holes and wrapped long names.
- **Tabs under Expenses and receipts** (`.rp-bk-tabcard` in `money.css`): each part has its words left and its buttons right,
  and its rows run edge to edge with the tab. The bills list needs `minmax(0, 1fr)`, or its filters push it off a phone.
