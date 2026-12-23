# Four more made starters, and a calmer product page (23 December 2026)

Ritual (beauty), Residence (furniture), Wardrobe (fashion) and Toolroom (tools) are recipes in `starterMaker/`, like
Expedition. All four are in `AWAITING_YES`: shops see them only after the owner turns them on in the control room.

- **The house look changed for every made starter and for Mix your own** (`HOUSE` and `themeFrom` in `starterMaker.ts`):
  details fold open in the column beside the photo, with thin lines instead of boxes, no bundle box, and badges in the
  theme's own colours. Shops already wearing one keep what they have.
- `pdpDetailLines` ("thin", `productPageStyle.ts`) is an ordinary Studio control and works in any theme.
- `design.buttonRadius` now also writes `--btn-radius`, which section buttons, the header's bag and the contact form read.
  Before, Button corners missed them.
- Related products follow the card corners when `storefront.cardRadius` is set.
- `themeCheck.ts` accepts a photo's focus point (`imageUrl__focalX`): Studio sets it on the photo's own control.
- `row()` takes how many products across and the photo shape. Furniture and tools look best square, clothes at 3:4.
- **Frames run out.** Two starters may share at most two of eight parts, and there are fourteen now. If the maker says no
  mix is different enough, give the recipe a longer list of wishes before loosening the rule.
- **Photos.** A sheet of four products in one picture keeps the light and backdrop the same across a range. Look at the
  photos in the dark version too: pale backdrops glow there, which suits beauty and furniture.
- Aurel has twelve products. Its first grid stops at six (`productLimit`) so the jewellery row below never repeats it.
- **Status colours.** The maker sets success, error and warning words from the paper (`statusColours`), and the made starters'
  colour versions follow. Without them a dark website keeps the shop's old dark green and red. The older starters' dark
  versions still have that fault; fixing it needs a new release of each.
- Photos laid out as a grid or a column have the same "Enlarge photo" button as the slider (`showPhotoLightbox`).
