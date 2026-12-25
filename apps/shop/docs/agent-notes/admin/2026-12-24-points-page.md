# Points page and birthday treat (24 December 2026)

- Customers › Points (`src/app/admin/points/`) is an extra: off until its switch is on in Settings (`extraFeatures.ts` id `points`).
  Its switch is special: `pointsDesk.js` op `switch` turns the menu entry and the earning (`bookingSettings/main.loyalty.on`) together.
- The points rules moved here from Bookings › Hours & rules. The bookings form no longer saves `loyalty` (`bookings.js` keeps the stored one).
- `loyalty/{key}` keeps `name` and `buys` since this change, so the list can name people. Older records show the email.
- Birthday treat: `settings/notifications.birthday_treat`, off by default. `birthdayTreatJobs.js` runs inside an existing sweep and only
  writes to people who bought before. The day comes from the customer's account (`accountBirthday`, `BirthdayForm.tsx`) or a booking. Never a year.
- The control room counts both under Product tools in use.
