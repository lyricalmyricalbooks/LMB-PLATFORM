# One product and one order lead to the designer (29 December 2026)

Follows `2026-12-28-connected-both-ways.md`; the list is still `admin/connections.ts`.

- `productOnWebsite(book)` and `orderOnWebsite(order)` are the lines of the small "On your website" card (`WebsiteLinks`,
  `compact`) in the product editor and on an order. A product lists only what it shows: choices, a description, a sale label,
  a countdown. Drafts, imported orders and marketplace orders have no card. It replaced the menu's "Design this page".
- Unsaved product changes: the card asks to save first, since the designer reads the saved product.
- `StudioLocation.after` (`p=paid`) opens the checkout page as it looks after paying.
- Designer to admin: on a product's page Parts starts with that product and "Open this book", and the price and description
  settings open that product too (`forProduct`, the `one` words of a connection). Order pages lead to Orders.
- A product opened that way says "Back to designer" where "Books" was, and Close goes there too (`backLabel`, `bookFromDesigner`).

Checked by `scripts/designer-links-check.mjs`. `admin-fixture.html?designer=1` shares its products between both sides.
