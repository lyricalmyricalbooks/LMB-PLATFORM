# Products at the bookings desk

Check out on a booking read product fields that products don't have (`price`, `stock`), so its list was always empty. It
now sells the shop's real products, with their tax and their stock.

- `src/shared/deskProducts.ts` is the one list for the dialog and `deskCheckout` (`functions/bookings.js`): published
  products with a price, one row a size, at the sale price when a sale is on. Drafts, archived products, Coming soon,
  downloads, gift cards, box sets and things cut to length are left out. The server refuses anything not on it.
- `deskProductTax` adds the shop's sales tax on top, where the shop is, after the products' part of the discount, each
  kind at its own rate. `deskTax` gives the dialog the rates (`products`), and both sides do the same sum.
- Stock goes down in the same transaction as the sale through `inventory.js` (sizes and shared piles included). Selling
  more than are left is refused, and so are copies someone is paying for online (`stockHolds.js`); a product that isn't counted, or sells on when it runs out, never is.
- The order keeps `tax`, `taxLines` and `taxWhy` for the books, and `inventoryDecrementedAt`. Its `paymentMethod` is "At the
  desk", never "Card": any card word there makes a refund look for a website payment that doesn't exist. The note says how
  it was paid, and the refund window can put the copies back.
