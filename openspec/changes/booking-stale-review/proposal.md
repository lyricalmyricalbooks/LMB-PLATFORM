# Phase 35 • Refresh outdated booking reviews

Compare the reviewed start, end and status with the record read at request time before a move or cancellation. On conflict, reload the visit and ask for review in the shopper’s language. Preserve cancellation retries and compatibility with clients that omit the review object. This check does not lock the visit during external operations.

Run functions/bookings, bookTimeRules, bookTimePreview, settingsMap and frenchCopy tests. Preview two tabs, move in one and attempt cancellation in the other. Deploy booking functions before Shop. Restore Shop first for rollback. No schema changes.
