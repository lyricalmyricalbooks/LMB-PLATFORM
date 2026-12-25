# The Helper opens pages and guides people (25 December 2026)

Julian: "I want the helper to open pages and help navigate people, etc". No AI is asked for any of it.

- `helper/goTo.ts` is the whole way around, pure. `directions()` reads "take me to…", "where do I change…", "show me how to…"
  against the pages of this shop's own menu (`pagesIn`, from the Dashboard, so nothing switched off is ever offered) and
  `SPOTS`, the exact parts of a page. Only a sure match counts; up to three fits are offered as rows; anything else goes on
  to the help articles and the AI as before.
- **A new page** needs its other names in `CALLED`. **A new settings card or box** needs a line in `SPOTS`: its page, its tab
  or anchor, and what to ring (`@Phone` is a box by its name). The test checks the page, the tab and the guide exist.
- A place is one string (`orders/<id>`, `customers/<email>`, `spot/phone`, `add/discounts`, `guide/refund`), opened by the
  Dashboard's `openFromHelper`. Give any row a third element (`Row` in `helper/finish.ts`) or `open` (`ReportRow`) and the whole
  line opens it. A place may hold an address, so it never leaves the browser: these answers carry no `asked`, which is
  what `beforeThis` sends on.
- Asked to go: it goes, and says so. Asked where: it says, and waits for "Take me there".
- The pointer is a guide with one stop (`pointAt`, `guides/GuideRunner.tsx`). It never types, presses or saves.
