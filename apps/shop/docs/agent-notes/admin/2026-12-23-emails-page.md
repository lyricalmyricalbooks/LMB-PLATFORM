# Settings › Emails, redesigned (23 December 2026)

Four tabs: To customers, To you (`email-alerts`), Deliveries, Sender and look. `NotificationEditor.tsx` holds them all.

- **The list** comes from `emailMoments.ts`: five moments, each email with a name and a "when" line. A new customer email
  goes in one of them (`emailMoments.test.ts` fails otherwise) and every detail it uses needs a plain name in `TOKEN_LABELS`.
- **A list switch saves by itself** (`saveSwitch`, one at a time, put back if the save fails). It saves only that switch,
  never half-written words. The words save with the Save button on the email's own page.
- **An email opens on its own page**: the settings side menu is hidden while `writing` is true.
- **`EmailWords.tsx`** is the box for subject, message and sign-off. The browser owns the typing; React redraws only when the
  words change from outside. Details show as chips, saved as `{{code}}` (`readWords`). An invisible zero-width space follows
  each chip so the caret has somewhere to stand; it is never saved. jsdom can't prove typing here: try it in a browser.
- **The preview** is a sandboxed frame with the real email, grown to its full height.
