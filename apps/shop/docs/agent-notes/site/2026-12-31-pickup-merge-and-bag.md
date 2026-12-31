# Pickup saves merge, and what the bag may promise (Dec 31, 2026)

- **Pickup and local delivery save as a merge.** `updateLocalFulfillment(config, opened)` in `src/app/admin/api.ts` reads the live
  settings in a transaction and puts only this person's changes on them (`localMerge.ts`: what they opened, what they have now, what
  is live). It returns what was saved, so a screen must keep the returned value, not its own copy. Without ids on the places or zones
  it falls back to a plain save.
- **"Free shipping" in the bag** (`features/site/freeShipThreshold.ts`) is said only when nothing at all is charged for delivery: a
  packing or handling fee that still applies means no promise.
- **Fresh items** (`typeId` of a type marked fresh) get no postage estimate in the bag; `cartShippingPreview` answers `perishable`
  with no quotes and the bag says why.
- **The new lists** (`shared/pickers/pickers.js`) redraw when a list's options change while it is open, because some screens load
  their choices on the first press. A calendar with no limits reads a typed date without a year as the nearest one, past or coming.
