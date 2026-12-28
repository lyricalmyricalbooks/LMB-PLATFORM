# Stored values and the shop's own currency (28 December 2026)

- Names ending in `CAD` (`baseAmount`'s older notes, `merchCAD`, `cadRateFor`, `totalCad`) mean **the shop's own currency**
  (`HOME_CURRENCY`), except `cadRate`, `amountCAD` and the Google Sheet's CAD column, which really are Canadian dollars.
- Anything that saves a `baseAmount` also saves `baseCurrency`. With no rate it saves `baseAmount: null, fxMissing: true`;
  `healExpenseRates` fills it in online. Never 1 for 1.
- A cost with no `baseCurrency` was valued in CAD by older versions. In a US-dollar shop `expenseValue` reads such a cost,
  when it was paid in US dollars, at what was paid.
- Delivery money on a sale is CAD unless the row says `shippingCurrency`; website orders in a US-dollar shop say so.
- `withHomeCurrency` turns a leftover CAD/USD Tax Centre setting into the shop's own currency on load, as the admin does.
- A sale in the ledger is found by `saleKey` (its `sheetsId`), because an order number is free text and can repeat.
