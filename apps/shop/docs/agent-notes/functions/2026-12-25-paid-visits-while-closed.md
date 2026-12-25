# Paid visits still book while Bookings is closed (25 December 2026)

The control room can switch Bookings (or one kind of it) off for everybody new. Somebody who has already paid keeps booking online:

- **Who:** a live pack with visits left (its code is in the link we emailed), or a signed-in member with included visits left
  this month. `openServices(req)` in `functions/bookings.js` decides, and marks those services `prepaid`.
- **What a prepaid service allows:** one person, one visit, paid by the pack or the membership. No paid extras, repeats, groups,
  codes, gift cards or waiting list, and no buying another pack. `bookingStart` checks it again and answers 409 `prepaid`.
- **Everybody else** still reads "Bookings aren't open right now". Prepaid services are left out of what search engines see.
- **The page** (`BookTime.tsx`) asks once without a sign-in, and again with it only when something is closed (`on: false` or
  `someClosed`).
- **Control room:** turning Bookings off names the shops that still have open packs or plans with included visits
  (`control-room/lookedAfter.js`).
