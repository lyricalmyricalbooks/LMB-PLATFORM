# Receipt files that can't be kept (29 December 2026)

- The platform names what it had to leave behind: `missed: [{ name, why: "big" | "type" }]` (`missedFiles` in `services/receipts/index.js`).
  Big is over 5 MB. Type is HEIC, TIFF or Word; a calendar invite or a signature is never mentioned, nor one of these beside a kept PDF.
- `receiptSort.ts` puts it under To check with the reason, and it doesn't clear itself after 30 days (`leftOut` in `functions/receiptInbox.js`
  must agree). A sender the owner leaves out stays left out. With no amount in its words it is still never sent to the AI.
- `more` is a second PDF that may be another cost (`extraReceipts`). Never one: terms, packing slips, manuals and the like by name, or
  an invoice beside its receipt, which card companies send for one payment. Those side papers are also passed over when picking the file
  to keep. It never turns something that isn't a receipt into one, and the second PDF itself isn't kept or read.
