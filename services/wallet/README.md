# Wallet cards (`services/wallet`)

The shop card in Google Wallet. Google knows one issuer, Colophon; each shop is one class (its look) and each customer who
presses the button gets one card. A shop never holds a sign-in: its server asks through `POST /api/wallet/shop`
(`X-Shop-Id` and the shop's service key, like texts), from `apps/shop/functions/walletCards.js`.

- `config.js`: `GOOGLE_WALLET` (`on`), `GOOGLE_WALLET_ISSUER` (digits). No key anywhere: the server signs as the
  `platform-wallet` account through Google, as email does (`server/deploy.js` makes the account and lets the web door sign).
- `google.js`: the API and the signed "Add" link. `index.js`: the door's five ops, and what a class and a card look like.
- `wallet.say` puts a note on the lock screen (Google's `TEXT_AND_NOTIFY` message): at most three a day on one card, ten kept.
  Google decides how it looks there, and nobody sees it who switched Wallet's notifications off.
- Google can't delete a card, so a forgotten customer's is emptied and marked inactive.
- Julian's steps are on the control room's Launch page. Until Google approves Colophon, only testers can add a card.
- Tests: `wallet.test.js`, against a pretend Google.

**Not tried against the real Google yet** (it needs the sign-up): whether Google accepts a link signed through IAM rather
than with a downloaded key, how the two rows look on a phone, and whether
a note to everyone also reaches a card that was forgotten. Try all three on a test shop before anything else.
