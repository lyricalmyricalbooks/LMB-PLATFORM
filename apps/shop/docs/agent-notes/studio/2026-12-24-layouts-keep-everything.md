# Changing a layout never makes the page worse (24 December 2026)

Primetime plan step 1 (https://claude.ai/artifact/XqdStfVtv5jfzYTwL1Sw68, approved by Julian 24 December). Before: of 17
other layouts of an opening, 10 lost the photo, 4 were unreadable, and 16 of 19 pictures looked the same.

- **Switching** (`withDesign`, `sectionDesigns.ts`): content is carried by role to the new type's real fields (pass
  `getSectionFields`, not only its defaults), with companion settings such as `imageUrl__focalX`. A slideshow's first slide
  plays the part of the root. Once anything is the owner's, the new type's sample words are blanked.
- **`section.kept`** sits beside `settings`: `values` = content the current layout has no room for, by role; `from` = the
  settings each earlier type had (key = type) or each earlier layout of the same type (key = `=designId`). Going back
  restores them, with words changed since winning. Cards merge by id; a colour tile a photo grid can't show returns too.
- **What the switcher offers** (`LAYOUTS`): a short list per kind of part. A new layout shows there only when its id is in
  the list. Colours, which products show and a form's questions are not layouts (`NOT_A_LAYOUT`); Add a part still has them.
  A part in an older layout (HeroSection, ImageBannerSection…) keeps it, and it shows first.
- **Pictures** (`sectionThumbs.tsx`) are drawn from the outcome of the switch, so they show the part's own words and photo.
  `sectionThumbs.test.tsx` fails when two opening layouts draw the same.
- **New settings, unset = as before**: PhotoOpening `layout: "words"`, `wordsAt` (nine places), `height`; Slideshow and
  VideoHero `wordsLook: "photo"` (drawn by `LitOpening`, light words on a shaded photo) with the same two; VideoHero
  `posterUrl` (the photo until there is a video). The panel's "Where the words sit" and "Height" are `PlaceChoice`.
- **Check**: `studio-e2e.mjs` "Every opening layout keeps the photo and headline…" measures each layout on a computer and
  a phone: photo there, headline inside the part, contrast at least 3 to 1 against nearly all of what is behind it.
