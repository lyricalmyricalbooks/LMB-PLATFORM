# Changing a delivery price from the Shipping overview

Only on the redrawn shipping pages (the control room's "New shipping pages", `newshipping`).

- **A place on the overview leads to its price.** A shop with one profile goes straight there; with several, the place opens and each profile has its own button ("Send it there" when that profile doesn't go to it). `boxFor` in `shipWork.ts` picks the box: the price itself when a place has one, its row when it has several, so a price that is not the one shown is never picked out to type over.
- **Save returns to where the owner came from** (`ShipDesk`'s page has `from`): the overview keeps the address they asked about and marks the row. If they have moved on before the save lands, they stay where they are.
- **Landing on a box uses `goTo` in `shipParts.tsx`.** The admin puts a newly opened page at its top once its address settles (`riso/pageScroll.ts`), which can happen after the box is reached. `goTo` holds the box in view for half a second and lets go the moment the owner scrolls, types or presses. Don't go back to a single `scrollIntoView`.
- **Profiles left unfinished show on the overview too** (`Unfinished`, shared with Profiles).
- **A guide can have other stops for a switched page:** `redrawn: { on, stops }` in `guides.ts`. When the switch goes on for everyone, make those stops the guide's own and drop the old ones, and rewrite the "shipping" help article.
- Checked by `scripts/shipping-check.mjs` (computer, laptop, phone) and `scripts/guide-check.mjs`.
