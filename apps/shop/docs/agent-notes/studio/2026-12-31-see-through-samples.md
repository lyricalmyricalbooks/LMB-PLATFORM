# Sample pictures sit on any colour (31 December 2026)

Thirteen drawn starters had their page colour painted into the pictures (white, grey, Larder's red), so a square showed as
soon as a shop picked another colour theme. The same drawings are now see-through behind the tile.

- They live in `public/starters/<folder>/clear/*.webp`, and the recipes and `starterPages.ts` point there. The old `.jpg` files
  stay, because shops that already chose the starter use them. Their designs aren't changed.
- How they were made: each drawing was drawn once on black and once on white from its source; the difference is exactly what
  is see-through. Every result was compared with the old picture and none differs. Script: `clear.py`, project files,
  `new-starters/illustrations/source/`.
- A photo box shows `--surface` while its picture loads, which became a faint square of its own. One rule in
  `src/styles/index.css` makes `--surface` see-through for a box holding a `clear/` picture. A box colour the owner chose is not
  `--surface`, and an owner's own cut-out photo keeps the box it has today.
- Pictures that fill their frame (rooms, people on a plain colour) are in `clear/` too, unchanged, so a recipe has one rule.
- Not done: `site/website-pictures.js` (the public website's own pictures) photographs the live site, so run it after this is live.
