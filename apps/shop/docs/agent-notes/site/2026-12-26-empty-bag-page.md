# Checkout with nothing in the bag (26 December 2026)

Julian chose "With something to buy": the shop's own header, a heading, a line, a button, then four products.

- `extras/empty-checkout-picks/EmptyCheckout.tsx`, loaded only when the bag is empty. Its look is `.fm-empty*` in
  `styles/page-parts.css`: colours, headings, photo shape and spacing all come from the shop's own design.
- Products are `notFoundPicks` (featured first, in stock, 4). With none, or with the switch off, the words sit in the middle.
- Designer: switch `checkoutEmptyProducts` (on by default), words `coEmpty*`, parts `checkoutEmpty` and
  `checkoutEmptyPicks`. Any key starting `coEmpty` or `checkoutEmpty` turns the preview to this page (`troubleOf`).
- `coEmptyEyebrow` is now the line under the heading. Its key stayed, so a shop's own words are kept.
- Starter check: screen `checkout-empty`.
