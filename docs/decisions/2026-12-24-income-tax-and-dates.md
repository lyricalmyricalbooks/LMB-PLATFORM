# Income tax lines, tax dates and their reminders

24 December 2026. Part of Tax & Bookkeeping round two, step 5 (Julian approved all six steps the same day).

- **The app lays out figures, it never works out the tax.** The page follows the T2125 (Canada) or Schedule C (United States)
  for a sole owner. A partnership, a company or something else gets the same lines without numbers that would be wrong there.
- **The form is a second view of the books, never a change to them.** What differs (half of meals, big purchases, part of a
  home, the stock count, sales tax that comes back) is listed under "Why it isn't the … on your Overview", and always adds up.
- **A stock count never changes the stock.** It is the return's closing stock. Missing stock is a cost of the year there only.
- **Materials can count twice** when a product's making cost already includes them. The page asks, and the owner can leave a
  kind of cost out. It never guesses.
- **Nothing about income tax dates shows, and no email goes, until the owner picks what they run.** Dates from before that
  day are never called late.
- **A date on a weekend or holiday moves to the next open day**, and the page says why. The control room's own list of late
  returns keeps the plain date: it is for us, and a day either way doesn't matter there.
- **Reminders are one email a week before and one the day before**, in the existing 8am job, with no amounts in them.
- **A refund now takes its own tax off the return** (its share of the order's tax), which earlier returns did not do. A return
  already filed keeps what was filed; the difference shows as a change, the way a late sale always has.
- Dates and lines were checked against the official pages on 24 December 2026 (`src/shared/taxDates.ts`, `incomeTax.ts`).
  Check them again each autumn.
