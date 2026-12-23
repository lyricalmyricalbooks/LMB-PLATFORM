# "Still on your mind?" email (23 December 2026, improvement plan item 20)

One marketing email about the last product a newsletter subscriber looked at and didn't buy. Settings › Emails › Cart ›
Still thinking (`StillThinkingSettings.tsx`, `settings/notifications.still_thinking`): off by default, `delayHours` 3, 24
or 72, `everyDays` 7 or 30.

- **Who can be named.** `noteLook` believes a verified sign-in, or a signed token (`purposeToken(…, "still-thinking")`)
  that `newsletterConfirm` hands to the browser that opened its own confirmation link (`lm:reader`, `lib/stillThinking.ts`).
  A typed address alone is ignored. The page sends nothing without marketing consent, and stops for the visit on `{ on: false }`.
- **Storage.** `productLooks/{optOutId(email)}`, one product per person, server only (no rule opens it). In the privacy
  export and erase; deleted on unsubscribe; tidied after a year.
- **Sending.** `runStillThinking` inside `unpaidPaymentSweep`: checks again that they are a subscriber, didn't buy it, left no
  bag since, it can be bought and an address is saved. Claimed in a transaction, `bulk: true`, kind `still-thinking`,
  three tries. Never twice about one product; dropped when more than a week late.
- The words live in four places kept equal by tests: `STILL_THINKING_TEMPLATE`, `NotificationEditor.tsx`,
  `services/email/shopCatalog.js` and the two French lists. The preview card in `emailPreviewData.ts` equals `productCard`.
