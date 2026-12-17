# Phase 35 — Waitlist concurrency
Consume the exact waitlist row with the booking, including when staff override conflicts. Release day holds and remove the row together. Refuse stale client timestamps and recheck live public offers inside the booking transaction.

Exercise stale screens, held and unheld rows, competing removal and public claims. Deploy Shop functions before admin. Roll back admin first. No data migration.
