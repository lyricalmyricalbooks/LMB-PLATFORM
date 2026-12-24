# Answering a customer's bank from the order

- Page: `src/app/admin/dispute/` (`BankCard` on the order, `disputeView.ts` for the words, `proofFile.ts` shrinks photos to JPEG because banks refuse WebP). Server: `functions/disputes.js`, action `answerDispute` (admin only).
- Stripe takes **one answer**. `send` refuses a second one; both send and giving up ask first. Giving up can't be undone and marks the order refunded without touching stock.
- The proof comes from the order itself. The first draft of the words uses only the ticked proof and stops changing once the owner types.
- `asking` is a bank's question: no money has moved, no fee, and the way out is an ordinary refund. `elsewhere` (card-company compliance cases) is answered on the provider's own page.
- The fee shows only for currencies we know (`feeMinor`; null hides the line).
- While the bank holds the money the order shows what was bought instead of the packing steps, except a parcel on its way, which keeps them: marking it delivered is proof.
- Fixture: `/admin-fixture.html?page=orders&busy=1&bank=arrived` (also `asking`, `bare`, `sent`, `late`, `elsewhere`, `down`), then Dana's order.
