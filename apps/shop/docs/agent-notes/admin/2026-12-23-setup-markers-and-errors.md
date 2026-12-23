# Setup pages: records, errors and where a page starts

- Each setup page ticks itself off with a small record in `firstWeek/start`. The rules list every key, so a new key in a
  marker type needs the rules and `scripts/firestore-rules-emulator.mjs` too. `overview/setupMarkers.test.ts` ties the two.
- An error on a setup page is a `StageError` (`overview/StageParts.tsx`): it scrolls itself into view.
- `StageFrame` starts each page at its top and focuses the question when the page's own code has arrived.
- `ownDomain()` (`overview/publicAddress.ts`) is the one way to read the shop's own web address. It ignores the made-up
  `yourpress.example` that older shops were given.
- Try setup for real: control room › Shops › Test shops › pick a shop › Day 1 › Act as this shop. "Paid" puts it back.
