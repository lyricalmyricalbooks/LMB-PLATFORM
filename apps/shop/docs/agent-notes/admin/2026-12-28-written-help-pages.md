# Help pages written in Colophon's control room

Help (`HelpPage.tsx`), a page's "?" and the helper's how-to answers read the pages the control room wrote since this
version (`writtenHelp.ts`, step `helpPages` of `functions/appsLink.js`), beside the answers that ship with the shop
(`help/articles.js`). They are read when Help is used, never when the admin opens, and kept five minutes.

- A page with `about` is added under that answer of ours (`more`); ours is never replaced. `also` is what owners typed
  when they looked for it, so the search finds it by their words.
- A search that finds nothing is sent once a visit: on Enter, on leaving it, or after four seconds. Never one with an
  email or a long number in it. "Did this help?" sends one vote. Both are dropped for a support visit.
- When the platform can't be reached, or the control room's switch is off, Help is exactly what shipped.
