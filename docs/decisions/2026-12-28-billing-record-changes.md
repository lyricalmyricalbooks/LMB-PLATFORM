# One shop's billing record changes in one step (28 December 2026)

- Every change to `billingSubscriptions/<shopId>` goes through `subscriptions.update(shopId, fn)`, a Firestore transaction
  (`billing.js` `save`, `paymentWay.js` `record`). Never read the row, wait for something, then `set` it: two of Stripe's
  events, or an event and a click, used to undo each other. Pass a function when the change depends on the saved row.
- The row carries `rev`. After writing the copies (registry, shop), `publish` reads the row again and copies the newest.
- `waySwitches` counts switches of payment way and is part of Stripe's request key, so switching back and forth in a day
  works each time and a retry of one switch still asks once.
- A free trial is marked used on the account after the plan is saved, and again when the same start is asked for again. A
  saved plan with a trial counts as used meanwhile.
