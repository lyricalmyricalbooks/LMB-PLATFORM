# The five owner jobs, on a real test shop

The five jobs on the score sheet were done signed in on Test Goods, without publishing. What got in the way, and the rule each left:

- **A bar fixed to the bottom needs room below the page** (`features/site/roomForBar.ts`, a ref for the bar). The Add to bag
  bar covered the copyright line and Cookie settings for good. Body and #root are as tall as the screen and the page runs out
  of them, so padding alone does nothing: the body is also set to its own height while a bar shows.
- **No dead ends.** Photo size has no meaning in the List layout, so Product cards says photos stay small there and offers
  the grid, instead of showing nothing.
- **Add a part's drawings hold no sample photos.** They showed for a few seconds before the shop's own pictures and looked
  like someone else's shop. Layout tiles of a picked part still use its own photos.
- **Publish calls a part swapped for another of its kind "changed"**, not one removed and one added (`publishWords.ts`).
- **A piece added to the product page says it shows on every product.**
