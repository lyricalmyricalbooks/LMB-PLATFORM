# What is in a part comes before how it looks (26 December 2026)

A part's Basics page goes: its layouts, then what is in it (which products, its photos, its columns), then colours, space
and finishing touches, then where it shows. The list used to sit under all of the look settings, below the screen's edge.

- `LayoutChoice` gets `few` when the part has something of its own to show: four layouts and "Show all", not six.
- Rows of photos or columns carry their own small photo (`partPhoto`), so they can be told apart. Once one row has a
  photo, the others keep the space.
- The layout in use is found by `DECIDED_BY` in `sectionDesigns.ts`. A photos part is decided by `layout` **and**
  `photosLayout`: with only the first, two photos side by side were called "One wide photo, more under it". A design that
  differs from another only by a setting left out of that list always gets the wrong name.
- "One wide photo, more under it" is now in the list to pick from, so an owner who leaves it can come back.
- A photo among a part's settings is one component, `PhotoField` (`ThemeEditorExtensions.tsx`): the photo, "Upload image"
  and "Your photos" side by side, then "Image style" (only when there is a photo) and "Use a web address".
- Opening another part or one of its photos starts at the top of the panel. It used to keep the last scroll position, so on
  a phone a picture opened halfway down, past the picture.
