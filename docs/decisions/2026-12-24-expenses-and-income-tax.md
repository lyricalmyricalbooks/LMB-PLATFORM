# Expenses: what counts in the shop's profit and what only counts on the income tax return

24 December 2026. Part of Tax & Bookkeeping round two, step 4 (Julian approved all six steps the same day).

- **A big purchase stays in the profit on the day it was paid**, in full. Only the income tax return swaps its price for the
  part claimed that year. Changing the profit instead would have made every closed month and past report move.
  Where the money goes leaves big purchases out, because one kiln would hide everything else.
- **Part of a home never touches the profit.** It isn't money the shop paid. It is kept by year in `taxCenter.homeYears`.
- **The country comes from the shop's currency** (US dollars: United States; anything else: Canada), like the drives.
- **The usual way to claim is picked for the owner, and they can always change it or type what they really claimed.** The
  Canadian rule that lets most things bought from 15 September 2026 be claimed whole was still a draft law when this was
  written, and the window says so. Check it when it passes (`usualWay` in `bigPurchases.ts`).
- **Cost means the price without the sales tax the owner typed in**, because a registered shop gets that back.
- **Limits only tell.** Nothing is ever stopped by one.
- **Logged twice? is worked out from amount, day and words, with no AI.** Two costs the shop makes by itself (a repeating
  cost, a parcel's label) are never asked about, and neither are two with different invoice numbers.
