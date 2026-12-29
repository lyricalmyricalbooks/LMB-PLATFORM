# The screen finder covers the rest of Colophon

The finder (`screens/`, see its README) now reads and opens the designer, the control room, sign-up and the public
pages, and the stockroom, as well as the shop admin. The plain-JavaScript apps have no React to ask which piece drew
what, so `screens/vanilla.mjs` marks each piece with its file and line as the file is served.

Julian chose to wrap up rather than chase every last screen (29 December 2026). What that leaves:

- **The lists are complete** (checked in CI), so a redesign can always say what it has not looked at.
- **Some pop-ups, folds and questions don't open by themselves**, mostly ones that need a particular record or a
  delete button. `missed.json` names them; look at those by hand.
- **A full stockroom run with several tabs is unreliable**: tabs can stop finding controls part way through. Run it a
  few pages at a time (`--pages a,b --workers 1`) when a redesign needs it.
