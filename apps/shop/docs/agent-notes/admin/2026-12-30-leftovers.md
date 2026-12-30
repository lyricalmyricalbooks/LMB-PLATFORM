# Design leftovers cleared (30 December 2026)

- Product editor: "On this page" and "Still to fill in" are one card (`EditorJumpList.tsx`). Each publish check sits under
  its part (`partOfCheck`); a finished check is said by the part's tick and shows only on phones, where the parts are
  hidden. Nothing else on the page moved. Don't add a second checklist card: add to `checklist` / `goodToAdd`.
- Settings › Shipping has the settings column like every settings page. This ends the 5 December "no settings column"
  choice. Its wide tile drops its drawing when the column leaves it under 560px (`shippingOverview.css`).
- Card payment warnings (own-account shops) no longer say "key". The field labels in Settings › Payments still match
  Stripe's own words.
- Platform pages: small print uses the page's type, not the typewriter face (`shared/admin-look/platform-pages.css`).
- Control room lines under a title end with a full stop (`sentence` in `control-room/app.js`).
- Plan & billing: before the first count, the two usage lines are left out rather than each saying "Pending".

On narrow screens (under 1024px) Shipping leaves the settings row out, so the page keeps one tab row (page budget).
