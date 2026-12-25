# The Alerts page (24 December 2026)

- Each alert shows what it is about (`aboutAlert` in `alertPage.ts`): orders with their photos, emails, or products that
  are running low, each opening its own page. The first is in colour and has the page's one black button.
- **What gets checked** (`areaStates`) says how each part of the shop is doing, so a quiet page still means something. A
  new kind of alert goes to an area in `areaOf`; a new thing the check reads goes in `UNREAD`, so an area that
  couldn't be read never says "All well".
- Hidden alerts are listed with the day they come back; `showAlert` in `alertHides.ts` brings one back on every device.
- The page reads nothing itself: the Dashboard passes what its last check read (`facts`).
- Look: `/admin-fixture.html?busy=1&page=alerts` with `&alerts=1` or `&alerts=many`.
