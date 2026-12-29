# Receipt files that can't be kept (29 December 2026)

- The platform names what it had to leave behind: `missed: [{ name, why: "big" | "type" }]` (`missedFiles` in `services/receipts/index.js`).
  Big is over 5 MB. Type is HEIC, TIFF or Word; a calendar invite or a signature is never mentioned, nor one of these beside a kept PDF.
- `receiptSort.ts` puts it under To check with the reason, and it doesn't clear itself after 30 days (`leftOut` in `functions/receiptInbox.js`
  must agree). A sender the owner leaves out stays left out. With no amount in its words it is still never sent to the AI.
- Extra files that could have been kept (a second PDF) are still not mentioned.
