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
