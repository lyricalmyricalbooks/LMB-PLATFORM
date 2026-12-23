# Starter photos

The photos in these folders belong to the starter websites' made-up sample shops (`THEME_LIBRARY` in
`src/app/admin/studio/themeLibrary.ts`). They were made for the platform with Figma's AI image generation, one matching
set per starter, so they carry no outside licence and never show a real brand or person. `thumbs/` holds the "Choose your
website" pictures: real screenshots of each sample shop in each colour, on a computer and on a phone
(`scripts/starter-thumbs.mjs` takes them, and CI checks they still match).

| Folder | Starter | Made |
| --- | --- | --- |
| aurel/ | Aurel (Atelier Ondine) | 24 November 2026 |
| slow-season/ | Slow Season (Fallow House) | 24 November 2026 |
| catalogue/ | Catalogue (Margin Editions) | 26 November 2026 |
| gallery/ | Gallery (Stillwater Ceramics) | 26 November 2026 |
| warehouse/ | Warehouse (Northline Supply) | 26 November 2026 |
| larder/ | Larder (Rye & Salt) | 26 November 2026 |
| commission/ | Commission (Hollis & Pine Joinery) | 26 November 2026 |
| salon/ | Salon (Rosewater Studio) opening, services & products | 27–28 November 2026 |
| workshop/ | Workshop (Clayhouse Studio) studio, classes & products | 27–28 November 2026 |
| commission/ | Commission (Hollis & Pine Joinery) workshop & furniture | 26–28 November 2026 |
| tarnfell/ | Expedition (Tarnfell) | 22 December 2026 |
| isolde-quay/ | Ritual (Isolde Quay) | 22 December 2026 |
| halden-row/ | Residence (Halden Row) | 22 December 2026 |
| maren-voss/ | Wardrobe (Maren Voss) | 22 December 2026 |
| kilnforth/ | Toolroom (Kilnforth) | 22 December 2026 |

Two pictures in `tarnfell/` show real people outdoors, so they are photos, not made-up pictures. `opening.jpg` (photo
1551632811-561732d1e306) and `accessories.jpg` (photo 1539183204366-63a0589187ab) come from Unsplash under the Unsplash
License (free for commercial use, no credit needed), with makers' marks on the packs painted out. The rest were made in Figma.

Warehouse's tee, hoodie, beanie and scarf and Larder's croissants, buns, honey and granola were added on 22 December 2026,
made with Canva's AI image generation. They show made-up products only, with no real brand or person.

Wardrobe's opening and look photos show real people, so they are photos from Pexels under the Pexels License (free for
commercial use, no credit needed).
Its workroom photo and Ritual's `texture.jpg` come from there too. Photo numbers: `opening.jpg` 20817754 (backdrop widened and darkened on the left),
`look.jpg` 17474229, `workroom.jpg` 37471995, `texture.jpg` 6689397. Everything else in
the four folders above was made in Figma and shows made-up products only.

Aurel's crossbody, card holder, leather fob (`key-loop.jpg`), pendant, signet ring and gloves were added on 23 December 2026, made in Figma.

Every sample product has a second photo, `<name>-2.jpg` (a close-up or the product in use, made 26 November 2026 in the
same light as its first), listed as `morePhotos`; `sampleShops.test.ts` checks every file exists. Keep each product photo under about 150 KB (an opening photo under about 260 KB). All starters use their own bespoke photography in `public/starters/`.
