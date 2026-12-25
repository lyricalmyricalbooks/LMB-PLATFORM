# Orders and customers, made more useful (24 December 2026)

- **One customer is a page, not a side panel**: `#customers/<email>` (`adminRoute.ts` `customerKey`; only a part with an
  @ counts, so old links like `#customers/link` still open the list). `customers/CustomerPage.tsx`, sums in
  `customers/customerStory.ts` (one thing worth doing, spending by month, what they buy, everything that happened).
- **Private notes** (`customers/CustomerNotes.tsx`): nothing can be typed until the stored note is read, so a slow read
  never saves blanks over it. Tag suggestions ignore capitals.
- **`customers/CustomerBrief.tsx`** is the small "who is this" card on a message and on an order. Use it anywhere a
  person is named rather than drawing another.
- **Messages** reply in the page (`messages/ReplyBox.tsx`). Saved replies live in `adminPrefs/savedReplies`
  (`savedReplies.ts`, rules in `savedReplyRules.ts`; `{name}` becomes the first name). An order's own link is only
  offered when the order has its private key.
- **Order history** (`OrderHistory.tsx`, `orderHistoryRules.ts`): steps, emails and team notes in one list, open.
- **Order list**: `rowAct()` in `orderBoard.ts` puts the order's next step on its row. It uses the same batch code as the
  ticked rows, never marks anything paid, and offers nothing on unpaid, test or held orders.
- **Reviews**: `reviewReplies.ts` starts a reply to suit the stars. No AI anywhere here.
- Fixture: `?busy=1&page=customers/jules@example.com`, `orders/busy61`, `messages`.
