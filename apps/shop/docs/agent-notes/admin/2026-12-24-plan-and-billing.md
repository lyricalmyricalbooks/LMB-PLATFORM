# Settings › Plan and billing (24 December 2026)

One page, `planBilling/PlanBillingPage.tsx`, in Julian's approved design. A paused or closed shop opens on the same page (`PlanDesk` in `PlanParts.tsx`).

- `usePlanBilling.ts` reads every part on its own, so one that fails shows Try again without hiding the rest. `planBilling.ts` holds the sums and words, all pure and tested.
- **The next bill**: the platform puts last month's running cost on the bill once the month closes. Until then `nextBill` adds what this month is heading for, taxed at the bill's own rate, and says it is an estimate. The parts always add up to the total.
- **Windows**: `BillWindows.tsx` (what's in the next bill, one past bill, send to a bookkeeper), `CardWindows.tsx` (cards, bank feed, helper limit), `DetailsWindow.tsx`, `PauseWindow.tsx` (also opened by Settings › Close shop).
- **Backup card**: tried once when the paying card is declined, on the server only (`services/billing/hub.js`). It never becomes the paying card by itself.
- **Pausing**: the pause goes first, then the email to subscribers. If the email can't go, its words are kept for this browser tab and offered again on the page. Shoppers read `platform/status.pause` through `shopBreakWords` (`features/site/shopBreak.ts`).
- **Filing bills in Bookkeeping** (`billsToBooks.ts`): off until switched on. Kept in `taxCenter.colophonBills` with the bills already filed, so one deleted by hand stays deleted. Closed months are left alone. Runs when this page or Bookkeeping opens.
- **Pay as you sell** shows only when the control room switch is on (the `payment-way` answer).
- Product photos are already made smaller by the server, so the page never tells an owner to shrink them.
- Control room: Its plan shows a backup card, a break and its message, and copies of bills.
- Sample: `/admin-fixture.html?busy=1&plan=open&helper=on&page=settings/plan`, with `plan=trial|cancelled|closed`, `costs=over|new|trial`, `cards=two|backup`, `details=empty`, `cur=usd`, `bankaddon=on|none`.
