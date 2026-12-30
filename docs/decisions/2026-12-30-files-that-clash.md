# Files that clashed again and again (30 December 2026)

102 of the 365 times main was merged into a branch since 23 December clashed, counted the way GitHub's page counts.

- **The sample shops file (`control-room/samples/shops.js`)** was in 33 of them, and the only file in 21. It is made by
  `make.mjs`, and every date and made-up id in it moved on each run. `steady.mjs` now holds the clock and the ids still, and
  each value has its own line. Made three times over it is the same file; two branches that each changed it merged by
  themselves, and the joined file equals a freshly made one.
- **Lists of pages on one long line** (`riso/nav.ts` and its test, `adminRoute.ts`, `Dashboard.tsx`, `page-budget-check.mjs`,
  `helpAnswers.ts`, `api.ts`): any two new pages changed the same line. One entry to a line now, same entries, same order.
- **The look for stuck pull requests** was cancelled and queued again whenever main moved. It now keeps its place.

A clash starts the moment another pull request merges, and GitHub shows it at once, while the look needs a free machine. So
the cure is files that don't clash; the look is only the net under them.
