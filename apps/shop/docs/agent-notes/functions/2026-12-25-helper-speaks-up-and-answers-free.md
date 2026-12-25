# The helper speaks up first, and answers everyday questions with no AI (25 December 2026)

Parts 2 and 3 of "Make the Helper super useful". Neither asks an AI anything.

- **`functions/shopWaiting.js`**: what waits on the owner (a bank's question and its last day, a request to cancel, a
  refused repeat card, a launch with nothing in stock, a return, a shop asking for trade prices; then, below late orders
  and messages, people waiting for something sold out, a sale ending tomorrow, searches that found nothing). Counts and
  product titles only. An id carries its newest item, so "Not now" never hides the next one.
- The bank's last day is `orders/{id}.disputeDueAt`, written by the Stripe webhook next to `disputeStatus`. A question
  that arrived before today has no day and says so without one.
- **A notice's `tab` is a page `openFromHelper` (Dashboard.tsx) knows**: `catalog`, `products/<id>`, `orders/<id>`.
  `books` and `catalog/<id>` led to an empty page; both are still accepted, for chats kept from before.
- **`admin/helper/quickAsks.ts`**: whole sentences only. "How many mugs do I have left?" is answered; "how many mugs did
  I sell in May?" goes to the AI. When records can't be read or no product matches, the AI is asked as before. An
  answer keeps `quick` (the words), so "Not what you meant?" asks the AI, and `asked`, so "set it to 20" is understood next.
- Adding a sentence: put it in the patterns and in `quickAsks.test.ts`, with a near miss that must still go to the AI.
