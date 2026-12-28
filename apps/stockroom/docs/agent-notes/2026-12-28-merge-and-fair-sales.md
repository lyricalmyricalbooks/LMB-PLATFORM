# What a store owes after a merge, and helpers' sales

- `amountOwed` is never picked from one device. `mergeStoresOwed` (`src/lib/merge-state.js`) works it out from the merged
  consignment ledger plus both devices' other changes, so the same invoice paid on two devices comes off once. A save that
  changes the ledger also reads the stores, and the other way round (`partsToCompare`). The shop admin's `planSave.ts` calls
  the same function.
- A fair helper's sale is claimed only when all its books are loaded. Its rows have the fixed id `fair-<sale>-<book>`, so a
  claimed sale missing from the books after ten minutes can be added again from any device and merges to one row. Claims by
  older versions (no `fixed-row-ids` mark) are left alone.
- Consignment isn't a channel in the order forms. A store's sale goes under the store; an old order that has it keeps it.
