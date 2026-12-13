# Phase 31–32 — Explain setup availability before signup

Expose openingAvailable separately from signupOpen through the public plans response using the same shared shop runner as setup. This flag indicates configured shop creation only. It does not certify payments, domain health or publication readiness.

When setup can be saved but automatic opening is unavailable, explain this on the front page, services, pricing and signup. Retain the waitlist for closed registration. Leave invitations, saved answers, subscriptions and existing shops unchanged.

Run the root suite, shared admin look check and browser walkthrough. Verify paused and configured states, including the phone trial strip, desktop preview and French pricing. Deploy the API before hosting. Inspect /api/plans and confirm copy matches the flags. Restore the previous hosting and API versions together to roll back.
