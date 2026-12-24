# Sign in with a six-digit code (24 December 2026, customer accounts plan, stage 2)

- **Server** (`functions/signInCodes.js`, public actions `signInCodeSend` / `signInCodeCheck` on `validateDiscountCode`): six digits, ten
  minutes, five tries, used once. The record (`sign-in-codes/{id}`, server only, a keyed hash, removed by TTL) hangs on a random id only the
  page that asked holds, so nobody can spend another person's tries. Limits per connection, per address and 400 a day per shop (all shops
  share one mailbox). The email is never parked in the retry queue.
- **What the right code gives back** is Firebase's own one-time sign-in link for that address; the page finishes with `signInWithEmailLink`.
  Same account and verified email as the old emailed links, and no custom sign-in tokens. Links already in inboxes still work (`Account.tsx`).
- **The owner's and team's addresses get no code**: their email says to use Google, and the page looks the same, so it never tells whose
  address it is.
- **Browser** (`features/site/account/`): `SignInBox` is the one box, on `/account` and in `SignInPanel`. `openSignIn()` (tiny, no
  Firebase) asks `SignInHost` in `App.tsx`, which fetches the panel and Auth only then. Header and phone-menu links to `/account` use
  `signInClick`: a plain click opens the panel; someone already signed in goes to their account. Checkout opens the same panel with the typed
  email; guests are never asked.
- Six boxes are drawn under one real field (`autocomplete="one-time-code"`), so pasting and the phone's fill-in work. The designer's preview
  never sends.
- Words: Text & labels › Customer account › Signing in (`accountCode*`, `accountSignIn*`) and Checkout (`coSignIn`).
