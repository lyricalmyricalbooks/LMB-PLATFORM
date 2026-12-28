# The bag has one strong button (28 December 2026)

- Checkout is the only filled button in the bag and comes first; Express checkout (also on the product page) and a suggestion's button are outlines.
  At the top of the checkout page Express stays filled: it stands alone there.
- Photos in the bag keep the shape the shop picked for its products (`pickShape`); with none picked they keep the tall 3/4 frame.
- Button letters are spaced out only in capitals.
- `starterMaker.ts`: the bag's raised boxes, lines and outline follow the recipe's own soft and line colours. They used to come from
  the plain website (near black on every light starter). A shop that already uses a starter keeps its saved colours.
- Every starter got a release in `starterVersions.ts`, so shops on one are offered the softer lines as an update.
- Designer: hiding the "bag is shown empty" example under Text & labels shows the products again and leaves the bag open
  (`SampleOnPage.offer` stays set while the example is hidden).
