# Phases 35–37 • Retail returns and exchanges

## Staff workflow

1. Review the precise instructions or refusal before publishing them. Dismissing a request checks its current state in the return transaction.
2. Record the parcel, then inspect each physical line. Fill untouched rows, undo the fill, or filter to outstanding work. Enter zero for absent items. Mixed resellable quantities cannot exceed receipts.
3. Review totals and per-line quantities before locking inspection. A duplicate, inconsistent or missing physical line prevents resolution.
4. Compare the amount charged, prior refunds and remaining balance in the payment currency. Adjust partial amounts or restore the suggestion. Confirm manual repayment separately.
5. Review equal-price replacements and available inventory across all selected rows. Excluded units are called out. Exchanges finish the return without moving money.

## Customer workflow

Tracking and account history distinguish exchanges from refunds. The tracking response exposes only replacement names, line indexes and quantities. Historical timeline labels avoid promising a future refund. Text is editable in Studio.

## Compatibility and safeguards

The optional returnRevision is a comparison of the displayed order and inspection, never an authorization credential. The server keeps its existing authentication, stock, pricing and refund rules. Updated clients send the comparison with decisions, inspection, exchanges and return refunds. The transaction compares the current order and private record before the write or provider claim. Older clients omit this protection until refreshed. Ordinary refunds outside the return workflow are unchanged.

## Acceptance and rollout

- Run the Shop return, exchange, partial refund, order access, handler, request, Studio, localization and shared contract tests. Run Shop type checking and lint.
- In a test shop, verify narrow and wide layouts in English and French. Try a mixed parcel, an order with a digital line, a previous partial refund, a manual payment and a failed inventory lookup. Use test data only.
- In two staff sessions change an inspection or balance after opening review. Confirm the stale session reloads before another attempt. Verify exchange tracking excludes private data.
- Deploy Shop functions before the admin and storefront bundle. Check permission errors, conflict rates, duplicate provider calls and inventory changes. No record rewrite is needed.
- Roll back the Shop bundle first. Keep the compatible functions until older open tabs have refreshed. Reconcile in-flight provider operations before rolling back functions. A code rollback does not undo processed payments or stock changes.

## Order list

The expandable returns queue prioritizes actionable requests by oldest stage update. Search loaded orders, filter by stage and open the matching order on phone or desktop. Test with ReturnsQueue, OrdersDesk, shipStation and sells.
