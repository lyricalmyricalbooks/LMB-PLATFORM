# The search box knows everyday words (26 December 2026)

Typing 64 everyday words ("coupon", "refund", "etsy", "logo", "tax return") into the top search found nothing for 39 of them,
while the Helper already knew most. The two now share one list.

- `searchEverywhere.ts` builds every result that is a place: the menu's pages (`pagesIn`), pages no menu shows (`LINKED_ONLY`:
  Payouts, Insights, Stockroom to-do, Sales history), the parts of pages in `SPOTS`, and what is switched off (it opens the switch).
- A word both should know goes in `CALLED` or `SPOTS` (`helper/goTo.ts`). A looser word goes in `MORE_WORDS`: the Helper opens a page by
  itself, so it only gets words it can be sure of.
- A new page needs no line here to be found by its name. Give it words in `CALLED` and a case in `searchEverywhere.test.ts`.
- A switched-off feature shows only when this shop may switch it on itself (`useWaysAllowed`, `adsOn`), so a click never dead-ends.
- Order: the page's own name, then a word it is best known by (its list's order), then words that start the same way.
