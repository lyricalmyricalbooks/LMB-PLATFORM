# Running the whole platform from the control room (26 December 2026)

Julian, 26 December: "continue making the control room more robust with more features so I can actually run an entire
platform from it." Going through what running a platform takes, day to day, showed what still meant leaving the control
room for Stripe, a calendar or a spreadsheet. Built in rounds, each its own pull request.

## Round one: a shop's bill, and what is coming up

- **Look after its bill** (a shop's Money tab, `control-room/billCare.js`, `services/billing/shopFavours.js`): a longer
  free trial (up to 90 days ahead), up to 12 free months, money back on a paid bill, and keeping a plan its owner
  cancelled and thought better of. Billing does the work; the control room only checks who is asking and writes it down.
  - Free months are the same credit "Refer a shop" gives, so there is one kind of credit and one place that settles it.
    They take off the monthly fee, never what the shop costs to run.
  - Money back is a Stripe credit note, not a bare refund, so the tax on the bill goes back in step and the sales tax
    report stays right. It asks once more first, naming the amount: it can't be undone.
  - Each one sends the shop's owner a short email (`trial-longer`, `free-months`, `money-back`) and lands in the shop's
    story and in Activity. Stripe's own credit note email is off, so nobody hears it twice.
- **Coming up** (Today, `control-room/ahead.js`): three months ahead, read from what the platform already keeps, so
  nothing new has to be filled in. Only your own dates are stored (`platformState/own-dates`). One comes to Today's list
  on its day; Done moves a repeating one to its next turn. Bills of one day are one line, because they go out by themselves.

## Round two: reports about a shop, and disputes

- **Report a shop** (`/report/` in English and French, linked at the foot of every public page) and **Inbox › Reports**
  (`control-room/reports.js`). The terms already promised that every report is looked at, that the shop hears about it and
  that both sides are told; until now that was an address in the terms and nothing kept count.
  - Nobody signs in to report. A hidden box catches machines, one network can send 20 an hour, one address 5 a day, and the
    thank-you never repeats what was typed, so the form can't be used to send words to a stranger.
  - The shop is told what was said, not by whom. For copied work the name is passed on by hand, as the terms say.
  - Closing a report never closes the shop. That stays on the shop's own page, with its own question.
  - Who reported is forgotten a year after the report is closed. What was decided stays, for "reported again and again".
- **Money › Disputes** (`control-room/disputes.js`): one line for each payment a shopper's bank took back, written by the
  payment service as it passes Stripe's news on. The shop answers its bank itself, from the order; the control room sees
  the days left, nudges the owner and flags a shop with three or more in 90 days and more than about 0.75% of its orders.
  - Found on the way: Stripe's dispute events were missing from the list the opening checklist says to tick
    (`launch.js` CONNECT_EVENTS), so no shop would have heard from its bank either. The three are on it now, and have to be
    ticked in Stripe by hand.

## Round three: ideas, answer times and planned work

- **Inbox › Ideas** (`control-room/ideas.js`, `shopIdeas/<id>`): a question that is really a wish is counted from its own menu. One shop counts once. Telling everyone answers the question they asked, or starts a conversation, in their language, and marks each shop as it goes, so sending again reaches only those who were missed.
- **How fast you answer** (`services/support/speed.js`): the middle wait for a first answer over 30 days, in the line at the top of Questions. The middle, not the average, so one slow holiday doesn't hide thirty quick answers.
- **Planned work** (`control-room/plannedWork.js`, Behind the scenes › Emergency): on the public status page from the moment it is saved, in English and French, and gone by itself when it is over. Emails give the time in each shop's own time zone. Calling it off writes to the shops that were told.

## Round four: Colophon's own books

- **Money › Books** (`control-room/books.js`, `ownCosts/<id>`): the platform's own year, in, out and left. What can be read is read (paid bills, Stripe's fees, campaign spend); the rest is typed once, and a cost that comes back counts itself.
  - Money in is counted on the day a bill was paid, without its sales tax and less what was sent back. Tax collected is said beside the figure, because it isn't Colophon's to keep.
  - Costs are typed in the home currency, as they left the bank. Bills in US dollars are shown on their own: nothing is converted by guess.
  - It is not the same as Money › This month, which says what the plans leave after running costs. Google's bill is typed in, because the running costs passed on to shops are measured, not what Google charged.
  - Download as a spreadsheet gives every line. A yearly cost shows on Coming up before it renews.
