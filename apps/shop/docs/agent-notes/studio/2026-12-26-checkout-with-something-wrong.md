# Checkout with something wrong, in the designer

- `/checkout?state=…` in a preview shows checkout with `empty` (empty bag), `missing` (boxes left empty) or any message by its word key, such as `coCardPaymentError` (`previewCheckoutTrouble.ts`). It is worked out as the page is drawn, from the shop's own words, so typing shows at once. Checkout reads it only behind `inEditorPreview()`; nothing is asked or charged.
- `troubleOf(key)` says which page a word or part is on. A new checkout message goes in `SAID` (said as it is), `REASONS` (said inside "We couldn't complete checkout") or `CODE` (under the discount box), whichever `Checkout.tsx` does with it.
- A plainly declined card shows the bank's own sentence from Stripe in the same box; `coCardPaymentError` is what the shop can write, for every other failed payment.
- The editor's `trouble` sits beside `after`; `turnCheckout(key)` turns to either. `StudioCheckoutSide.tsx` is the picker, and lists a message opened from its words under its own name.
- The sample line is never repriced: "We updated your bag" used to show in the designer for it.
- Checks: `previewCheckoutTrouble.test.ts`, and "checkout with something wrong" in `scripts/studio-e2e.mjs`.

Find: three or more typed words that begin a setting's own name now put that setting first ("Discount code box at checkout" used to open the bag's).
