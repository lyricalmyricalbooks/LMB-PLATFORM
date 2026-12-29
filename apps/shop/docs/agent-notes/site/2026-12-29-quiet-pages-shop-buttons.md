# Quiet pages use the shop's own buttons (29 December 2026)

- `softPagesStyle.ts` › `pickKit("quiet")`: buttons and fields take `--btn-radius` (square when the design sets none) and
  headings take `--rp-heading-weight`. Letters are spaced out only when Button uppercase is on. Cards stay square. "soft"
  and "open" are unchanged. Checkout's fields do the same unless `checkoutInputRadius` is set (`checkoutSlipStyle.ts`).
- `sampleShipping(books, words)`: a sample shop's bag counts to the amount its own words promise ("free over $80",
  "offerte dès 80 $"), else about twice a typical product. A starter that changes its bar needs nothing else changed.
- A design is laid over Riso Noir, whose `checkoutInputRadius: 0` used to stay. `checkoutCorners` (`starterMaker.ts`) now sets it
  for starters with round buttons (Larder, Ritual, Workshop, Toolroom, Residence: a new release each).
