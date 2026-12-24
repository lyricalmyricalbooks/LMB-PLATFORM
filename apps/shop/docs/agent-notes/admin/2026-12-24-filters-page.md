# Products › Filters and details from an old shop (24 December 2026)

- `FiltersPage.tsx` uses the shop page's own rules (`features/site/catalogFilters.ts`), so it lists exactly what shoppers get.
  `adminApi.saveShopFilters` is the only writer of `settings/website.shopFilters`; `updateSettings` drops that field so an older
  settings form can't put it back. `turnOnShopFilters` flips the designer's own switch, live and in the draft
  (`saveDesignSwitch`, shared with customer accounts).
- See it on made-up data: `/admin-fixture.html?page=filters`, with `&busy=1` for clothes and `&filters=off` for the off state.
- **Details from an import** (`movedDetails.ts`): `readProductExport` puts `details` on each product from the file's own detail
  columns (detail fields, attributes, materials, custom fields). Links, ids, long text and yes/no answers are left out.
  `planShopMove` keeps them for new products only, and only in shops that keep choices (not a books shop).
- `placeDetails` runs just before a product is made: names the product's kind knows fill its ready-made details, the rest stay
  as the shop's own under the old name. If the lists can't load, the old words come over as they are.
- `KindDetailsCard` shows those own details ("From your old shop") and lets the owner remove a value; `withKindFacets` keeps them
  when a product is saved. When the owner picks a kind later, one with a matching name moves into its ready-made box.
