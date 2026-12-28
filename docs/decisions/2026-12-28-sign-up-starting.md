# A shop is queued only once its free trial has started (28 December 2026)

A sign-up row now begins as `starting` and becomes `queued` in the same write that records its trial
(`signup/signup.js` `begin`). Before, it was queued first: when the trial couldn't start, the person was told so while
the shop maker made the shop anyway, with no plan behind it.

- The shop maker never picks up a `starting` row, and the sign-up pages don't list it. Pressing the button again carries it on.
- A press let in from the line, or whose country opened, stays where it was until its trial has started, and its invite
  is marked used only then.
- Anything that puts a row in the queue by hand should check `trialStartedAt` first.
- A setup that ran out (`expired`) is never handed back to its person: they get a new one (`press-…-2`).
