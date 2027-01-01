# Storefront extras in their own folders: the background

Moved here word for word from `src/app/features/site/CLAUDE.md` on 1 January 2027. That guide keeps the rules.

**New storefront extras live in one folder (25 October 2026).** A line, button or box a Studio switch turns on goes in
`features/site/extras/<name>/`: its component, its tests and a `feature.ts` (`StorefrontFeature`, `extras/featureKit.ts`) listing its
Style controls (group, `after`, sub-section), Text & labels words and click-to-edit regions. `extras/registry.ts` collects every folder
(`import.meta.glob`), and STYLE_GROUPS, STYLE_SUBSECTIONS, COPY_SCHEMA and REGION_GROUPS add them, so a new extra edits none of those
lists by hand. feature.ts holds data only (shopper code reads it). `extras/featureKit.test.ts` checks every folder. Move an older extra
into a folder when you next change it. Moved so far: `pdp-payment-icons`, `pdp-tax-note`, `footer-back-to-top`,
`cart-tab-reminder` (26 October 2026), `pdp-in-bag`, `pdp-free-shipping`, `pdp-ship-by`, `pdp-ask-question`,
`pdp-sale-countdown`, `footer-currency`, `pdp-release-countdown` (27 October 2026); each move left the four lists identical
apart from the order of `files`. Folders apply in name order, except that a folder whose anchor (`after`, `subsectionAfter`, copy or
regions `after`) names a key or id another folder adds applies after that folder (`orderFeatures` in featureKit.ts; `pdp-free-shipping` anchors on
`pdp-release-countdown`'s keys); a missing anchor, or two folders anchored on each other, throws.
