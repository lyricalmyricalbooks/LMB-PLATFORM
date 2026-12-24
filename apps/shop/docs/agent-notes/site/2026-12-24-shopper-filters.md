# Shopper filters (24 December 2026)

The shop page's filters: folding groups with counts, grouped colour dots, a price slider, one pill per pick.

- **Rules:** `catalogFilters.ts` (pure) decides the rows, counts and matches; `colourGroups.ts` puts a shade under one of 15
  colours; `FilterGroups.tsx` draws the groups; `CatalogControls.tsx` holds them. All in the browser on products already
  loaded, so filters cost a shop nothing to run.
- **Rows fill themselves** from choices (`size`, `colour`...), any other choice or detail (`d-<slug>`), `author` and `format`
  for books, `brand`, and `price`. A group with one value isn't offered.
- **Counts** are what picking that value would show with the other groups' picks kept. A sold-out size or colour doesn't
  count, and Size and Colour must match in the same version.
- **Layouts** `catalogFilterLayout`: `beside` (default), `drawer`, `button`, `open`. A phone always gets the sheet from below.
  Beside takes one column from a grid of four or more while open.
- **Address:** picks are repeated `f.<key>=<value>` params, on unless `catalogStateInUrl` is `false`. Never written in the editor preview.
- **The owner's changes** are `settings/website.shopFilters` = `{ order, shown, names, colours }`, always read through
  `shopFilterSettings()`. Only what differs from the products is stored.
- Words are in Text & labels (`filter*`, `filterColour_*`) with French twins. A name the owner types wins over them.
