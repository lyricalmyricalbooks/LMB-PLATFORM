# Shipping page redesign (5 December 2026, Julian's handoff frames 1a-1f)

- Tabs: Overview (`shipping/ShippingOverview.tsx`), Profiles (`ShippingProfilesWorkspace.tsx`), Carrier & labels
  (`CarrierSettings.tsx`, `ShippoConnectCard.tsx`), Pickup & local delivery, Returns. On a laptop the tabs stay links in
  the settings column (Calmer Admin); on a phone they are a tab row.
- Overview issues come from `summarizeShipping` + carrier issues; Fix opens the profile, else the issue's tab.
- One rate is edited in `RateEditor.tsx` (draft only; `normalizeRate`, `ratePreview` in `profilesWorkspace.ts` price the
  preview through the real `quoteShipping`). Zones are added and edited on `ZonePage` in place of the workspace.
- Region lists (Shopify-style) live in `src/shared/postalRegion.ts` `REGION_LISTS` with each country's own noun
  (`regionNoun`). Checkout shows a drop-down for every listed country; the field is required only for CA and US.
  Run `pnpm run build:shared` after changing them.
- The old unreachable zone/rate editor in ShopSettings was deleted; its features live in RateEditor and the profile
  fields row (free over, packing fee, default weight).
