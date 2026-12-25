# Marketing pages, more useful (25 December 2026)

Julian asked for the pop-up treatment on every admin page. This is the marketing group; every part sits inside a page that
already has its own switch in the control room, so nothing new needs one.

- **Newsletter:** a sent issue's results offer "Send it to them again" for people who didn't open it. The audience
  `unopened` is worked out on the server at sending time (`functions/newsletterMissed.js`), never from the browser's list.
- **Search:** "Write it" opens `SearchWords.tsx`: title and description with the live Google preview, then the next page.
  `googleWords.ts` decides which pages can be written there.
- **Social posts:** `PostStory.tsx` (one post), `socialIdeas.ts` (what a post sold, what to post next). All posts of a
  product share one link, so an order belongs to the newest post that was up when the person first came.
  `savePost` with an `id` changes a post only while it is `scheduled`; the transaction checks again after the picture is made.
- **Campaign links:** `LinkStory.tsx`, `campaignStory`. Orders from before the link was made are never its own.
- **Bring people back:** `functions/cartsWaiting.js` answers `waiting` and `won` with the page's figures. Names and values
  come from the catalog, because visitors' browsers write the cart records. `nextReminder` must follow
  `nextRecoveryStep` (a test holds them together). `noteCartBought` keeps the order's amount as `sold` since this date.
- **Tell a friend:** `FriendSharers.tsx`. Whose link it is stands on the gift card it earned (`recipientEmail`).
- `OrderRows.tsx` is the one list of orders inside a "how is it doing" drawer.
