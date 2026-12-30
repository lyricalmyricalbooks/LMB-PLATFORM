# Six more headers and six more footers (30 December 2026)

Julian: "I would like more styles for the header and the footer that I can choose from in the designer". Drawings he approved
("Build all twelve"): six headers, six footers, added beside today's; nothing was taken away and no website changes by itself.

## Headers

Layouts `giant` (tile "Edge to edge"; "Big name" was taken by the classic header), `boxes`, `islands`, `dock` ("Bottom bar"),
`tabs`, `notice` ("Noticeboard"). They are values of the same `headerLayout` setting (`features/site/headerLayout.ts`, `HEADER_SHAPES`).

- `headerShapes.ts` (pure: which links, colours, all the CSS) and `HeaderShapes.tsx` (the drawing). `StoreHeader` still owns the links,
  pieces, sticky behaviour and height; it hands them over in one `ShapeParts` object. Never add a second list of links there.
- Boxes, Tabs and Noticeboard open the Shop menu into its categories. The designer offers "Show them" when they aren't in the menu.
- Own settings: `headerNameWidth` (Edge to edge), `headerCategoryColours` (Boxes, Tabs; the four `bandColor` settings), `headerBarLook`
  (Bottom bar), `showHeaderHours` and the words `headerLine`, `headerMoreHeading` (Noticeboard; hours are the footer's `footerHours`).
  Beside any other header `quietSettings.ts` says which one each is for.
- "Stays at the top" keeps one slim row for Edge to edge and Noticeboard. The bottom bar always stays.
- Bottom bar: anything fixed to the foot of the screen must be named in `headerShapes.ts` (`DOCK_ROOM`), or it lies under the bar.
- Below 1024px there is no room for a search box, so the icon opens the same search. Boxes works out from its words how wide a page
  needs to be for one row (`boxesRowMin`).

**A fault found on the way:** "Stays at the top" did nothing on the home, shop and category pages of every website: `MainSite`'s wrapper had
`overflow-y-auto`, which makes it the thing that scrolls for `position: sticky`. It is `overflow-x-clip` now. Never put `overflow: auto` or
`hidden` on a parent of the header.

**And another:** in the designer, opening the header scrolls to it, and a header that stays put is always in sight, so nothing moved and an
opening photo stayed out of view. `reveal` in `previewBridge.ts` goes to the top of the page for a part inside such a header.

## Footers

Layouts `boxes`, `links` ("Big links"), `tiles`, `picture` ("Picture beside"), `ticket`, `moving` ("Moving line"): values of the same
`footerDesign` setting (`features/site/footerStyle.ts`; `FOOTER_SHAPES` in `footerShapes.ts`).

- `footerShapes.ts` (pure: places, colours, all the CSS) and `FooterShapes.tsx` (the drawing). `StoreFooter` still makes every piece once
  (sign-up, hours, policies, small print) and hands them over; never fetch or build a piece there.
- Boxes and Tiles: `placeCells` packs whatever the shop shows, four across and two on phones, and the calmest one in a row grows, so there
  is never a hole. The test goes through every combination.
- Boxes, Tiles, Ticket and Moving line hold the sign-up AND the name; the older Card, Sign-up first and Side by side put it in the name's place.
- Tiles take the shop's four `bandColor` colours (shared with categories). The photo (`footerPhotoUrl`) has a place of its own in Tiles and
  Picture beside, and lies behind the others.
- Own settings: `footerPictureSide`, `footerPaperColor`, `footerMovingSpeed`; words `footerInviteHeading`, `footerInviteText`,
  `footerMovingLine`, `footerMovingMark`. A link can say a few words beside itself and stand out (`MenuItem.note`, `.strong`; Big links only).
- What they place themselves (columns, alignment, dividers, where the icons sit) is one rule in `quietSettings.ts` (`FOOTER_PLACED`).
- Moving line stands still for people who turned motion off, has a pause button, and is read out once.

## Found on the live demo (30 December)

- Anything drawn after the shaped header's own box must go in `HeaderShapes`' `under`, never beside it: the row that stays on screen
  is `position: sticky` inside that box, so a sibling below it (the colour dots) stayed on screen instead of the menu and the bag.
- "Picture beside" is tall only when it has a picture, or the name standing in for one (`.fm-fx:has(>.fm-fx-pic)`).
- Try every header with `headerDots` on (Spectrum) and scrolled with "Stays at the top" on, not only at the top of the page.

## The pairs the five new starters arrive with (30 December, the owner's yes)

| Starter | Header | Footer |
| --- | --- | --- |
| Spectrum | `giant`, big name on the home page only | `tiles` |
| Roster | `tabs` | `ticket` |
| Tableau | `islands` | `moving` |
| Duo | `dock` | `picture` |
| Mural | `boxes` | `links` |

- The sample's opening hours, moving sentence, invitation and footer photo sit in the starter's words and `menus`, so only the sample shop has them.
- `headerNameHomeOnly` (Edge to edge › Pages with the big name): the name took half of a product page's first screen.
- Roster's tabs show the categories, so its home page and shop page no longer repeat them as words. Each of its colour versions has its own
  `bandColor1` to `4`; the first is never the accent, because an open "shop" tab takes the accent and stood beside it.
- A link in the small row above the tabs takes the header's colours; only a tab takes a tab's (it was dark words on red).
