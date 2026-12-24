# Extra features: shops switch on only what they want (24 December 2026)

Julian: "i want these features to be optional for shops, they can use it if they want basically".

- The list is `EXTRA_FEATURES` in `src/shared/extraFeatures.ts`, shown by `admin/ExtraFeaturesCard.tsx` in Settings › Your
  shop › What you offer (`gs-extras`). A new feature that adds a page gets a line there and starts **off**.
- The choice is saved as `extras.<id>` in `settings/website`, only through `adminApi.setExtraFeature` (`updateSettings` drops
  `extras`, so an older open Settings page can't undo a switch). `extraChoice` is true, false or null (never chosen).
- **Off hides, it never deletes.** The page leaves the menu (`useExtrasShown`), the product editor and the website stop offering
  it, and the server refuses it: `priceOrder` for a new repeat, `loadStockist` and `takesAsks` for trade.
- **Off never strands money.** Repeats already running go on, and their page stays in the menu while any is active or paused.
- Trade accounts existed before the switch, so a shop that never chose keeps trade prices for the accounts it has; only an
  explicit off stops them.
