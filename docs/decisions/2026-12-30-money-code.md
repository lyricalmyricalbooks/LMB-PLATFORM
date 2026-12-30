# Money code clean-up, part one (30 December 2026)

Julian asked to improve Colophon's money code. No new features: each change below started as a wrong figure someone could
get, proven with a test first. Bookkeeping's sales tax figures follow in part two.

## What a shop pays Colophon (`services/billing`, `services/texts`, `control-room`)
- A second or reopened shop is taxed from its first bill.
- A shop that comes back never pays running costs for the time it was closed or for its old trial.
- Texts sent in the free trial stay free when the trial ends partway through a month.
- The control room counts a shop on a break at the small fee, takes refunds off "Paid so far", and keeps US and Canadian
  dollars apart on Might leave.

## The shop (`apps/shop`)
- **Desk checkout.** A discount at the desk lowers the price and its tax, and add-ons are taxed at the shop's own rate, which
  the page asks the server for (`deskTax`). The sale's record carries the discount, so its parts add up to what was taken.
- **Offers that stop at a set number of items** share the discount only over the items they covered.
- **Changing or refunding an order** uses the discount saved on each line at checkout (`discountCents`). Orders placed before
  this keep the older split by value.
- **Orders charged in another currency** are read through the order's own `exchangeRate`. No second copy of the charged total
  is stored: readers work it out with `chargedOf`.

## The stockroom (`apps/stockroom`)
- A hand sale in another currency records every copy, not one.
- A gift at a named fair ("Comp/Gift · Fall Fair") is a gift: no revenue, and undo takes nothing back.
- Restoring from the Google Sheet keeps tips, artist-held money and who made the sale (`src/lib/restored-sale.js`).
- A partial refund on a trade order comes off by its share when it was paid in another currency (`partialRefundHome`).
- Private cent-rounding copies are gone: `toCents` (`src/lib/cents.js`) is the one rule, right on half cents and refunds.

## Not changed
Rows already saved wrong (foreign hand sales, fair gifts with a price) stay as they are: changing a shop's past records is the
owner's choice.
