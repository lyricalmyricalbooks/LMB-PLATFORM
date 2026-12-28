# Receipts and costs: what must stay true (28 December 2026)

- **What counts as the same receipt** (`_isAnotherReceipt`, `src/features/receipts.js`): same day and price is not enough.
  Two different shops, or two rows of one email, are two costs. The same shop in two emails, or a cost typed by hand, is one.
- **One email can hold several receipts.** Filing one never hides its siblings.
- **A receipt whose total can't be read stays on the list** (`amountUnknown`, unticked) until the owner types it. It is never binned.
- **A save that fails is undone in memory too** and the screen says so; nothing says "filed" or "logged" before the save.
  This only works when `saveTaxCenter` reports the failure: `_fbSaveSettings` answers `false`, it does not throw.
- **After any wait** (upload, rate, AI answer) use the book id taken at the press and read `states[id]` again: another
  device's copy may have replaced the object, and the owner may have opened another book.
- **Money:** read amounts with `parseScannedAmount` (minus signs, brackets, "12,50"); the rate is the receipt's day's rate
  (`resolveExpenseRate`), then rounded with `roundCents`. No currency on the receipt means the shop's own, never CAD.
- **Days** come from `localDay`, never `toISOString().slice(0, 10)`.
- **Receipts by email** (`services/receipts`): a PDF sent as a plain download is recognised by its file ending, and the
  address is read again before the day's count is saved, so a "stop" pressed meanwhile stands.
- **Costs waiting for a rate** (`src/lib/expense-rates.js`, used by `healExpenseRates`): refunds, ordinary book costs and
  postage are filled in at their own day's rate once online. On a book's cost, `fxRate` is the rate to the book's own
  currency, so the filler leaves it alone. A label in another currency is saved `baseAmount: null, fxMissing: true`.
  Canada Post and Chit Chats always charge Canadian dollars, in every shop.
