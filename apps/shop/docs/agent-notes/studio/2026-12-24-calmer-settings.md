# Calmer settings (24 December 2026)

Julian: "busy", "we don't need to get rid of any features they just need to be presented in a way that is user friendly",
"easier to find, taking advantage of clicking the mouse or additional sub lists". No setting was removed.

- **One line each.** `fieldName.tsx` cuts a long label into a short name; the rest waits behind "i" (`FieldName`). Give a
  new field a short label, or a line in `SHORT_NAMES`. A changed setting carries one undo arrow (`.studio-row-undo`).
- **Short lists.** `settingsMap.ts` splits a category into lists of at most 17 (tested). One list is open at a time. Browser
  checks open a field with `openStyleField`, which tries each list.
- **Search.** Every setting's own search ranks with `searchStudio` (the same engine as Find anything): lists to go to, the six
  best settings ready to change, words on the website, then every other letter-for-letter match, folded.
- **Right click.** `previewBridge.ts` picks the part or words and sends `CONTEXT_MENU`; `StudioPageMenu.tsx` draws it. Items are
  built in `pageMenuItems` (StudioEditor). Touch and words being typed in keep the browser's own menu.
- **Word bar.** `textBridge.ts`: 44px, sizes from `WORD_SIZES` in `wordStyles.ts` (Tiny to Huge). Larger and Huge draw as
  Large on phones unless the owner picks a phone size. `fitBar()` keeps bars life size when the page is shown smaller.
- Styles live in `settingRows.css` under a doubled `.studio-editor.studio-editor`, not `!important`.
