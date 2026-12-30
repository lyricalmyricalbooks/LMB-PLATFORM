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
