# Designer polish & workflow improvements (Round 3 — 27 December 2026)

Follow-up to PR #1746 (`2026-12-27-designer-controls-round-2.md`), bringing live crop previews, automatic journal draft recovery, consistent search inputs, live announcement status pills, and Day/Night dialog fixes across the remaining Studio panels.

## What changed

- **`StudioSearchInput.tsx`**:
  - Extracted the shared `.studio-words-search` pill search wrapper (Search icon, `input.studio-search`, Escape-to-clear with `stopPropagation()` when non-empty, and focus-restoring Clear button) and adopted it in `StudioOutline.tsx`, `StudioInspector.tsx`, `StudioElementInspector.tsx`, `StudioCategories.tsx`, and `StudioHistory.tsx`.
- **`ThemeEditorExtensions.tsx` (`ImageStyleControls`)**:
  - Added a subtle 3×3 `.studio-focal-grid` rule-of-thirds overlay on hover, focus, or drag inside `.studio-focal-pad`.
  - Added live **Phone** (`9 / 16`), **Square** (`1 / 1`), and **Wide** (`16 / 9`) crop previews reusing `imageFilterCss` and `imageObjectPositionFromFocal`, reflecting fit, focal point, zoom, filter, and overlay tint without extra network requests.
- **`journalDesk.ts` & `StudioJournal.tsx`**:
  - Added storage-safe local draft helpers (`readJournalDraft`, `writeJournalDraft`, `clearJournalDraft`, `hasJournalDraftContent`, `journalDraftComparable`).
  - Added debounced 500ms autosave for dirty edits, a `.studio-recovery-bar` with Restore draft / Dismiss, an `.studio-unsaved-badge` beside Save, and `Ctrl/⌘+S` saving inside the post editor.
- **`StudioAnnouncements.tsx`**:
  - Exported `announcementStatus(a, today = shopDay())` and rendered live `.studio-status-pill` badges (`Showing today`, `Scheduled`, `Ended`, `Check dates`, `Blank`) as siblings outside `<label>` to preserve exact label queries.
  - Added `useId()` `htmlFor`/`id` wiring, `.studio-field-input`, inline `role="alert"` warnings for reversed date ranges (`from > until`), `.studio-icon-btn` reorder buttons, `.studio-btn-danger` Remove button, and `.studio-list-add` Add message button.
- **`StudioCategories.tsx`**:
  - Removed forced `appearance="light"` from both Edit and Delete `<Dialog>`s so Night mode renders cleanly.
  - Upgraded feedback messages to `.studio-inline-alert` / `.studio-inline-notice`, replaced bare search with `<StudioSearchInput>`, added `.studio-list-empty` states (with Clear search), and upgraded row action buttons to `.studio-icon-btn` / `.studio-icon-btn-danger`.
- **`StudioHistory.tsx` & `StudioBrandKit.tsx`**:
  - Added `<StudioSearchInput>` filtering when more than 3 versions exist and applied `.studio-field-input` to `.studio-history-against select`.
  - Wired `useId()` `htmlFor`/`id` on the Brand kit colour picker, added a `.studio-brand-hex` readout badge, and marked decorative swatch `<i>` elements `aria-hidden="true"`.
- **`studio.css`**:
  - Added token-safe shared Round 3 styles (zero raw hex/rgb colors) and softened Colophon styles for announcements, history, brand kit, categories, and site health.

## Tests

- Added `apps/shop/src/app/admin/studio/round3Improvements.test.tsx`.
- Added update note `apps/shop/src/app/admin/updates/2026-12-27-03-designer-crops-and-recovery.ts`.
