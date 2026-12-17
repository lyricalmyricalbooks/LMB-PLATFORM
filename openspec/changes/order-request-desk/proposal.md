# Phase 35 — Customer cancellation holds

Owners can search open and handled cancellations alongside returns in Orders. Show urgent holds first and retain the original message and handling time. Resolving a request requires the same open cancellation timestamp in a transaction. It never sends mail or moves money.

Verify that a paid order with an open cancellation cannot be packed, dispatched, printed in bulk, handed over locally or given a new shipping label. Resolve the request and confirm existing payment and fulfilment restrictions still apply. Repeat with French admin and test orders hidden.

Deploy Shop functions before the admin bundle. No migration required. Roll back the admin bundle first, retaining the server label guard until staff can manually review outstanding holds.
