# Phase 41 — Carry the support language through a request

The French help centre opens the French contact form. Store an optional reply language per ticket, show the preference to the agent and use it for receipt and answer templates. Preserve the original message, existing ticket defaults and retry identity.

Run node --test services/support/support.test.js and the platform browser walkthrough. Confirm a French submission appears in history and changing back to English works. Follow services/support/operations.md for the separate inbox delivery drill.

Deploy the API and account site together. Restore the previous API and site to roll back. Earlier clients ignore the additive field.
