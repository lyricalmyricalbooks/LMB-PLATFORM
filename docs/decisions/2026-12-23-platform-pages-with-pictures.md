# The platform's own pages, restyled (23 December 2026)

Last group of the "restyle everything left" plan: your shops, plan & billing, help, status, trust and terms.

- **Round pictures come from one place.** `shared/admin-look/marks.js` holds every line drawing; `mark(name, tone)` gives
  the markup, `picture(name, tone)` an element, `.cp-mark` in `platform-pages.css` the circle. Always beside words that say
  the same thing. Add a drawing there, run `node shared/admin-look/sync.mjs`, never paste a one-off.
- **Colours are tokens only.** `accounts/account.css` had its own greens, peaches and lilacs; they are gone.
- **A figure is a tile, a job is a line.** On Your shops, everything waiting (requests, parcels, low stock) is one apricot
  list. It used to be both a tile and a line.
- **Plan & billing says each thing once.** Plan (mint), the one date that matters now (`nowTile` in `billing.js`: next
  bill, trial days left, paused, open until), and the card. The jump links, the repeated plan and card tiles, the "Next
  bill" line over the invoices and a "How you pay" with nothing to choose are gone.
- **Long reads use the width.** Terms put each part's name on the left and its words on the right; trust lists the
  companies in columns. The front page and the sign-up steps kept their layout: they were already in this look.
