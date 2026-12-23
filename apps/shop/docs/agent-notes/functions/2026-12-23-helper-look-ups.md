# The helper follows the chat and looks things up

Overnight round, steps 1 to 3 (approved by Julian, 23 December 2026).

- **Follow-ups.** The chat sends its last four turns (`beforeThis` in `admin/helper/chat.ts`) and the ids of changes still
  waiting. They only explain the newest words. A change that corrects a waiting one marks it `replaced`
  (`shopActions.replace`), so a yes can't be given to both. A customer's message, a photo or a slip is never sent along.
- **Look-ups.** `functions/shopLookups.js` reads the shop and does every sum. The AI answers with `kind: "look"`, `decide`
  runs up to three look-ups at a time, twice at most, and asks again with the results. Nothing new starts once the owner has
  waited 20 seconds, because the server gives up after a minute.
- **Never put anything a customer typed in a result.** Customers are counted, never listed; a country is passed on only
  as a two-letter code; review text and stock notes stay out. `shopLookups.test.js` checks every look-up for this.
- Add a look-up when the AI gets a sum or a comparison wrong. Don't teach it to add: it slips.
- **Shows its work.** `looked` in the answer is the line under the bubble. `unfounded` finds figures that are nowhere in what
  the AI was shown: the backup model is asked, and when that one's figures don't stand either, the owner is told so instead.
- The repeat test runs the look-ups for real over the made-up shop (`lookIn`), and prints the cost of one request.
