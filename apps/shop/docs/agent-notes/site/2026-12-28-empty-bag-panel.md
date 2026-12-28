# The empty bag panel matches the empty bag page (28 December 2026)

Julian picked "With something to buy" for the empty bag page; the slide-in panel now looks the same.

- `cartDrawerStyle.ts › emptyBagCss`: heading and button from the left, products as photos (2 per row in the panel, 4 on the bag's own page or full screen).
  The "soft" bag design keeps its own empty look.
- Suggestions are on, four of them, until the owner switches them off. The icon is off until switched on.
- A shop with wide product photos keeps them wide in the bag's lines.
- `ExpressCheckoutBar`: follows the shop's button corners and capitals, like the Checkout button under it.
- Designer: opening "Empty bag" (settings or words) shows the bag empty, through the same strip as the sold-out sample
  (`emptyBag` in `productSamples.ts`, `samplesForKeys` in `settingSamples.tsx`). The shopper's bag is never touched.
- A part without topics of its own now keeps the short names of "Every setting", and what a switch decides sits under that switch
  (`settingTopics.ts › draw`).
