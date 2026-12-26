# A right click does it, not just points at it (26 December 2026)

Julian: "it's a ui/ux design choice, figure out the best way to present all the features, take advantage of multiple list,
left and right mouse clicks". The menu used to open a panel and leave the owner to find the choice there.

- On a part: Layout (pictures of this shop's own words and photos), Colours (tiles) and Space around it are side lists
  that change the page at once, with the one in use marked and no panel opened. More choices lists every topic by name
  and opens the panel on it (`openAt` on both inspectors, used once).
- On one photo or column inside a part the same lists are there: they change the whole part.
- On a built-in part: its own topics (`topicsFor`), or the header's and footer's pages, and Hide when it may be hidden.
- On a product: Edit this product.
- The "..." on the part's bar sends the same `CONTEXT_MENU`, for people who never right click. Phones keep the panel.
- The patches are shared with the panel (`colourPatch`, `spacePatch`, `changeDesign`), so both always do the same thing.
  "Normal" space remembers the room a part came with in one place for both.
- `StudioPageMenu` items: `on` makes a choice of a set (ticked), `art` with `across` on the parent draws pictures.
- Found on the way: the header opens the phone view beside the page. A click on a part lower down closed it, the page
  grew, and the clicked part slid off the screen with no bar. `keepClicked` (previewBridge) holds what was clicked in sight.
