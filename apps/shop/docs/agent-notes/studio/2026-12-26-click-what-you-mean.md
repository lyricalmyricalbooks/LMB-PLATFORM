# Click a thing, change that thing (26 December 2026)

Round 3 of the night's designer work, inside today's layout. Found by clicking every word on five pages and writing down which panel opened.

- **A product on the page** (`StudioProductRow.tsx`): a click on a card or on the product page's buying side puts one row on top of the
  panel, "Straight jean, Name, price and photos", which opens that product in the admin. The page's script says which product was
  clicked (`productAt` in `previewBridge.ts`: the nearest box that links to one product and no other). A starter's sample leads to Products.
- **Other admin pages open with `openAdmin(place)`** (StudioEditor, `onOpenAdmin` from the Dashboard), never `window.location.hash`:
  the Dashboard puts the address back while the designer is open, so "Add your products" and links to Settings did nothing.
- **Words outside a section** open their part's panel (they only opened the small bar before). With more than four words in a part, the
  ones that were clicked come first (`said` on the element), worked out once per click so typing never moves the box.
- **Which words a part shows** (`wordsShown`): text is read one line per piece. A single word must be a piece of its own, so
  "stiff for a week" no longer brings up the words for repeat deliveries. Style sheets inside a part are skipped: one of them filled the
  room for text and Reviews opened with an empty panel.
- **Photos** (was Media): one line of explanation, filters with nothing in them are left out, only "Too large" is marked on a picture.
- **Text & labels**: Shop language sits under the list, not above it. **Social links and email**: one button to where they are kept.

Round 4, the same night:

- **The website check told every shop something was wrong when it wasn't.** The product, reviews and shop parts fill themselves, so
  they are never "empty" (`SELF_FILLED`, `studioChecks.ts`); a part that is empty is named. `collectionSlugs` (`healthAudit.ts`) is the
  one list of /collections/ addresses that open: every product ("all"), categories with their old names, and the owner's collections.
  General advice is a hint, never a warning. The number on the tab and in the panel are the same count.
- **A page's own panel** (Account, Tracking, the bag) starts with the words that were clicked, above its layout and colours. A box to
  type in is known by its label (`saidAt`).
- Words the green prompt asks for don't open a panel (`typeHere` is still set when typing starts), or the prompt never comes back.
- Look: links to other places at the end of a panel are quiet links, headings in the designer's lists are sentence case, and Text &
  labels and Every setting are the same plain list as every other panel.
