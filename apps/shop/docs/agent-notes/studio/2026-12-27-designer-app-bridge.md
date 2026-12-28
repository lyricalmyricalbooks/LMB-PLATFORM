# Shop Designer ↔ Main App Bridge (Phase 2)

Date: 2026-12-27
Branch: `studio/designer-app-bridge`

## What changed

All six Phase-2 improvements connecting the Shop Designer (Studio) and the main admin app:

1. **Round-trip `"Back to designer"` return bar + section deep-linking**:
   - `studioLocation.ts`: added optional `sectionId` (`s` query param, validated with `/^[\w-]{1,120}$/`).
   - `Dashboard.tsx`: added `fromDesigner` state mirroring `fromSetup`, `openAdminFromDesigner(place, ret)`, `returnToDesigner()` (checks dirty settings before navigating), and `#anchor` handling in `openFromHelper` via `jumpWhenShown`.
   - `StudioEditor.tsx`: restores `initialLocation?.sectionId` on mount and passes `currentStudioReturn()` to `onOpenAdmin`.

2. **`"Design this page"` links on 16 main-app feature screens**:
   - Added `studioBridge.ts` (`StudioReturn`, `openInDesigner`, `FeatureBridgeId`, `WebsiteVisibility`, `websiteVisibility`) importing only `footerNavigation` and `studioLocation` (never `api.ts`).
   - Core 6 (`Bookings`, `Events`, `Classes`, `Giving`, `Members`, `Rentals`): `"Design this page"` inside `<MoreMenu>`.
   - Secondary 10 (`Discounts`, `CollectionsPage` list & detail, `FiltersPage`, `GiftCards`, `TradeAccounts` via `<MoreMenu>`; `ReviewsModeration`, `RepeatDeliveries`, `PointsPage`, `LanguagesPage`, `CountriesPage` via single `<SecondaryButton>` in `<PageActions>`). All stay within `page-budget-check.mjs` (`buttons <= 1`).

3. **Feature page readiness strip & section manage links inside the designer**:
   - `StudioEditor.tsx` renders `[data-studio-feature-bar]` above `<StudioStructure>` using `featurePageLink(features, template.id)`.
   - `StudioInspector.tsx` renders `[data-studio-manage-link]` on active feature sections using `sectionAdminLink(features, selected.type, selected.settings)`.

4. **Inline `"Turn on"` + anchored Settings links**:
   - `studioFeatures.ts`: `TurnOnShortcut` carries `settingsAnchor` and `settingsPage` (`general#gs-ways` / `general#gs-extras`).
   - `StudioAllPages`, `StudioHeaderPart`, `StudioFooterPart`, and `StudioInspector` `featureOff` banner offer inline `"Turn on"` chips/buttons wired to `turnOnFeature` in `StudioEditor.tsx` (calling `adminApi.updateFirstWeek` + `WAYS_CHANGED_EVENT`, or `adminApi.setExtraFeature`), plus anchored links to `general#gs-social` and `general#gs-identity`.

5. **Real live shop data in preview + expanded live settings sync**:
   - `designerFeatureData.ts` lazily fetches public `eventsInfo`, `classTimetable`, `givingInfo`, `membershipInfo`, `rentalsInfo`, and `adminApi.getDiscounts()` for `setsPage` when live.
   - `bookTimePreview.ts` exposes `previewFeatureData` and `subscribePreviewFeature` (built on `subscribePreview` so `previewSubscribe.test.ts` stays green).
   - `eventsAsk`, `classesAsk`, `supportAsk`, `membershipAsk`, `rentalsAsk`, and `SetsPage` prefer live preview payloads and fall back gracefully to samples.
   - `EventsPage`, `ClassesPage`, `SupportPage`, `MembershipPage`, and `RentalsPage` subscribe via `subscribePreviewFeature`; `SetsPage` recomputes on `settings?.previewSets`.
   - `LIVE_SETTINGS_FIELDS` in `studioFeatures.ts` expanded to sync `social`, `contactEmail`, `storeName`, `policies`, `payments`, `welcomeOffer`, `collections`, `shopFilters`, `checkoutQuestions`, `appBlocks`, `languages`, `countries`, `currencies`, `referrals`, `linkPage`, and `accountChoices`.

6. **Bottom `<WebsiteVisibilityBar>` on the 6 core feature pages**:
   - `WebsiteVisibilityBar.tsx` + token-only `websiteVisibility.css` (all `--rp-*` tokens, responsive at `390px`) rendered at the bottom of `Bookings`, `Events`, `Classes`, `Giving`, `Members`, and `Rentals`.

## Additional fix discovered during execution

- Fixed undefined CSS token references (`--rp-surface-subtle`, `--rp-surface-hover`, `--rp-warn`, `--rp-ok`, `--rp-accent`) in `studio.css` lines 2033–2180 (including 3 lines from Phase 1), replacing them with defined tokens present across all Riso Press and Colophon Day/Night themes (`--rp-surface-sunken`, `--rp-primary-tint`, `--rp-warning`, `--rp-success`, `--rp-focus`).
