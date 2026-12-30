# The shop card in Google Wallet (30 December 2026)

Google's own button under the card at `/account/card`, on every phone but Apple's and on a computer. It shows only while the
platform's wallet door says yes (`services/wallet` at the repo root; off until Julian signs up with Google).

- **The path**: button → action `accountWallet` → `functions/walletCards.js` → the door → a link to Google's page. The link is
  opened only when it is `https://pay.google.com/`.
- **What Google gets**: only what the card shows, and only after the customer presses the button. The words are the shop's own
  (Text & labels), sent by the page and kept on the card's record so later changes read the same.
- **What a card says** is decided once, in `src/shared/shopCard.ts` `cardLines`, for the account and Google alike.
- **It follows** points and gift cards (`walletPoints`, `walletGiftCards`), visits (`bookingHooksOut`, and `bookingSweep` when one
  is over) and the shop's look (`onPoliciesChanged`). What it "shows" (the switches) reaches a card at its next change.
- **Being forgotten**: Google can't delete a card, so the erase empties it. If that fails the erase report says
  `walletCardNotEmptied`.
- **Pictures**: Google takes PNG or JPG, never SVG. `public/card-art/` holds each drawing and a letter tile for a shop with no
  icon. Change a drawing in `CardPicture.tsx` and its PNG must be made again (1032 by 413).
- **The button is Google's file** (`shopcard/google/`): never redraw, recolour or shrink it (48 high at least, 8 clear around).
