# The Helper's answers, redesigned (25 December 2026)

Julian: "Make the responses in the AI Helper designed better, in all 3 repos". Design approved the same day:
https://claude.ai/artifact/BgT1o2otN4vrN8J8C7QsbH. It replaces the tray of tiles in `2026-12-23-helper-bento.md`. The
inventory app's helper and the website Assistant use the same look, built in their own repos.

- **One white card per answer** (`.hp-card`), its coloured top (`Lead`) filling the card edge to edge. The answer itself is
  the headline (a figure, a name, a first sentence); what was asked is small above it, or left out when the owner just typed it.
- **Colours keep their meaning**: apricot needs a yes, mint money or done, sky stock and orders, lilac people and working,
  red can't be undone. A red card's button is the plain black one, with "This can't be undone." above it.
- **Shapes come from the records and the ordinary words, never from asking the AI for more** (no cost). `tileRules.ts`:
  `headlineOf`, `splitFigure`, `partsOf` (one shared bar, only when the parts really add up), `comparedParts` (a table),
  `stepParts` (numbered steps), `saidParts` (first sentence large). Every rule keeps every word; `tiles.test.tsx` checks it.
- **Pictures are the shop's own**: product photos, days or months of sales (`spark`, the best or asked one dark), how far an
  order is. Bars only between figures of the same kind (`bare` turns them off).
- **Done is one slim strip** with a tick and Undo. **An error** says what happened, with Try again (`retry`, `askAgain`) unless the
  limit is used up (`NO_USE`). **Waiting** shows the card's shape at once.
- **One quiet line under the card**: where the figures come from, Not right?, copy.
- Shared bar colours are `--rp-part-a` to `-d` in `shared/admin-look/adminThemes.css`.
- Try it: `admin-fixture.html?page=helper&helper=on`, then "best sellers", "how was my week", "compare", "wrap", "refund", "break".
