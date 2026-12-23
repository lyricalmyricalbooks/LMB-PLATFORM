# Click and type, and changes that save themselves (23 December 2026)

Step 1 of the calmer designer ("A: the panel opens when you need it").

- **One click types.** `textBridge.ts` holds everything about typing on the page (`previewBridge.ts` only decides what was
  clicked). The part is picked as well, so its settings are at hand; `typing: true` on `SECTION_SELECT` / `STUDIO_ELEMENT`
  keeps a phone on the page. Formatted words that can't be typed in still open their settings.
- **Words travel while they are typed** (`INLINE_TEXT_COMMIT` about five times a second, with a `session`). All commits of
  one visit share one Undo step (`commit(…, { coalesce, session: true })`); Escape takes the step away again.
- **The page never redraws under the caret.** `sendPreviewState` waits while typing. The words are typed into a copy, and the
  page's own text nodes go back just before its next design arrives (`putBack`), so React never meets nodes it didn't make.
- **How words look** (S / M / L, bold, italic, three site colours) is `wordStyles[key]` beside the words, on the section or
  the card: `features/site/wordStyles.ts` turns it into CSS. Nothing set draws nothing. S and L scale (`zoom`) what the
  design already does, because every heading has its own size rules. Only words with a `data-theme-field` marker get these
  buttons; words on every page (header, footer, labels) don't.
- **Everything saves by itself** (`useStudioPersistence.ts`, `autoSave`): 1.2 s after the last change, at once when the tab
  is hidden, and again after 5, 15 and 60 s when it fails. It is still only the private draft. Nothing is saved until the
  owner changes something. "Later" on another tab's changes holds saving until the next change here.
- A Publish, Discard or Exit pressed during a save **waits** for it. Publish stops if that save brought in another tab's work.
- `afterTyping(run)` in `StudioEditor.tsx`: a top-bar button pressed while typing keeps the words first, then runs.
- A page being written in Pages still has its own Save (it is a separate record), so saving by itself is off while one is open.
- Browser checks wait with `savedByItself(page)`; unit tests press Ctrl+S.
