# Prices first on a profile, and a shorter pickup form

Julian picked both from before and after pictures (29 December).

- **A profile you have leads with its prices** (`ShipProfilePage`): prices, then name, products and the whole order. A new profile keeps name, products, prices, because that is the order it is made in. The cards are drawn in that order, not moved by CSS, so the keyboard and screen readers follow it.
- **A pickup spot keeps only its name, fee and address open.** Hours, instructions, when it's ready and who can choose it are in a `FoldSection`. It starts open when the spot already has any of them. The words we put in a spot made for the owner (`PICKUP_WORDS` in `pickupHome.ts`) don't count. This form is the same on the older shipping pages.
- A `FoldSection` directly in a card's `rp-stack` gets the fields' grey ground (`foldSection.css`).
