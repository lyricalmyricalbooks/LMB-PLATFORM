# Canadian French plan controls and pre-cancellation exports

Show trial, plan, payment method, email preferences and cancellation in Canadian French. Preserve the owner's feedback when changing the view language. Put the existing owner export request next to cancellation when available, otherwise link directly to support for this shop. A request never submits cancellation.

Run node --test accounts/planLanguage.test.js accounts/billing.test.js. In a fixture shop switch languages with a cancellation draft open. Verify the owner-only export request is independent, single-submit and shows its expiry. Deploy Platform publishes the account assets. Revert and redeploy for rollback.
