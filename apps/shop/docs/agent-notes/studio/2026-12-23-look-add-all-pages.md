# Look, Add and All pages as pictures (designer step 3)

Julian picked sketch A on 23 December 2026. The three buttons of the top bar show the shop itself, never a drawing.

- **One camera, still pictures.** `pageCamera.ts` keeps one hidden storefront (`?preview=true`), shows it the draft one
  page at a time and keeps what it drew as plain HTML without scripts. `PagePicture.tsx` scales that into a card. Ask it
  with `wanted`, so a closed list takes no more pictures. It drops its storefront after a minute of rest.
- **Add** (`StudioSectionLibrary.tsx`): "What should this part do?", grouped by purpose (`SECTION_KINDS`). Every card is
  the part as it will arrive: `readyPart.ts` makes both, so the picture and the added part are always the same, with the
  shop's own categories and sample photos, marked `sample` so Make it yours finds it. No invented people or quotes. The
  old try-on candidate (`__studio-candidate`) is gone; blocks inside a part still use `__studio-block-candidate`.
- **All pages** (`StudioAllPages.tsx`, `allPages.ts`): lies over the page, which stays loaded. A page says "Changes not
  published" only for its own parts or settings; a colour or font change says "New look not published" on every page.
  A phone keeps the list (`TemplatePicker.tsx`). Addresses for the canvas and the pictures come from `previewPaths.ts`.
- **Look** (`StudioLook.tsx`, `looks.ts`): a starter's own colour versions, or eight ready looks (a palette with a font
  pairing) for other websites. A look the owner changed is first, named Yours. One by one holds the palettes, pairings
  and the main fields; Every setting is the old Style panel, whose switch now starts with Looks.
- An added banner has a sample photo, so its image field waits under More choices › Words (the photo is changed on the
  page); an empty photo still shows the field at once.
