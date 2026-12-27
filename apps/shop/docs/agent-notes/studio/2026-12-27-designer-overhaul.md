# Designer overhaul: interactions, visual polish, dark mode, accessibility, and mobile (2026-12-27)

## Summary
- **Reliable canvas interactions & state**
  - `previewBridge.ts`: Added shared `headerClear(rect)` clamping so floating bars clear sticky/fixed headers; forwarded the full `shortcuts.ts` key set (`Ctrl/Cmd+K/S/Z/Y/D`, `Alt+ArrowLeft/Up/Down`, `Escape` unless `photoSel` is open, `Delete`/`Backspace` off controls, `[`, `]`, `1`, `2`, `3`, `?`, `a`, `e`, `w`, and `g` sequences within 1.2s) while respecting inline editing, overlays, and inputs.
  - `canvasBridge.ts` & `gridBridge.ts`: Replaced legacy blue handles with Colophon ink handles + double halo; `gridBridge.ts` posts `GRID_PLACE` before `TEXT_EDIT_END` so dropped blocks do not flash back.
  - `photoBridge.ts`: Added `canFocus(n)` detection; double-clicking a cover photo opens focal-point framing (falling back to `PHOTO_REPLACE` for non-cover images).
  - `StudioPageMenu.tsx`: Width-aware left/right side-list placement (`sideWidthFor`), vertical/horizontal viewport clamping with scrolling (`clampSideIntoView`), pointer toggle to close open submenus, and `SubRow` TypeScript narrowing.
  - `StudioColour.tsx`: Ref-tracked `latest` `onChange` so unmount flushes call the latest callback.
  - `StudioFooterPart.tsx`: Added plain fallback message when `WAITING[key]` has no custom entry.
  - `StudioHelper.tsx`: Awaits `onPublish` inside `try/catch` and marks waiting edits `"kept"` only on `"done"` or `"look"`.
  - `designDiff.ts`: Unknown `page:<slug>` surface labels read `<Humanised> page`.
  - `studioPlaces.ts`, `StudioSearch.tsx`, `StudioAllPages.tsx`, `StudioEditor.tsx`: Filtered shop-only places/actions and guarded `runAction` in `beforeShop` mode; unified `keyHandlerRef`, block-aware shortcuts, named Undo labels, Duplicate highlight/scroll, dead `PHOTO_REPLACE` branch cleanup, overlay cleanup on rail/panel transitions, and `AllPagesButton` narrow close.
- **Visual polish, Colophon consolidation & Dark mode**
  - Consolidated scattered Colophon blocks in `studio.css` into one `:root[data-admin-look="colophon"] .studio-editor` block at the end of the file (per `studio/CLAUDE.md:60`).
  - Fixed 1:1 contrast on `.studio-history-filter button[aria-pressed="true"]` (`--rp-on-primary`), deleted nuclear `.studio-inspector button:not(...) { color: var(--rp-text) !important }`, aligned `.studio-structure-part` padding (`4px 12px`), widened All pages search (`280px` in whole view), rounded All pages search input into a pill, removed `220px` cap on `.studio-checkout-side select`, exempted `.studio-editor` from `.admin-light` overrides in `adminCompat.css`, switched `.bg-red-600` to pure `var(--rp-on-danger)`, and updated `studioHelper.css` (`--rp-primary` active + `--studio-wb-h` offset via `data-workbench`).
  - Modernized controls with Day/Night tokens: `.studio-group`/`.studio-group-toggle`, `.studio-icon-btn`, `.studio-btn-danger`, `.studio-inline-alert`, `.studio-color-field`/`.studio-color-swatch`/`.studio-color-hex`, `.studio-image-style*`, `.studio-toggle`/`.studio-toggle-thumb`, `.studio-spacing-card` with box-model diagram, `.studio-words-search` with clear button, `.studio-status-dot`, `.studio-toast`, shimmer loading skeleton (`.studio-preview-loading-card`/`-bar`, `.studio-look-shot[data-waiting]`, `.studio-shot-status`), and subtle scroll shadows on `.studio-find-scroll` and `.studio-sheet-body`.
  - Renamed `StudioPages.tsx`'s `.studio-page-photo` to `.studio-page-share-photo` and aliased it in `settingTopics.css` to remove collision with `StudioPagePart.tsx`.
  - Added `readableOn()` contrast helper and dark scrim in `sectionThumbs.tsx`.
- **Accessibility, tablet & phone**
  - Added explicit `aria-label` attributes to `StudioTopBar.tsx` nav and Find buttons so icon-only tablet bars (`<= 920px`) remain labeled.
  - Updated `StudioTopBar` tablet grid (`minmax(0, 1fr) auto minmax(0, 1fr)`) and kept `.studio-status[data-studio-status="error"]` visible on `<= 920px`.
  - Added interactive `.studio-sheet-handle` (tap toggles `half`/`tall`, swipe gestures adjust/dismiss) with safe-area padding, `44px` close target, and short-viewport canvas `min-height: 120px` when `[data-panel]` is open.
  - Added `useId()` label/input wiring in `ThemeEditorExtensions.tsx` and `StudioPickers.tsx`, focus traps on `StudioAllPages.tsx` (when `!lookOpen`) and `StudioPlan.tsx`, Arrow/Home/End/Escape nav in `StudioOutline.tsx` row menus, removed invalid `role="link"` in `StudioBreadcrumb.tsx` and hardcoded `aria-expanded={false}` in `StudioMoreChoices.tsx`, hid desktop phone tip in `StudioTour.tsx` on narrow screens, and unified `:focus-visible` + `>= 44px` coarse-pointer targets.

## Verification
- `pnpm run typecheck` (0 errors) and `pnpm run lint` (0 problems) in `apps/shop`.
- Full `apps/shop` `pnpm test` (1,577 files / 14,519 tests) green after updating `previewBridge.dom.test.ts` (cover dblclick, shortcut forwarding, grid ordering), adding `overhaulFixes.test.tsx` (6 regression tests with explicit `.tsx` import), extending `StudioPageMenu.test.ts`, and removing raw `#fff` fallbacks from `--rp-on-danger` (`adminThemes.test.ts`).
- `plain-words/*.test.js` (63/63) and `apps-isolation.test.js` (16/16) green. (Pre-existing unrelated `control-room/ideas.test.js` clock failure tracked separately in PR #1742.)
- Playwright screenshots verified with `overflow: false` and `0` console/page errors across desktop Day/Night (`1440×900`), tablet Day (`768×1024`), and phone Day/Night (`390×844`).
- Full `studio-e2e.mjs` matrix runs across 4 parallel shards in PR CI (`shop-studio`).
