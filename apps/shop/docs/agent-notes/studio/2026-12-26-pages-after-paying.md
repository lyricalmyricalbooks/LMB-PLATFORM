# Every page after paying, in the designer

- `/checkout?success=true&order_id=sample&state=…` shows the sample order as `paid` (no `state`), `processing`, `later`, `checking`, `slow`, `unsure` or `again` (`previewSampleCart.ts` › `AFTER_PAYING_STATES`). `previewLanding` sends Checkout's own reducer the events a real landing would, so the page is never drawn a second way. It is read only for the sample order inside a preview.
- `previewPaths.ts`: `showsAfterPaying` says a word, setting or part is on these pages; `afterPayingAs` says which one, or nothing when it is on all of them (the page shown then stays). A new word on the page needs a line in both.
- `StudioCheckoutSide.tsx` is the picker. Stepping into a word's box, opening it from Find or changing it turns the page. Turning between these pages happens in place (`popstate`), only Before/After paying loads the shop again.
- The sample order has an email, and for a shipped product a street and a method, so those words can be seen. It names no town.
- Checks: `afterPaying.test.ts`, and "every page after paying" in `scripts/studio-e2e.mjs`.
