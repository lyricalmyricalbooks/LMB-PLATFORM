# Text & labels, sorted by thing (24 December 2026)

The last step of "settings by thing" (`2026-12-24-settings-by-thing.md`), for the words. Before: long folded lists such as "Buy box,
options, stock, …" with 126 words, the same name twice in a row, and "Rewrite with AI" under every box.

- **`wordTopics.ts`** sorts every group (`TEXT_SUBSECTIONS`): a topic is a thing on the page (Gift cards, Stock line), with a picture and,
  in long groups, a heading over a run of topics (`band`). A new word matches a topic's pattern or `wordTopics.test.ts` fails: no
  "More words", no topic over 20 words, no name twice under one heading.
- **`wordSets`** draws a topic: words that share the start of their label ("Early access · heading") go under that start with the
  short rest as their name. So write new labels as `Part · word`. Words with "read aloud", "screen readers" or "alt text" in the
  label fold away at the bottom.
- **`StudioWordTopics.tsx`** is the list and the page. The open topic is a place (`textList` in `placeHistory.ts`), so Back and the
  path know it. `openWord(key)` in `StudioEditor.tsx` opens a word where it lives; Find anything and the page's own notes use it.
- The search box and "Text I've changed" keep whole labels, since a short name means nothing without its heading.
- `StudioCopyField` is always a wrapping box, so a long sentence is read whole. A word that is one line on the page
  (`data-one-line`) still can't hold a line break.
- Fixed on the way: on a phone the Pages, Menus, Text & labels and Media panels were 420px wide on a 390px screen
  (`.studio-left-col[data-wide]` beat the phone rule).
