# Look has Basics and More choices (24 December 2026)

Look reads like every other panel (`StudioLook.tsx`): **Basics** is the ready looks; **More choices** is a list drawn with
the same `TopicRow` as a part's topics, each row saying what is in use now ("Filled, square"). Its rows used to sit under
three tall pictures. Coming back from a page lands on the list it was opened from.

- Button style, button corners and site corners are pictures (`Pictures`), drawn with the shop's own button colours.
- Colours are in three sets (Page, Buttons, Footer) with short names; screen readers and undo keep the whole name.
  A button's two colours are also on the Buttons page.
- The panel of name, logo and first choices beside Every setting is called **First steps**, so "Basics" means one thing.
- The line under a list in Every setting holds whole names only and never ends in "…".
- Browser checks open a row with `lookRow(page, id)`.
