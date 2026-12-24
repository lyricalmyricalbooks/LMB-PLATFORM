# Built by hand (big designer plan, stage 6)

A clothing shop and a hair salon were built from Mix your own using only the designer. What got in the way was fixed in the
shared parts; neither website is a starter.

- **Header on the opening photo** (`headerOnPhoto`: "", light, dark; `features/site/headerOnPhoto.ts`): home page only, and only while the
  first visible part is a photo (`openingPhoto`). `StoreHeader` drops the links' own colours until the page scrolls. The choice is in Header
  and menu, and is hidden when the page doesn't open on a photo.
- **New layouts**: Testimonials `layout: "columns" | "huge"`, Newsletter `"large"`, Shop the photo `"products"`, opening pair
  `pairWords: "on"`, Categories `nameOn: "photo"` and `tileGap: "none"`, product rows `gridStyle: "plain" | "ruled"`. All off until picked.
- **Product rows**: how many side by side and the photo shape are their own choice (`GridChoice`), so changing the layout only changes
  `gridStyle`. Two large and Four across are still in Add a part.
- **Dots** (`DOT_MOVE`, `applyDotMove`): drag on the page; the numbers stay under More choices.
- **Photo slot** (`PhotoSlot`): an empty place in a layout that wants a photo. Only in the designer, never for shoppers.
- **The shop's own bookings** (`designerBookings.ts`): the preview gets `settings.previewBookings`, the real answer of `bookingInfo` once
  bookings are on, else samples from the shop's trade. It is never saved. `bookingInfoOnce` isn't cached in the preview because the answer can change.
- **Services shops** (`ReadyShop.services`): Add a part starts with Take bookings, and a new part's buttons and samples talk about visits.
- **A new part follows the website** (`inSiteStyle`): capitals and link style, when every part so far agrees.
- **Colours one by one** (`changeLookColour`): whatever was drawn in the old colour follows, and so do the starting colour schemes. Schemes the
  owner made never change.
- **A changed photo** gets the new photo's description (`pickPatch`); before, it kept the old one's.
- **Two small repairs existing websites get too** (seen with `pages-before-after.mjs`, everything else drew the same): the giant footer name in a
  narrow heavy font has its letters apart (they ran together), and a price list without photos has room between its columns.
