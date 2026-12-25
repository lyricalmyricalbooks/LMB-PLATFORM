# The Helper: next steps after a job, and suggestions while typing (25 December 2026)

Part 4 of "Make the Helper super useful". Neither half asks an AI, and neither may start to.

- **`helper/nextSteps.ts`** says what usually follows a job, by rule: a price drop, back in stock, a sale, a launch, a
  code, a new draft, something published, an order sent. Up to three, under the newest message only. Each is a
  ready-made request (`op: "open"` or `"propose"`), so the owner still sees a card and says yes.
- **`chat.ts` › `offer()`** drops a step that wouldn't work: its feature is off (`needs`), the product isn't in the shop,
  or the card's own check would stop (`checks`, e.g. nobody saved it, nothing connected to post on). When something can't
  be read, the step is left out. Undo clears the steps.
- **`helper/suggest.ts` + `Composer.tsx`**: a list over the box from a fixed set of jobs and the shop's own product names,
  matched in the browser. "Instant" marks what `quickAsks.ts` answers from the shop's records. A new quick answer or job
  should get a line in `JOBS`; every "Instant" sentence must be one `quickAsk()` reads (tested).
- On a phone the shortcut pills hide while the list is open or steps are showing, so nothing is cut off.
- To see it: `admin-fixture.html?page=helper&helper=on`, then "change the price of cedar and smoke candle to $18".
