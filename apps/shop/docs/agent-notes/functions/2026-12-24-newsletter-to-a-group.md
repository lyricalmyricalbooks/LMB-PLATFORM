# Newsletters to a saved customer group (24 December 2026)

- `newsletterIssues/{id}.to` can be `"group"`, with `group: { id, name, ...filters }` kept as it was when it was set. Who fits
  is worked out again when it goes; a group deleted meanwhile still stands for the newsletter waiting with it.
- One set of rules for the page and the server: `src/shared/customerGroups.ts` (segments, `inGroup`, moved customers, bookings,
  buyers in person). Change who counts as a best customer there, never in the page.
- `functions/newsletterGroups.js` reads orders, notes, and only when the group can hold them bookings and the stockroom.
- Only mailing-list people are ever mailed. The send walks the list and passes over whoever is outside the group; if the
  group can't be worked out the run stops and tries again, never falling back to the whole list.
- The `audiences` op counts everything in the Send to list at once; the page asks for it only when the list is opened.
- Don't roll a shop back to a release before this one while a newsletter to a group is waiting: the older code would read
  the unknown `to` as the whole mailing list. Stop that newsletter first.
