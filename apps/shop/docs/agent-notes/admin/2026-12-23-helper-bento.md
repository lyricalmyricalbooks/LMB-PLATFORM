# The Helper answers in tiles (23 December 2026)

> The look and the layout rules below were replaced on 25 December 2026: read `2026-12-25-helper-answers-redesign.md`. What
> the AI is told, and how figures are checked, still holds.

Julian: "The helper also needs to respond in the colophon bento look". Every answer in the chat (the tab, the pop-up, beside
the page in Studio) is a tray of tiles, built from `src/app/admin/helper/tiles.tsx` and `tiles.css`.

- **One coloured tile per answer** (`Lead`): what this is. Apricot waits for a yes, mint is money or done, sky is stock,
  lilac is people and plans, red can't be brought back. Everything else is white on the cream tray.
- **A new card** uses `Lead`, then `Tiles` (label and value), `Bars` (the same kind of figure side by side) or
  `className="hb-tile"` for a list, then `.hp-acts`. Never a bordered card with rows and rules.
- **Sizes are worked out** in `tileRules.ts` (`sizeOf`): short values stand large, phrases smaller, texts take the row.
  Tiles share out each row, so an odd number never leaves a hole. "You can", "After" and "Later" go under the tiles as small
  print; "Careful" is a red tile across. "a → b" shows as old struck out, then new.
- **A card that only shows something** (`Shown`, a finisher whose check has no `yes`) puts its main figure large in the
  coloured tile. `leadRow` picks it: profit, a total, or the first figure.
- **Answers in words**: the AI is told to put two or more figures on lines of their own ("Blue mug: 12 sold", `RULES` in
  `functions/shopAsk.js`), and `answerParts` turns those lines into tiles. The figures are still checked in the sentence
  as before (`unfounded`). Anything else stays a plain bubble.
- On a phone the "Changed on the page" tile is left out in Studio, so "Keep it" is in view.
- Try it: `admin-fixture.html?page=helper&helper=on`, then "best sellers", "how did november go", "profit", "refund",
  "tape", "holiday"; Studio with `studio-fixture.html?helper=1`.
