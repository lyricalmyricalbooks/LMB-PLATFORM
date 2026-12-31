# Links in the header never run into the search or the bag

Every starter sets the category bar to "beside logo" (`navPlacement: "inline"`), which nothing measured: between a phone and a
small laptop the links ran into the search box, the account and the bag (seen in Wardrobe, Larder and Warehouse, 768 to 1000px).

- `inline` now means beside the logo until the links would touch (`BESIDE_LOGO_BUFFER`, the row's own gaps); then they take
  their own row. `auto` moves sooner (96px of air).
- Layouts that place the links themselves pass `held` (side menu from 1024px, Split, HeaderShapes, links around the logo): never
  measured. The side menu under 1024px is an ordinary bar, so it is measured as `inline`.
- The Shelf's search box counts at its smallest width (`searchBoxRoom`): the box gives way first, then the links move.

To check: open every starter at 768, 834, 900, 960, 1024 and 1280 and look for two header words sharing the same place.
