# Change a paid order (24 December 2026)

- Screens: `src/app/admin/orderChange/` (`ChangeOrder.tsx` the page, `ChangeNote.tsx` the strip on the order, `changeView.ts` pure words and rules, `changeApi.ts` the server's answers). Server: `functions/orderEdits.js` (`changeOrder` action: preview, save, finish, callOff).
- The server works out every amount. The page sends the amount it showed; a different one comes back as `amount_changed` and nothing is saved.
- What comes off is a partial refund (`applyPartialRefund`) and what goes on is an added order that ships with the first (`shipsWith`). In a swap the part taken off becomes store credit spent on the added order at once: `refundedQuietMinor` holds that sum so the order never says "Refunded" for it.
- A change is one row in `order.changes` with an id made by the page. `state: "working"` means it stopped partway: `finish` runs the steps that are left, `callOff` drops what was being added and gives the money back. Both are safe to repeat.
- `canChangeOrder` must say the same as the server's `changeProblem`; `change.test.tsx` compares them. "Take items off" and "Add items" stay in the menu only for orders that can't take a change.
- Try it: `/admin-fixture.html?page=orders&busy=1&change=waiting` (also `expired`, `stuck`, `refused`), then open Dana's order.
