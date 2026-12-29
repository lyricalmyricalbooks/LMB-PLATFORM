# Find it and start it faster (29 December 2026)

Julian: "Find more user friendly design improvements please."

- **Search by whole phrases.** `looseSearch.ts` drops small and "do it" words and asks that every word left fits a page.
  The top search and Settings' "Find a setting" use it only when the words as typed found nothing, so names stay exact.
  A phrase made only of small words ("how much did i make") goes in `MORE_WORDS` (`searchEverywhere.ts`).
- **"+ New" opens the form, not the list.** Home and the search box `handOver` one of `newProduct`, `newOrder`,
  `newCollection`, `invoice`, `expense` (null = an empty form) or `calendar` with `create`; the page takes it once.
  A job in the search goes through `goTo` or `openStockroomPage`, which ask about unsaved settings, and hands over only
  once it went. The box blurs before it runs a pick, or the closed question would put the cursor back and reopen the panel.
  A page whose own form can be open at that moment (collections, invoices, a cost) takes it through `useReplaceForm`
  (`helper/replaceForm.tsx`): it asks when something was typed, and starts the new form by a new `key`, or the old
  form's words stay in it (a receipt being checked would be logged twice).
- **Orders on a phone** had no way to make an order. The form is one `makeOrder` drawn by both layouts.
- **Menus** (`pickers/menuRoom.ts`, both looks) open upwards when there is no room below, keep clear of the top bar and
  the phone's bottom row, and scroll when long.
- **A cost is "a cost"** on every button and title (it was also "an expense"). The page is still Expenses and receipts.
- **Invoice lines** go by the room they have (a container query on `.rp-fk-lines`), not the window's width: with the
  summary beside them, a laptop has as little room as a phone.
