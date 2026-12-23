# Every shop starts strong on Google (platform search plan, stage 4, 23 December 2026)

- **First words** (`src/shared/firstWords.ts`): while the home page's title or description is still blank or a starting sentence,
  `withShopStartFor` (`admin/sells.ts`) says what the shop sells and its town (`location.city`). Worked out on every read and
  never saved, so older shops get it too and it follows the address. A book press with no town, "Something else" with no
  town and two-language shops keep the old words. The search check still offers the owner to write their own.
- `STARTING_HOME_WORDS` and `isStartingWords` moved here from `searchCheck.ts` (every shop page loads them, so no other imports).
- **Every starter is checked for search** (`scripts/starter-check.mjs`, `searchFaults`): title, description, share picture and words,
  links that lead somewhere and say where, photo descriptions, the first big photo not waiting, product facts, and a missing page
  that asks not to be listed. Runs in the CI job `shop-speed`, so a new starter can't be merged until it passes.
- **Control room › What shops get › Search** (`control-room/searchWatch.js`): names a home page still on its first words
  (`onFirstWords`, kept in step with this list by its test), and a third fewer visits from Google than the 28 days before.
- **Colophon's own website** was read with the same rules on PR #1519's build: nothing to fix.
- Hours and address on Google Maps wait for Google to approve access.
