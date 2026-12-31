# Offline settings, look-alike sales and refunds (Dec 31, 2026)

- **A merged setting is saved from the device's own copy** (`src/lib/settings-outbox.js`, `writeWaitingSetting` in `src/firebase.js`).
  Every change is held first (memory and IndexedDB), then sent by a transaction that merges it with the cloud's copy; it leaves the
  device only once that worked. Never hand one of these documents to a plain `setDoc`: offline, Firestore sends it whole later, over
  other devices. Saves of one setting take turns, and each sends the newest change.
  Every read takes the waiting change up again (`takeUp`), also when Firestore has no such document yet: it may be the only copy.
- **Named groups in a shared setting merge answer by answer** (`mergeSettingDoc`); a catalog item (it has a `title`) stays whole. A
  till-only item's totals can still miss a sale when two tills sell the same one offline: totals can't be told apart, it needs a row.
- **`deduplicateDirectConsignmentSales` drops only rows with no identity.** A row with its own `sheetsId` or `recordedAt` is a sale.
- **A repeating cost's line has a fixed id** (`recurringLineId`), so two devices posting January's rent make one line.
- **A part refund** takes the goods' share only, after the tax added on top of them (`websiteBookMoney`).
