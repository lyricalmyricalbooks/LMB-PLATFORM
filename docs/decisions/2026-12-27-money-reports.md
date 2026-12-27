# One ledger for Stockroom and the shop admin

An expense saved as text used to change the type of a running total. Reports also read the same record with different rules for exchange rates, voids and settlement dates. We now value each row before summing it. Opening or exporting a report leaves saved invoices, payouts and expense amounts alone.

## Which amount belongs where

- Stockroom stores major currency units. The ledger keeps the original amount and currency beside the value in the reporting currency. The shared cents helpers round to whole cents at the reporting boundary. A reversal cancels its original charge.
- The Tax Centre ledger keeps voided sales visible for the audit trail. Operating totals count completed sales, shipping and tips. Shipping and tips do not add transactions. Gifts, non-cash adjustments and author transfers stay separate.
- Cash flow and quarterly summaries use the ledger rows for their period. Settlements move cash on the payment date. The annual profit report includes sales earned while the artist still holds the proceeds and deducts royalties earned. A transfer is never additional revenue.
- A stored expense value of zero is valid. A missing conversion is flagged and contributes zero until priced. A dated rate takes precedence over a current estimate for an unstamped sale. A book's production cost and accrued share use its saved reporting rate when no single transaction date applies.
- The order bookkeeping file records refunds on the dates money was returned. It allocates sales and tax from cumulative refunds before selecting a month or year so partial refunds do not reverse the same cent twice.

## Where to verify changes

Stockroom's tax-centre-totals tests compare signed CSV values, monthly bars and annual profit to an independent calculation in cents. The shop's bookkeeping, service sales, year report, income tax and sales tax tests cover order and receipt details. Keep these checks together when changing valuation or eligibility.
