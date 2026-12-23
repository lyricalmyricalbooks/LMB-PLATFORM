# Boards on the everyday pages (23 December 2026)

Seven more pages on the board kit (`riso/board.tsx`, see `2026-12-23-boards.md`). Page styles: `stockroom/boards.css` (`sb-*`, `iv-*`), `messages.css`, `till.css`.

- **To-do** (`TodoPage.tsx`): the wide tile is the first urgent job, with the product it is about and that job's own button. A row shows a product photo, a stack of them, or an icon for the kind of job (`JobPicture`).
- **Count** (`Inventory.tsx`): the bar in the wide tile is in percent of products, so it never repeats a filter's count. "Reason for changes" sits on the line under the list, next to the low-stock setting.
- **Till**: photos come from the stockroom's cover, then `usePhotoFinder`; with neither, the letters stay.
- **Insights** (`InsightsView`): takes records and `now`, so it can be drawn from made-up data. "Reprint" only in a bookshop, "Order" elsewhere.
- **QR codes**: real codes on the cards. Tally sheet and Hang tags are in More.
- **Payments**: `<Board stack>`. The row bar is the size of the payout, not the fee share (fees are nearly the same share every time, so those bars all looked alike).
- **Messages**: `waitingLongest` picks the wide tile, `lastSevenDays` the bars. Tick boxes show only after More > Pick several.
