# Gift card at the bookings desk

Choosing "Gift card" in the desk check out used to record the words only: the card kept its full balance and could pay
again. Now the desk types the card's code and the server takes the amount off the card.

- `deskCheckout` (`functions/bookings.js`) reads the card inside the same transaction that completes the visit, so two
  desks can never spend the same money. A card that is missing, off, expired, empty, held or too small stops the check out
  and nothing is recorded.
- Both parts of a split payment may be gift cards; two parts on one card are added up before the balance is checked.
- The visit keeps the last four letters of the code, never the code. The card's history gets a `redeemed` line with the
  booking's id.
- Cancelling a visit after check out does not put the money back on the card by itself, the same as cash or card taken at
  the desk.
