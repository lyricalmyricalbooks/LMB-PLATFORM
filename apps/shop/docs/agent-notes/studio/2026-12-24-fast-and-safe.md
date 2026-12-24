# Fast, and can't slip back (24 December 2026, big designer plan stage 13)

Plan: https://claude.ai/artifact/GgYPHXcyLkS4rTWYgMUGrF.

- **Check before publishing** (`publishCheck.ts`, `data-publish-check` in `StudioPublish.tsx`): the hidden page camera (`pageCamera.ts` `look`) opens up to five changed pages at computer and phone width, live design and new design, and `newProblems` keeps only what the live website doesn't have. It never blocks publishing.
- `arrived()` treats parts that fade in as shown, or their words are missed. Words over a photo that isn't their own parent aren't judged (`healthAudit.ts`).
- **Undo**: a deleted page or post comes back with the same id (`createPage(page, { id })`), so links and menus still work.
- **Speed**: Online store fetches the designer's files shortly after it has loaded (not on data saver). `scripts/studio-speed-check.mjs` times opening, a click, typing, a colour and All pages on a slowed computer; `SPEED_CHECK=1` fails over budget.
- **Every page before and after** (`scripts/pages-before-after.mjs`, CI job `websites-before-after`): 14 starters, 10 pages, 2 sizes, drawn from main and from the change. It fails on a page that got worse (sideways scroll, unreadable words, a crash) and lists pages that only look different, with side by side pictures. `PAGES_OUT=dir` keeps them.
- **Every setting answers** (`pnpm run test:studio-controls`, CI job `designer-settings`): four designers side by side. No job ran it here before, so its list had gone stale.
  - It opens the test shop with `?audit=1`, which has social accounts and policies, and blocks Firestore: the checkout used to read a real test shop, so the result changed with what was saved there.
  - A setting that only shows beside another choice goes in `WITH`; one on another page in `KEY_ROUTES`. `AUDIT_KEYS=a,b` tries only those.
