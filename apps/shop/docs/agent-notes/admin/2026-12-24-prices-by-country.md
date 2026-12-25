# Prices by country (24 December 2026)

Approved picture: https://claude.ai/artifact/JmeAMPcXeqkvqzLHePesKN. An extra feature (`extras.countries`), off until switched on.

- **One rule for page, bag and charge:** `src/shared/countryPrices.ts`. `priceBookFor` rewrites a product's prices (still in
  home money, four decimals, marked `pricedFor`) so everything downstream keeps working in home money and the converted
  figure lands on the price the owner set. The storefront calls it in `useSiteData`, the server in `priceOrder` › `getBook`.
- **Saved** in public `settings/website` `countryPrices.<CODE>` `{ on, percent, ending, own }`, written only by
  `adminApi.setCountryPrice`; `updateSettings` drops the field. `own` is keyed `bookId` or `bookId:variantId`.
- **It follows the currency, not the address:** anyone shopping in US dollars gets the US dollar prices.
- Gift cards and pay-what-you-want keep their amounts. Sold by weight or length takes the percentage only.
  Shipping has no country price: it converts at the day's rate. Payment links stay at home prices.
- **Checkout currencies** are CAD, USD, EUR, GBP, AUD (`paymentGuards.CHECKOUT_CURRENCIES`). Pounds and Australian dollars were
  shown before this but refused at checkout. Yen is no longer shown. `chargeRate` throws rather than charge 1:1.
- "Reaches you" takes off Stripe's currency conversion fee only (2% Canadian shops, 1% US ones, stripe.com 24 December 2026).
