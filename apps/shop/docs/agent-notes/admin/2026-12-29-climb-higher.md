# Climb higher on Google (29 December 2026)

Julian, 29 December 2026: "the page should support the shopowners with optimizing SEO for Google, ranking higher, etc".
Part of the one Search page, behind the same `onesearch` switch.

- `searchClimb.ts` takes the searches in 5th to 20th place with 30 or more views (`nearlyThere`, shared with the Helper), finds the
  page Google showed most for each, and checks: the words in its Google title or description, the words on the page, a
  collection or link leading to it (products and pages; the other kinds are always on their own list), and described photos.
  Steps tick from the shop's own data. "near me" is never asked for, and the shop's own name and hidden pages are left out.
- The report's `detail` also asks for the searches of the days before (`queriesBefore`, one more free question), so a search
  shows how many places it moved. Never promise a place: Google decides.
- Three cards on a computer, two on smaller screens, the rest in "See all".
