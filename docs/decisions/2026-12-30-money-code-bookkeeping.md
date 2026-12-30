# Money code clean-up, part two: Bookkeeping (30 December 2026)

Part one is `2026-12-30-money-code.md`. Same way of working: a wrong figure first, then the fix and its test.

- **What each tax was charged on** (`admin/stockroom/taxOffices.ts` `taxedMoney`). A sale with two rates in it used to count
  its whole price at both. Each tax line now keeps its own share, worked out from the rate, and the shares add up to the sale.
  Rates the owner named in their own words go to the right office through the saved rate and place (`taxWhy`).
- **Delivery is a sale too.** Line 101, the Quick Method and the small supplier limit include the delivery customers paid,
  and a refund takes it back.
- **Late changes carry once.** `carriedInto` moves what changed since filing, minus what a later return already took. Only the
  earliest return still open shows it.
- **Memberships, tickets and rentals** are one table (`OTHER_SALES` in `serviceSales.ts`), so income, the return, the year
  report and Overview read the same list. The server's `payments` op for each gives amounts, tax and dates, never names.
- **Past sales stay in the books when a way of selling is switched off.** The ops the books read answer whether the switch
  is on or off (`payments`; for gifts and packs of visits, `list` and `packs` asked with `books: true`).
- **A ticket or rental refund counts on the day the money went back**, as its own line below zero with its share of the tax,
  like website refunds. The period of the sale never changes after it was reported.
- **One way to round.** Money pages use `roundCents` and `toCents` from the stockroom; a test fails on a private copy.
- **Still open:** tax on stockroom invoices is not in the return. The books don't know where that customer is, so it needs a
  decision first.

## Corrections to the first round (#1843)

- A shop that closes and comes back still pays running costs for the days it was open before closing. The closed days are
  kept in `stoppedTimes`, like days paused for not paying (`services/billing/runningCost.js`).
- An order priced again after its discount ended forgets what that discount took off each line.
- The checkout page shares a capped buy-some-get-some saving between paper and digital goods exactly like the server.

## In the stockroom

- Correcting a sale's copies or price moves its payment by the same share, and running totals stay in whole cents.
- A restore from the Google Sheet keeps everything only this device knows (tax paid, rates, address), not just gifts and
  money an artist holds (`apps/stockroom/src/lib/restored-sale.js`).
