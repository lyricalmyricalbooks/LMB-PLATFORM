# The new path to creating a shop (23 December 2026)

Julian approved the design at https://claude.ai/artifact/EAP3v7tRSQWEdDQfrrxG6q ("Yes, build it"). It replaces the
one long sign-up form (`join/`) and the setup guide's pages.

- **Three short questions, one on a screen**: sign in, what you sell, the shop's name. The last two can be skipped.
- **Everything else is on the shop's Home**, as cards done in any order (`apps/shop/docs/agent-notes/admin/2026-12-23-setup-cards-home.md`).
- **What stands beside the questions is the shop itself**, never stock photos: a small drawing of its Home, with the name
  and the cards their answers bring. `join/home.test.js` fails when its words drift from the real page.
- **What do you sell is pick-any** in place of Product shop / Services / Both: the picks decide the kind of shop. Books keep
  all their tools, behind one tick, and are one tile of eight.
- **The terms stay required** before a shop is made, and what must be true before a shop opens has not changed.
- **When two devices disagree, the one being typed on wins.** The page used to ask which answers to keep; with three
  answers, showing the difference was more work than typing one again.
- **A shop can be made without a name** ("My shop"). It can't open without one.
