# Marketplaces (24 December 2026)

`marketplaceLink.js` is the shop's door to the platform's marketplaces service (`docs/marketplaces.md`); `marketplaceCatalog.js` turns
a product into a listing (what can go, choices, prices with the shop's added percent, details filled in from what the shop knows).

- `look()` runs inside an existing sweep. It reads orders from a little before the last look, so nothing between two looks is missed.
- An order is `orders/EBAY-<their id>`, made once in a transaction with its stock. Sold more than is left still becomes an order
  (it is already paid there): it is flagged instead of refused.
- These orders are the one paid path that isn't ours to refund. `applyOrderRefund` is never called for them.
- Fees go to the books as "eBay fees", one line a month and currency, beside the card fees.
