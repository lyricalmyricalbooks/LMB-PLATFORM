# Designer Connected to Main-App Feature Switches

Date: 2026-12-27  
Branch: `studio/connect-app-features`

## Summary

The Shop Designer (`apps/shop/src/app/admin/studio/*`) now reads and reacts live to the same feature switches as the main admin app and storefront, with a single resolver module: `apps/shop/src/app/admin/studio/studioFeatures.ts`.

## Data Sources (Reactive, No Reload)

`useStudioFeatures()` subscribes to all four main-app data objects:
- `featuresData.watch` (`platform/features`): `off`, `kept`, and `closed` (`Record<string, boolean>`).
- `bookingsData.watchOn` (`platform/features.bookings === true`): kept distinct from `useBookingsOn`, which ORs `bookings || classes`.
- `waysData.watchAllowed` / `waysData.watchChosen` (`platform/features.ways` and `firstWeek/start.ways`).
- `extrasData.watch` (`settings/website`): `extras`, `featuresOff`, `waysClosed`, and `*Live` hints.

## Three-State Model

Every key in `StudioFeatureKey` resolves to:
- `"on"`: enabled for the shop right now (**design-ahead**: does not wait for `*Live` content).
- `"turnOn"`: owner-toggleable Ways to sell or Extra features allowed by the platform and not paused, but not yet switched on in Settings. Hidden from active surfaces; surfaced **only** in quiet discovery spots:
  1. `[data-all-pages-more]` footer at the bottom of `All pages`
  2. `Find anything` results when searched (`Turn on <label>` → opens `Settings › General`)
  3. Header/Footer `Add a piece` (`events`, `classes`, `support`, and `languages`)
- `"off"`: switched off by the platform, or paused/closed (`closed`, `kept`, `waysClosed`). Hidden everywhere in the designer.

`beforeShop` mode suppresses `"turnOn"` shortcuts.

## Key Domain Rules

- **Bookings vs. Classes**:
  - `bookings` unlocks `bookingsPage`, the `Book a time` header/footer piece, `ServiceMenuSection`, `BookingTeamSection`, `BookCallSection`, `BookingHoursSection`, `BookTimeSection`, `bookingsPage`/`bookingsLayout` style groups, and `Bookings page` copy.
  - `classes` alone unlocks `classesPage`, the `Classes` header/footer piece, `Classes page` copy, and `BookTimeSection~photos` ("Classes as large photos").
- **Customer accounts & Pick a set**:
  - `Style › Accounts` stays available whenever platform `accounts === "on"` so owners can switch sign-in back on even when `design.customerAccounts === false`.
  - `accountPage`, `checkoutAccountOffer`, `accountLayout`, and `Customer account` copy hide when `accountsLive` (`accounts === "on" && accountsEnabled(design)`) is false.
  - `setsPage` ("Pick a set") unlocks whenever `discounts === "on" && pickthree === "on"`.
- **Independent built-ins**: Display currency (`currency`) and built-in English/French bilingual mode (`isBilingual(design)`) stay available independently of `countries` and `languages` extras.
- **Non-destructive turn-off**: Saved sections whose feature turns off are never deleted from the draft. `previewDesignWithFeatures()` strips them only from preview snapshots (matching shoppers), while the outline keeps them with a `Feature off` pill (`data-feature-off="true"`) and the inspector shows `[data-studio-feature-off-banner]` with Remove and (for `"turnOn"`) Settings links.
- **Active-page fallback**: If the open page's feature turns off live (or via stale deep link such as `#designer?t=bookingsPage`), Studio redirects cleanly to `heroPage` with a toast notice.

## Gated Designer Surfaces

- `All pages` / `Whole website` (`isTemplateAvailable`) + quiet footer (`turnOnShortcuts`)
- `Add a part` library & layout switcher (`sectionFeatureInfo`, `isSectionDesignAvailable`)
- Header & Footer pieces (`headerPieceState`, `footerPieceState`)
- Regions, Style groups/fields, Text & labels groups/fields (`isRegionAvailable`, `isStyleGroupAvailable`, `isStyleFieldAvailable`, `isCopyGroupAvailable`, `isCopyFieldAvailable`)
- Built-in Product pieces (`isProductPieceAvailable`) and `studioPlaces` (`filterPlace`)
- `Find anything` (`StudioSearch`) & `Ask the Helper` (`siteFacts.ts`, `helperEdits.ts`)
- Storefront preview settings (`previewSettingsWithFeatures`) and sections (`previewDesignWithFeatures`)

## Fixture Parameters & Live Control

In `apps/shop/src/app/admin/studio/fixture/main.tsx`:
- `?audit=1`: enables Bookings, all 6 `WAY_IDS` (allowed + chosen), all 5 extras, and all `*Live` flags with empty `featuresOff`/`closed`/`kept` (so `studio-control-audit.mjs` sees all settings and pages).
- `?bookings`, `?events`, `?classes`, `?support`, `?membership`, `?rentals`, `?sets`: turn on both allowed and chosen (plus `*Live`).
- `?waysAllowed=events,classes,...`: allowed without chosen (`"turnOn"`).
- `?extras=repeats,trade,...`: switch listed extras on.
- `?featuresOff=blog,reviews,...`: platform/website features off.
- `?closed=bookings,events,...`: paused/closed features (`platform.closed[id] = true` and `waysClosed`).
- `?kept=giftcards,...`: features kept for existing records (also added to `off`).
- `window.__studioSetFeatures(patch)`: updates feature state and notifies all live subscribers immediately without reloading.
