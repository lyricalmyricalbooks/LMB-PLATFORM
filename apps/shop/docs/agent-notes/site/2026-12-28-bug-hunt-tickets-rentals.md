# Bug hunt, 28 December 2026: tickets, rentals, card pages

- **Ticket pages and emails read the event as it is now** (`withEventNow` in `functions/events.js`); the order's own copy
  is only for a deleted event. Moving an event emails nobody by itself.
- **An event called off (or deleted) while a buyer pays**: `confirmPaid` books the order, marks it `refundDue` and gives it
  back through `giveBack`, with no tickets sent. The sweep retries while `refundDue` is on; the refund key makes it once.
- **`movedLines` keeps kinds that were refunded whole** (`gone-<id>`), so a later refund still shares out the right money.
- **Any button that opens the card page uses `onPageRestored`** (`stripeLifecycle.ts`): the browser's Back button restores
  the page with the button still busy.
- **A failed load is never "closed", "not found" or "no times"**: only the server's own 404 is. Everything else can be tried again.
- **`PostComments` needs its `key`**: `PageView` stays mounted from one post to the next.
- **Paused bulk mail pauses a "new file" job** (`functions/digitalUpdates.js`); it never counts a buyer as failed.
- **A privacy request is dropped only when the same address asked for the same thing within a day.**
