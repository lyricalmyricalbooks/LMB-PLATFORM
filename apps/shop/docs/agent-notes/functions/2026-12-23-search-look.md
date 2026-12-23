# The Helper keeps watch on Google (platform search plan, stage 2, 23 December 2026)

- **Once a week** (`functions/searchLook.js look()`, called by the 15-minute sweep just before the daily round, only while the
  Helper is on) it keeps up to five things in `helperSearch/main`. The rules are `src/shared/searchWeek.ts`; no AI. The chat's
  report (`admin/helper/searchReports.ts`) runs the same rules again when opened, so what was put right is gone.
- **Google's figures** come through `adminReports.js searchFigures`, the same door as the admin's pages. Not connected or
  failing means `null`, and the page checks still stand. `report` now has `pagesBefore` (the same pages in the days before)
  and `inAnswers` (Google's AI answers: `scope: "generativeAi"`, counted since May 2026, no place in the results).
- **Did it work**: 31 days after a yes to `search.words` (28 days plus the three Google counts behind) each page's opens are set
  beside the 28 days before. Under 10 opens in all, nothing is said. Pages that fell under 70% get "Put the old words
  back": the action `search.back`, only where the new words are still there. Services and collections aren't measured yet.
- **"Do it and tell me"** for `search-look`: `searchLook.words()` writes with the AI (`shared/seoPlan.ts`, the chat's own picks) once
  a week, and leaves alone any page changed, undone or turned down in the last 90 days. A yes to words the owner reworded
  doesn't count towards the ten.
- A routine whose change must be written first goes in `writers` of `createShopRoutines`.
- "Why am I not on Google?" (`whyNotReport`) asks Google about up to 12 pages. No AI.
- Try it: `admin-fixture.html?page=helper&helper=search` (`&searched=off` before Google is connected).
