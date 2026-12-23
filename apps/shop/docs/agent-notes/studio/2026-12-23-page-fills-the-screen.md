# The page fills the screen (23 December 2026, designer step 2)

Julian picked "A: the panel opens when you need it" (sketch: https://claude.ai/artifact/XQDTni21eupj7i2j2ezwE7).

- **Computer only (over 767 px).** `StudioTopBar.tsx` is the one bar: page name, **Parts / Add / Look**, status, undo, redo,
  shopper view, phone, Helper, ⋯, Publish. Pages, Text & labels, Media, What's left to do, Tablet preview and the size tools
  are in ⋯. A phone keeps the rail and its two rows until step 5.
- **The panel** (`#studio-left`, a card over nothing) exists only while something is picked or a workspace is open. `panelOpen`,
  `closePanel`, `openParts`, `openAdd`, `openLook` in `StudioEditor.tsx` are the only ways it opens and closes; Esc and a
  click on the grey around the page close it. `data-workspace` on it says which workspace shows.
- **The preview fills its room** (`StudioPreviewFrame` `fill`): "Your own screen" uses the canvas's real width, never less
  than 1200 px (it scales below that). The other widths and zooms work as before.
- **A picked part** starts with pictures (`StudioPartChoices.tsx`): Layout (its own layouts first, then others of its kind,
  `designsToTry`), Colours (Page, Soft, Bold, Bright), Space (Cosy, Normal, Airy). Words, photos and links wait under
  More choices › "Words, photos and links" because they are changed on the page. `WHICH_KEYS` (which products, which form…)
  and a photo that isn't there yet stay in sight, since neither can be clicked.
- **Soft** is `softScheme(design)`, worked out from the page's colours and never saved as a scheme.
- **Plain names** live in `partNames.ts`: `partName` for a part, `layoutName` for a layout's picture. The Add panel still
  shows the registry's own labels until step 3.
- **On the page:** the part bar starts with the part's name (opens its settings) and "Add here" sits on the part's edge
  (`canvasBridge.ts`, labels "Add a part below/above"). Clicking a photo opens "Choose a photo" (`StudioPhotoPanel` in
  `StudioMedia.tsx`; the bridge learns the panel exists from `SET_PHOTO_MAP.panel`).
- **Nothing stored changed**: shoppers' pages draw the same, and every old setting is under More choices.
- Checks reach old workspaces by their old names through `rail()`, `showDevice()` and `seeAsShopper()` in `studio-e2e.mjs`.
