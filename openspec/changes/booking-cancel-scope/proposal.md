# Phase 35 • Review recurring cancellations

List later confirmed dates and disclose which ones will remain booked. The server shares eligibility without payment details. For reviewed cancellations it checks each later visit’s series, management key, start and payment eligibility again inside the transaction. A changed visit stays booked. Existing clients keep their original behaviour.

Run functions/bookings, bookTimeRules, bookTimePreview, settingsMap and frenchCopy tests. Preview single and series cancellation with a paid visit and a rescheduled visit. Release booking functions before Shop. Roll back Shop first and retain the compatible function while updated clients remain active. No migration.
