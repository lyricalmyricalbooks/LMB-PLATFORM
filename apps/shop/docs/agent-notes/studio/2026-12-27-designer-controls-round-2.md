# Designer controls polish (Round 2 — 27 December 2026)

Follow-up to PR #1743 (`2026-12-27-designer-overhaul.md`), retiring the remaining legacy Tailwind controls and keyboard/a11y gaps inside Studio.

## What changed

- **`ThemeEditorExtensions.tsx`**:
  - Introduced shared `fieldInputClass = "studio-field-input"` across `ImageStyleControls`, `BlockListFieldEditor`, `BlockFieldEditor`, `PhotoAddress`, and `SectionFieldEditor`, removing every remaining `outline-none focus:border-blue-400` and hardcoded `bg-white border-neutral-200 text-[11px]` input.
  - Changed `<textarea>` controls to `resize-y` so owners can expand long copy fields vertically.
  - Added `type="url" autoCorrect="off" autoCapitalize="none" spellCheck={false}` to `PhotoAddress` and the overlay colour hex input.
  - Upgraded `ImageStyleControls` with `useId()` label/input wiring, `aria-expanded` / `aria-controls` on the disclosure button, Pointer Events + zero-width guard on the focal-point pad, keyboard nudging (Arrow keys 5%, Shift+Arrow 1%, Home resets to 50/50) + visible Reset button, `.studio-row-slider` with `<output>` readouts for opacity/zoom, and `.studio-toggle` for Hover zoom.
  - Upgraded `BlockListFieldEditor` (both plain and structured modes) with `.studio-list-grip`, explicit `aria-label` on plain inputs, disambiguated Remove labels with `.studio-icon-btn-danger`, and `.studio-list-add` buttons.
- **`StudioJournal.tsx`**:
  - Replaced hardcoded Tailwind button/input constants with `rp-btn`, `rp-btn-secondary`, `rp-btn-primary`, and `studio-field-input`.
  - Wired every `<label htmlFor>` to its input/select/textarea via `useId()`, added `required` / `aria-invalid` / `aria-describedby` + focus routing to Title on blank-title validation, converted language switching to `.studio-segments` with `aria-pressed`, wrapped search/filter in `<search>` with a Clear button, and styled error/load alerts (`.studio-inline-alert`), empty state (`.studio-list-empty`), post cards (`.studio-list-card`), and trash button (`.studio-icon-btn-danger`).
- **`PageBodyEditor.tsx`**:
  - Kept `role="group" aria-label="Selected picture"` intact (used by `studio-e2e.mjs`) while upgrading the toolbar to `.studio-picture-tools`, `.studio-picture-tools-label`, explicit `htmlFor`/`id` on Picture description, and `.studio-body-stats` / `.studio-body-note`.
- **`StudioPages.tsx` & `StudioEditor.tsx`**:
  - Replaced remaining raw `bg-white border-neutral-200 rounded-lg` cards, dashed empty states, unsaved text, sample notes, page-content callout, and section dividers with `.studio-list-card`, `.studio-list-empty`, `.studio-unsaved-badge`, `.studio-sample-note`, `.studio-info-card`, `.studio-divider-section`, and `.studio-hint`.
- **`StudioMedia.tsx`**:
  - Wrapped both `StudioMediaPanel` and `MediaPickerDialog` `input.studio-search` inputs in `.studio-words-search` with a Search icon and Clear button.
  - Added keyboard arrow / Shift+arrow / Home focal-point nudging and live coordinate `aria-label` in `MediaDetails`.
- **`studio.css`**:
  - Added token-safe shared Round 2 classes (zero raw hex fallbacks; `var(--rp-on-tile, var(--rp-text))` for warning tint text) plus coarse-pointer 44px sizing on `.studio-field-input`, `.studio-list-add`, and `.studio-icon-btn-sm`.
  - Retired the obsolete `[role=switch][class~="bg-blue-600"]` rule now that Hover zoom uses `.studio-toggle`.

## Tests

- Added `apps/shop/src/app/admin/studio/round2Controls.test.tsx` (7 tests covering `SectionFieldEditor`, `ImageStyleControls`, `BlockListFieldEditor`, `StudioJournal`, and `PageBodyEditor`).
- Added update note `apps/shop/src/app/admin/updates/2026-12-27-02-designer-controls-polish.ts`.
