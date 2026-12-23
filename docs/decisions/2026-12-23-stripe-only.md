# Card payments go through Stripe only (23 December 2026)

**Julian:** "let's only use stripe not square please."

**What changed.** Nobody can pick, connect or switch to Square any more: sign-up, setup, Get paid, Settings › Payments, the
control room and the public pages name Stripe only. The setup guide lost its "Choose Stripe or Square" step. A setup record
or sign-up row that picked Square earlier is made on Stripe. The control room's emergency switch moves shops to their own
Stripe keys or back.

**What stays.**

- The Square code in `services/payments/` and `apps/shop/functions/` is kept, switched off. The live server never had Square
  keys (`SQUARE_*`), so no shop has ever taken money through it, and without keys every Square call is refused. Don't add to it.
- Bringing products over from an old shop at Square still works: that is moving in, not payments.
- PayPal and the ways to pay by hand are unchanged.
- The terms still say "Stripe or Square". Changing them makes a new version and emails every shop, so Square comes out with
  the next change to the terms.

This replaces the Stripe-or-Square choice (code plan Phase 27) and the unbuilt plan to finish Square shops.
