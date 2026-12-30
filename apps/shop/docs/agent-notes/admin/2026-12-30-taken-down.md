# A product Colophon took down

`platform/takenDown` (`{ items: { [bookId]: { at, why } } }`) is written by the control room and read by the shop's admins
(`src/shared/takenDown.ts`). A listed product can be edited but not published:

- `firestore.rules` refuses a write that puts it on sale; `functions/keepDown.js` (from `onBookWritten`) archives one a
  server path published.
- `useTakenDown()` (`takenDownApi.ts`) is the one lookup in the admin. The editor shows `TakenDownCard` under Visibility and
  turns off Published; the table, quick edit and bulk Publish leave it out. A new way to publish must ask it too.
- See it: `admin-fixture.html?approval=down&page=catalog/book/wine`.
