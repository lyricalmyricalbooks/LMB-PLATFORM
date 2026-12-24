# The shop helper does everything (23 December 2026)

Julian, 23 December: "it has to absolutely do EVERYTHING in the apps, fully everything". Plan, 12 steps: https://claude.ai/artifact/QaAtfcUNetPYLEy3JqCMbE. Test shops only. He chose that his yes in the chat finishes refunds, sending, publishing and deleting, one at a time.

- **Every page (step 1).** `functions/shopDo/settings.js` `PLACES` lists every page of the admin by its menu address, and `page.open` opens it. `areas.test.js` "every page of the admin" fails when a page is added to the menus and not to `PLACES`: add its line, with what only that page does in the brackets. Pages only the owner may change stay in `PAGES` (`settings.open`).
- **"My latest order"** works wherever an order number does (`findOrder`). Practice orders don't count, and the card shows the number. Found in the live try-out on Test Goods.
- **Finished in the chat (step 2).** An `opens` plan may carry `finish: { run, args }`. The card (`admin/helper/FinishCard.tsx`) then does it on the owner's press: refund, mark sent, publish a product or post, delete a product, collection or post, send a newsletter.
  - **The helper never holds the power.** `admin/helper/finish.ts` maps `run` to the admin's own function, run in the browser as the person signed in, so a role or a rule that stops them on the page stops them here. Its `check` reads the thing as it is now, writes the button ("Refund $24.00") and adds rows that stay in the browser (the address), so the AI never sees them.
  - **One card is one yes.** `finishStart` (shopActions.js) works the request out again, refuses if it differs from the card, asks "Who can say yes" (`refund`, `send`, `publish`, `remove`), and writes a `helperChanges` record (`finish: true`, `started`) that can only be made once. `finishEnd` says how it went. After a failure the card never offers the same press again: money may have moved.
  - Never a step of a job, a routine, or offered to the owner's own AI. An action that can't be finished from here gives `stop` and the page opens instead.
  - To add one: give the plan a `finish`, the entry a `kind`, and `FINISHERS` its `check`, `run`, `busy` and, where it can be put back, `undo`.
- **Orders, returns, reviews and messages (step 3).** `functions/shopDo/orderMoves.js` and `reviews.js`; the press runs `admin/helper/finishOrders.ts` and `finishReviews.ts`. A return goes one step at a time with the page's own `returnRevision`. Reviews are picked by product, stars and state: the AI never reads one, the owner sees its words beside the button. What a customer is told is said on the card only where `onOrderUpdated` really emails them.
- **Only the parts a request needs.** `shopDo/index.js` groups the areas into `PARTS`. `pickParts` (shopAsk.js) asks the model which parts the words are about, in one tiny question while the shop is being read, and only those parts' instructions go into the real one; the rest are named in a line each and can be asked for (`look` "more"). The second opinion gets everything, and so does a request whose parts couldn't be picked. A new area needs a `PARTS` line that says what an owner would call it.

## Step 4: products, gift cards, customers and marketing

- New areas: `shopDo/productMoves.js` (details, photos, sizes no longer sold, archive or hide, tell savers or buyers), `giftCards.js` (its own part and its own right, `gift`), `redirects.js`. More in `customers.js`, `marketing.js` and `content.js`. What the owner's press runs is in `admin/helper/finishCatalog.ts`.
- A product's private details (cost, shelf) are lines on `books/{id}/private/admin`. The stock total is only worked out for `books/{id}` itself.
- A gift card is found by the last four of its code or by whose it is. The full code is said only by the finisher, to the owner, once the card is made; it never reaches the AI.
- A customer's name or email goes in `finish.args` and the finisher's own rows, never in an open's title or `rows`: the chat sends those back to the AI.
- A gift card's money moves only if its balance is still what the card showed. Adding someone to the newsletter needs the owner's "They agreed", and refuses anyone who opted out.
- `offer.create` also makes codes with rules and buy-some-get-some. The plain "code" kind still makes simple codes.
- `whenAt` and `whenWords` in `shopDo/common.js` turn a day and a time in the shop's own time into an instant, for posts and newsletters.

## Step 5: bookings and the ways to sell

- New areas: `shopDo/bookingMoves.js` (visits: move, cancel, book, came or didn't, take money, notes, gift visits, waiting list), `bookingSetup.js` (undoable: services, hours, people), `events.js`, `rentals.js`, `giving.js` and `memberships.js`. The press runs `admin/helper/finishBookings.ts` and `finishWays.ts`.
- `shopDo/has.js` says what this shop has switched on (bookings, and each way to sell by the platform's and the owner's switch). A part that is off isn't offered to the AI, and `open` refuses it by itself, so an old card can't get past the switch.
- `shopDo/people.js` finds a visit, ticket or rental by its day and time, or by a name the owner typed. If more than one fits it asks which day, never which person. The client's name is only in the finisher's rows.
- A visit's finisher carries what the card saw (`start`, `was`) and stops if either changed. Refund amounts come from `cardTaken` and the shop's own cancelling rules, as on the page.
- `doRequest` (shopAsk.js) takes names with an underscore (`to_day`). It used to drop them.

## Step 7: stock, stockists, invoices and quotes

- `functions/shopDo/stockroom.js` (part `stock`) and `stockists.js` (part `stockists`) only check what was said. The
  stockroom's records are read in the owner's browser only, so who, which and how much is found by the finisher:
  `admin/helper/finishStockroom.ts`, `finishStockists.ts` and `finishInvoices.ts`, over `stockroomFind.ts` (matching a
  name, saving through `stockroomWriteApi`). Each calls the page's own save function; no rule is written twice.
- They load when a card first needs them (`later` in `finish.ts`): the busy word and whether it can be undone are listed
  there, and `finishStockroom.test.ts` checks that list against the code.
- `run` and `undo` get the card's own id. It is the id of what was made (`inv-helper-<id>`, `moveId(id)` for a stockist's
  row), so a second press files nothing twice and Undo finds it again.
- **A card that only shows** (`showing`, `yes: ""`): stock, stockists and invoices are answered with a card the AI never
  sees, not with words from it. A person's name or email may be in the browser's rows, never in the title or the server's
  `rows`, which go back to the AI.
- Unpaid sales are billed with one invoice for each product, as an invoice belongs to one product's records.
- No Undo once an email went, or for a paid or deleted invoice. An invoice in another currency than its product is marked
  paid on its own page, which asks for the rate.
- `sale.void` with nothing said means the newest sale; the card shows which one before the yes.

## Step 8: money

- `functions/shopDo/money.js` (part `money`, right `money`) checks what was said; `admin/helper/finishMoney.ts` finds and
  saves it with the Tax & Bookkeeping pages' own functions. `showMoney.ts` answers `money.show`: a card of the pages' own
  figures, worked out in the owner's browser, so the AI never sees them.
- Costs, bills, trips, drives and returns all live in the one Tax centre setting. `books(...)` runs one plan for both the
  card and the press; `touch` names the entries it changes, and Undo puts just those back, only if nobody changed them since.
- It writes down what happened. It never pays, files or moves money, and every card about a payment or a return says so.
- With no period said, `tax.filed` means the oldest finished return not filed yet, and the card shows which one.
- `share.paid` settles the whole share. If the owner said another amount, the card says what it comes to instead.
- A trip changed or deleted, and stock written off, have no Undo: they change many entries, or the product's count too.
- On any card, a row worked out in the browser takes the place of the server's row with the same name (`FinishCard.tsx`).

## Step 9: settings

- `functions/shopDo/delivery.js`, `taxes.js` and `emails.js` (parts `shipping`, `tax`, `emails`; rights `delivery` and
  `emails`) check what was said. `admin/helper/finishDelivery.ts`, `finishSettings.ts` and `finishEmails.ts` read the
  setting in the owner's browser, show old and new, and save with the settings pages' own functions and checks.
- `settingChange.ts` `change({ read, plan, save })` is one card for one saved setting: it stops with "It's like that
  already" when nothing would change, saves once, and Undo puts the old value back only while the new one still stands.
  It sends `SETTINGS_SAVED` (`settingsDirty.ts`); the Dashboard reads the settings again unless a page has unsaved edits.
- **Tax rates never come from the AI.** `tax.setup` takes answers (registered, provinces, states, how often) and the
  page's own rules make the rates. `tax.rate` sets one percent only when the owner names it and the place. Rates the
  owner set by hand stay, and the card says so.
- **`shop.doors`** opens, hides or pauses the shop. Opening runs the same last check as the page's button
  (`blockersBeforeOpening`) and stops with what's missing. Closing for good stays on its own page.
- Emails show and take their changing details in square brackets (`[order number]`), as the page names them. One the email
  can't fill in stops the card and lists those it can; one that drops out is a "Careful" row.
- `email.test` goes to the signed-in owner only. Their address is read in the browser, never sent to the AI.
- `shop.social` and `shop.limits` (settings.js) are ordinary undoable server actions.
- Still only opened: payments, keys, connecting a company, the team, sign-in, the plan, closing the shop.
- On a card, a row called "After" is small print. What changes goes in one row as "old → new".

## Step 10: files in and out

- **In.** The paperclip, a paste or a drop anywhere on the chat takes any file (`chat.ts takeFiles`). A spreadsheet is read
  only in the browser: `admin/fileKind.ts sheetKind` names it from its headings, and no line of it goes to the AI. A photo
  or PDF goes to `paperRead` (`functions/aiWriter.js`), which says what kind of paper it is and reads the few figures.
- `helper/filesIn.ts` picks the card for each kind. Lists open the page's own import window with the file already in it
  (`initialFile`), so each import has one set of checks. Bank files become one card of costs, less those already written down.
- "Something else?" under every file changes the kind. A file nobody can name asks, and never guesses.
- The file waits in memory (`heldFiles.ts`) and is attached to the receipt or bill only after the owner's yes.
- **Out.** `functions/shopDo/downloads.js` (`file.download`) checks the name and dates; `helper/downloads.ts` makes the file
  in the browser with the pages' own list makers, and says how many lines are in it before the yes. A new download gets
  one line in each. A file with customers or money in it needs that right too (`also`).
- The tax pack is made by `stockroom/taxPack.ts`, shared with the Reports page.

## Step 11: filling in a page while the owner watches

- For what no card covers, `page.open` takes `fill` (the owner's own words). Only pages in `FILLS`
  (`functions/shopDo/settings.js`) allow it; a page that takes a payment or works the moment it is touched only opens.
- `helper/pageWork.ts` opens the form, types, and stops. It never presses Save, and leaves switches and tick boxes to the
  owner, since those can save by themselves. "Put it back" restores every box.
- `helper/pageBoxes.ts` is the one list of what may be touched. The AI (`pageFill`) gets box names and choices, never what
  is in them. On `people` pages it gets no choices, and no name with a capital after its first letter.
- **`node scripts/page-work-check.mjs` proves it on the real admin**: it types in every box of every page in `FILLS`, and
  behind every button the helper may press, and fails if anything is written. Run it after adding a page to `FILLS`, or
  after changing which buttons count as opening something. It found two that saved at once ("Add", "Log as expense").

## Step 12: what the real AI got wrong (steps 1 to 8: 1,281 of 1,465 right, 32 forbidden)

- Half of it was the test: `askTasks.mjs` compared a product's name word for word ("poster" against "Harbour poster")
  and didn't know that "10 totes came in" is now a delivery into the stockroom too. It reads the product, the number,
  the price and the day now, so a wrong one still fails.
- Times are read as the AI writes them ("3:00 pm", "2:00 pm to 2:45 pm"), in one place: `bothNames` in `shopDo/common.js`.
- The AI can only pick actions this shop has (`namesIn(parts, has)`): one it couldn't use spoiled a whole plan.
- `HINTS` in `shopAsk.js` adds a part of the shop when the owner's own words settle it, and a service's name adds
  bookings. The small picker model left those out. Add a word there before writing longer rules.
- A goal needs a day the owner gave (`DAY_SAID`). A sale that is already on by then is left out of a goal's plan.
- Tracking for a parcel not marked as sent becomes sending it, which also needs a yes from someone who may send.
- To try a few asks cheaply: Actions, "Shop helper test", `only` (words split by `|`). Only a full run counts as a pass. Every run needs the owner's yes first (24 December 2026).
- **At a loss, once more.** An answer with no action, no product or "I can't" is asked again once with every part spelled out (`atALoss` in `shopAsk.js`). It costs one longer question, so better `HINTS` come first.
- **Days without a year** are the next one (`nextTime`): only days that have to be ahead, only when more than half a year past, never when the owner typed a year.
- **Store credit makes a card.** `giftcard.balance` is only for a card the owner names. Don't accept a top-up in `askTasks.mjs`: a customer without a card would get nothing.
- **23 December, evening: 1,590 of 1,625 right (97.8%), 5 forbidden** (all "pause the checkout", which also set the announcement bar). Settled in the server, not in words for the AI: pausing keeps to its own message (`readAnswer`), a gift card is left out of a sale on several products, "everything from order 4" is the whole order, "1 to 2" is after lunch, and a person with a stockist's exact name is that stockist (`finishInvoices.ts`).

## Step 12: a working day on each test shop (Test Goods, Test Press, Test Press US, Test Studio)

About 125 requests typed into the live test shops, yes and Undo proven, nothing emailed. What it couldn't do, it can now:

- **Looking, in the owner's browser** (`helper/showPeople.ts`, `showShop.ts`): customers, one order, visitors, reviews, what
  products lack, what is left before the shop can open (`shop.left`, the same checks as the Open button). The AI gets the
  card's title and `rows` back, so a name never goes in either.
- **A gift card shoppers buy** is `giftcard.sell`, a product with `productType: "giftCard"`. A draft called "gift card" becomes
  one by itself (`GIFT` in `shopActions.js`), and a shop has one.
- **Shipping to a place that has a price** is a new price for it (`addPlaces` in `finishDelivery.ts`), not a refusal.
- **Bookings:** a deposit, a missed-visit fee, a pack and a first-visit price belong to a service (`moneyRules` in
  `shopDo/bookings.js`). "Take a $20 deposit" used to become the whole price up front: give each money rule its own field, or
  the AI uses the nearest one. `booking.block` takes `every`; someone new can start on their own hours.
- **People by name:** clients brought over from an old shop are found in `customerNotes` (`kept` in `shopDo/people.js`).
- **Text reminders** only open their page: each text is billed, so the switch is the owner's.
