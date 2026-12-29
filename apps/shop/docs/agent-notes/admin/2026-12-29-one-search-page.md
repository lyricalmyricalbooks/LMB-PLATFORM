# One Search page, called SEO (29 December 2026)

The page is called **SEO** in the menu since the evening of 29 December 2026 (Julian: "rename it to SEO"); the code still says
search. "search" still finds it at the top of the admin and in the Helper.

Marketing › Search was two views (What to fix, What people searched). It is one page now (Julian, 29 December 2026:
"do what you recommend … ensure it is user friendly", "Just build it please"). The control room's **SEO on one page**
switch (`onesearch`, on for everyone) brings the two views back; `Dashboard.tsx` passes `classic`.

- `SearchPage.tsx` holds the work (load, fill in, undo, save words, AI tools) for both looks. `SearchDesk.tsx` draws the
  page, `SearchFigures.tsx` its tiles, `searchOrder.ts` the rules (which page comes first, chart points, marks, words).
- **Order:** pages seen often and rarely opened come first (30 or more views, under 2 in 100 opened, within the first 20
  places), then pages with something missing, by visits missed. A page whose words just changed rests until its answer is in. "Worth fixing next" is the first that wants words.
- **Figures** ask Search Console for `detail`: days and page-by-words rows, two more free questions. Refused, the page
  shows without the chart and the window without the words.
- **Did your fixes help?** `searchFixes.ts` (browser) notes a page when a save changed its Google title or description
  (`adminApi.updateBook`, Search, Studio › Pages); the Helper's changes are read from `helperChanges`. `functions/searchFixes.js`
  compares four weeks each side once Google has finished counting (31 days), keeps each answer in `helperSearch/fixes`, and
  asks for at most four days' figures a visit. The home page's, collections' and services' words count only when the Helper wrote them.
- **States** in the fixture: `?page=search-check&helper=on` with `&searched=off|again|soon|linking|new|quiet|busy|loading`,
  `&search=ready|empty`, `&fixes=none`, `&off=onesearch`.
