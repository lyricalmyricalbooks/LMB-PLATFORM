# See it on your wall (30 December 2026)

A print at its real size, in a drawn room or in a photo of the shopper's own wall. Approved by Julian ("Build both as
drawn"). Off in every shop until the control room turns `wallview` on (`shared/featureSwitches.ts`, `asked`).

- **Rules:** `features/site/extras/pdp-wall-view/wall.ts` (pure, shared by the shop and the editor). A product carries
  `wallView: { on, photo, ratio, crop, option?, sizes: [{ key, w, h }] }` in centimetres. `key` is the size option's
  value, an edition's id or `""`. `wallViewOf` gives null until it is on, its photo is still there and one size is
  filled in, so a half-filled setting never draws a made-up size.
- **Which choice changes the size:** the owner's pick, else the option whose words read as sizes, else one called Size.
  `readSize` reads "50 × 70 cm", `18x24"`, "A3" and the product's own Dimensions; no unit counts as the shop's own.
- **Frames** are drawn only for a choice about frames (`frameOf`). A choice of colour never draws one.
- **Shop:** `WallStrip.tsx` (region `productWallView`, words `pdpWall*`) sits under the buy box and loads
  `WallViewer.tsx` on a press. Both are lazy, so a product without it costs nothing. It picks the same size and frame as the page and
  uses the page's own Add to bag.
- **Their own wall:** the photo is read in the browser and never sent or kept. Two marks on a door (203 cm), a sheet of
  paper or anything they can measure give pixels per centimetre. The page says sizes are close, not exact.
- **Live camera** (`LiveCamera.tsx`, only on phones where `liveCamera.ts` says yes): the marked part of the photo becomes a
  small 3D file made here (`model.ts`, real metres, back at 0), and `@google/model-viewer` hands it to the phone:
  Apple's viewer on iPhones, the page itself on Android. The size and frame are the ones picked before. It loads
  (about 290 KB) only when a shopper on such a phone opens My own wall. Browsers inside other apps say no, and any
  failure leaves the photo way with a line saying so. A photo kept on another website may refuse to be copied: same line.
- **Product editor:** `admin/WallSetting.tsx`, on Basics & photos for art, wall hangings and decor, else on Search &
  extras. `wallToSave` runs in both saves and drops sizes of choices that are gone.
- **Control room:** Features › See it on your wall, with how many products each shop has on it (`featureUse.js`).
- **To see it:** `/a11y-fixture.html?theme=starter-gallery&books=own…` for the shop, and
  `/admin-fixture.html?page=catalog&mix=1&on=wallview` for the editor (open Puffin, resting › Search & extras).
