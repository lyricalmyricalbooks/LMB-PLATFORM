# Orders to suppliers (Inventory > Reorder > Order more)

- Rules are in `stockroom/supplierOrders.ts` (pure, tested); screens in `stockroom/SupplierOrders.tsx`; the print page in
  `supplierOrderPaper.ts`; the email in `functions/supplierOrder.js` (action `supplierOrder` of `sendTestEmail`).
- Everything is saved in one stockroom setting, `supplierOrders` = `{ suppliers, orders, usual }`. The stockroom copy merges that
  key (`MERGED_SETTING_KEYS` in `apps/stockroom/src/lib/merge-state.js`), and backups carry it.
- **A delivery is counted once.** `stockDelivery` raises the catalogue's print run (on hand = print run minus sales, there is no
  "restock" row) and remembers the delivery's id on the item, so a retry after a lost connection adds nothing.
- A short delivery stays on the order ("Some arrived"). The bill is only for what came, and is a normal one in Bills to pay.
- Fixture: `/admin-fixture.html?page=reorder&orders=1` starts with an order on its way; `&stocksave=offline` makes saving fail.
