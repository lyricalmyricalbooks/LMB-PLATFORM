# Pick any three (improvements plan item 41)

- The offer is an automatic discount of type `set`: `buyQuantity` (2 to 5), `value` (the set's price), `selectedProducts` (the shelf), `title`.
- The price rule is `src/shared/pickSet.ts`, used by checkout's server code and by the shop. Only the lowest-priced editions count; add-ons, gift cards,
  pay-what-you-want and sold-by-amount products never do; a set never raises a price. The best single automatic offer wins.
- Shopper side: `/sets` (`SetsPage.tsx`, `pickSets.ts`, `setsStyle.ts`), a line on the product page (`PickSetLine.tsx`) and in the bag (`bagSet`). None of them sends a price.
- `settings/website.setsLive` is only a hint for showing links. `adminApi.tellShopAboutSets` rewrites it after a discount is saved, changed or deleted.
- Admin: Marketing › Discounts › New discount › Pick any three (`SetOfferForm.tsx`).
- Studio's preview shows a sample set made from the shop's own products.
