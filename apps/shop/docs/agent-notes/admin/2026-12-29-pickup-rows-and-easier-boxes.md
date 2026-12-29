# Pickup and local delivery as rows, and easier boxes (Julian picked "Yes, build it", 29 December 2026)

- Behind `newshipping`: `shipping/LocalDesk.tsx` (one switch, the postal code check, a row for each spot and area) and
  `shipping/LocalWindow.tsx` (one of them, with its own Save). Off, the older `LocalFulfillmentSettings.tsx` still shows.
  Both draw the same boxes from `localFields.tsx` and share the loaded draft.
- Every change saves by itself. While another saved spot is still broken nothing can be saved (checkout would refuse the
  lot), so the fixed one is kept on the page and the top tile says what is left.
- The switch on with nothing set up makes a free pickup from the shop's address (`pickupOnHere`). Without a province it
  opens that spot instead, because the province sets the tax. Editing a spot never ends a pause.
- Province and country are lists. What was saved stays as it was written ("NS"), even if the list has another spelling.
- `onEnter` (`shipping/shipParts.tsx`): Enter in a box saves the profile, or presses the window's main button.
- "Add tax and total" opens on the product, number and place already being tried (`PriceChecker`'s `start`).
- "Add a way to deliver" folds its limits until one is set.
