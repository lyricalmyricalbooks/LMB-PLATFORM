# Tax on till and fair sales (Jan 1, 2027)

Julian chose to count it. Before, every return showed those sales with no tax.

- **One rule, `stockroom/inPersonTax.ts`.** `inPersonRule` reads the owner's own in-person rate (Tax centre `settings.inPersonTax`), else
  the Sales tax answers at the shop's address. `saleTaxOf` gives one sale its tax. Only the `fairs` channel: a stockist sends its own
  tax, "Direct" sales say nothing about tax, and a sale in another currency was likely abroad. Each of those is a line under the return.
- **Books at 5%.** With a rate for a kind of product, each item needs to be known: `moneyRecords.ts readItemTax` matches stockroom items
  to website products (`systemStatus/inventoryLink`). Products are read only for such a shop. An item with no match counts at the full rate
  and the return says so. The accountant gets the kinds from `reportsForBookkeeper`.
- **A return keeps the rule it was sent with** (`salesTaxReturns[key].inPersonTax`, null for none). Never work a sent return out with
  today's rule: the change would land on the next return by itself. One sent without this tax says about how much (`missedInPersonCents`).
- **Rounded once a day for each rate** (`inPersonParts` in `@stockroom/bookkeeping-days.js`), so the year file and the return agree.
- **Cash:** prices with tax in them are already whole in the ledger, so `taxPosition.heldCents` leaves that tax out (`taxInsideCents`).
- Not done: the profit pages and income tax lines still count the tax inside those prices as sales. Till-only items have no dated rows, so
  no return can hold them.
