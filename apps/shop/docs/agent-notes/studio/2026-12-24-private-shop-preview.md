# The designer shows the website while the shop is private (24 December 2026)

- `showUnderConstruction` has no Style control any more (`SHOP_DOOR_KEYS` in `themeCheck.ts`). It is the switch at the
  top of the admin, which runs the ready-to-sell checks and asks for the terms. Never add another way to change it.
- `themeStore.ts` `opensClosedShop` and `functions/themeSchedule.js` `withLiveOnly` keep a closed shop closed when a
  design is published or a planned one goes live.
- In the preview, `UnderConstructionWall` draws only when Studio opens the "soon" overlay (Page › Pop-ups ›
  Coming-soon page), like the cookie banner.
