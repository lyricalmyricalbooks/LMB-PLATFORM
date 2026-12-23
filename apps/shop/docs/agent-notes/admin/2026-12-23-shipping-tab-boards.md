# Shipping's other tabs on the board (23 December 2026)

- `shippingBoards.tsx`: `LocalBoard`, `ReturnsBoard` and `CarrierBoard` open Pickup & local delivery, Returns and Carrier &
  labels. The main switch of each tab sits in its tile. Switch labels are unchanged (tests and help look for them).
- The return rules show only while "Take returns" is on. Switching pickup on still saves by itself; the rest needs Save.
- `OwnKeyCard.tsx` (a shop outside Colophon) keeps its plain card: no Colophon shop sees it.
