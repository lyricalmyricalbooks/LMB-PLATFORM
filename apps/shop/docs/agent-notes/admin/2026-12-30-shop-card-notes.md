# Notes and reminders from the shop card

Customers › Shop card, once cards can go to Google Wallet (`phones` in the page's answer; null hides all of this).

- **Say something** (`shopcard/CardNotes.tsx`, `functions/cardNotes.js`): one note a week, 120 letters, to everyone, people
  nearly at a reward, or people not scanned in 60 days. The week is taken in a transaction before anything is sent, and
  given back when nothing went out. Only the newest note is kept (`shopCardNotes/last`, server only).
- **It also speaks up by itself** (`shopCard.speaks`): "Points go up" is Google's own message for a changed balance
  (`tell` → `notifyPreference`), "A reward is ready" is a message in the customer's words (`accountShopCardReady`), said once
  per reward (`google.told`), and "They're nearby" is the shop's place on its class (`merchantLocations`).
- The place is looked up in the browser when "nearby" is switched on (`shopPlace.ts`) and kept with the address it was for:
  when the address changes, the server stops sending it and the switch reads off until it is looked up again.
- Google allows three notifying messages a day on one card and keeps ten; `services/wallet/google.js` clears old ones.
- Fixture: `page=shopCard&card=wallet`, `noted`, `nophones`. Not tried on a real phone: it needs the Google sign-up.
