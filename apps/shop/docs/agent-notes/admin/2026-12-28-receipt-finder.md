# Receipt finder

Tax & Bookkeeping › Expenses and receipts › "Find receipts in my email", where the control room switched `receiptfinder` on.
It takes the place of the "Receipts by email" window; with it off, that window works as before. Why it works by
forwarding: `docs/decisions/2026-12-28-receipt-finder.md` (platform repo root).

- **Files** (`src/app/admin/stockroom/`): `ReceiptFinder.tsx` the page, `ReceiptStart.tsx` its first steps, `ReceiptLook.tsx`
  one receipt beside its form, `ReceiptAuto.tsx` the Gmail rule, `receiptSort.ts` the sorting (pure), `receiptSave.ts` saving.
- **Server:** one forwarded email can carry a year of receipts as attached emails. `services/receipts/mime.js` splits it,
  `signals.js` leaves out notices before any reading (no AI cost), and each inner email keeps an id of its own (`<mail>_<n>`).
  At most 150 emails a day per shop; the rest are read the next day. Raising that needs Julian's yes.
- **Sorting is worked out on the page every time**, never stored, so a cost logged by hand a minute ago already counts.
  Order: left out, twice, already in the costs, fits a cost without a receipt, to check, new.
- **Nothing is added by itself.** Files are kept first, then one save, then the emails are cleared. A receipt always makes the
  same cost number (`costIdOf`), so a save that ran twice, or an email that couldn't be cleared, never adds a second cost.
- **Receipts dated in a closed month go to "To check"**: one of them would make the whole save be refused.
- **Try it on made-up receipts:** `admin-fixture.html?page=stockroom/expenses&busy=1&tax=ca&on=receiptfinder&receipts=batch`
  (`reading`, `none`, `code`, `off`, `soon` too; `adminFixture/receiptBatch.ts`).
- `TaxCenterPage` marks its wrapper `data-one-job` while a page of its own is open. A leftover rule in `money.css` hid that
  page's content, so "Add a bill" was blank; the rule is gone. jsdom can't see that: open such pages in a real browser.
