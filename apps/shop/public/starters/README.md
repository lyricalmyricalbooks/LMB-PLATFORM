# Starter photos

The photos in these folders belong to the starter websites' made-up sample shops (`THEME_LIBRARY` in
`src/app/admin/studio/themeLibrary.ts`). They were made for the platform with Figma's AI image generation, one matching
set per starter, so they carry no outside licence and never show a real brand or person. `thumbs/` holds the "Choose your
website" pictures: real screenshots of each sample shop in each colour, on a computer and on a phone
(`scripts/starter-thumbs.mjs` takes them, and CI checks they still match).

| Folder | Starter | Made |
| --- | --- | --- |
| tobin/ | Aurel (Tobin) | 23 December 2026, real photographs, see below |
| aurel/ | Aurel before 23 December 2026 (Atelier Ondine), kept for shops still showing it | 24 November 2026 |
| slow-season/ | Slow Season (Fallow House) | 24 November 2026 |
| catalogue/ | Catalogue (Margin Editions) | 26 November 2026 |
| gallery/ | Gallery (Stillwater Ceramics) | 26 November 2026 |
| northline/ | Warehouse (Northline) | 23 December 2026, real photographs, see below |
| warehouse/ | Warehouse before 23 December 2026 (Northline Supply), kept for shops still showing it | 26 November 2026 |
| larder/ | Larder (Rye & Salt) | 26 November 2026 |
| commission/ | Commission (Hollis & Pine Joinery) | 26 November 2026 |
| salon/ | Salon (Rosewater Studio) opening, services & products | 27–28 November 2026 |
| workshop/ | Workshop (Clayhouse Studio) studio, classes & products | 27–28 November 2026 |
| commission/ | Commission (Hollis & Pine Joinery) workshop & furniture | 26–28 November 2026 |
| tarnfell/ | Expedition (Tarnfell) | 22 December 2026 |
| carlaw/ | Ritual (Carlaw) | 23 December 2026, real photographs, see below |
| halden-row/ | Residence (Halden Row) | 22 December 2026 |
| dovercourt/ | Wardrobe (Dovercourt) | 23 December 2026, real photographs, see below |
| palmerston/ | Salon (Palmerston) | 23 December 2026, real photographs, see below |
| wabash/ | Workshop (Wabash Pottery) | 23 December 2026, real photographs, see below |
| rushton/ | Commission (Rushton) | 23 December 2026, real photographs, see below |
| kilnforth/ | Toolroom (Kilnforth) | 22 December 2026 |

Two pictures in `tarnfell/` show real people outdoors, so they are photos, not made-up pictures. `opening.jpg` (photo
1551632811-561732d1e306) and `accessories.jpg` (photo 1539183204366-63a0589187ab) come from Unsplash under the Unsplash
License (free for commercial use, no credit needed), with makers' marks on the packs painted out. The rest were made in Figma.

Warehouse's tee, hoodie, beanie and scarf and Larder's croissants, buns, honey and granola were added on 22 December 2026,
made with Canva's AI image generation. They show made-up products only, with no real brand or person.

Aurel's crossbody, card holder, leather fob (`key-loop.jpg`), pendant, signet ring and gloves were added on 23 December 2026, made in Figma.

Every sample product has a second photo, `<name>-2.jpg` (a close-up or the product in use, made 26 November 2026 in the
same light as its first), listed as `morePhotos`; `sampleShops.test.ts` checks every file exists. Keep each product photo under about 150 KB (an opening photo under about 260 KB). All starters use their own bespoke photography in `public/starters/`.

## Drawn pictures (from 26 December 2026)

The owner asked for Colophon drawings instead of photos on fifteen starters: tobin, carlaw, northline, dovercourt, palmerston,
wabash, rushton, haddon, pellerin, osler, lisgar, marchmount, tarlow, brunton and tilbrook. Every picture in those folders
is now drawn in code (flat colour shapes, no outlines or shading), at the same file name and size as the photo it replaced,
so shops already using them show the drawings. Keep new pictures for these starters drawn in the same style; never add a
photo or an AI-made picture to them. The photo numbers below are history only for these folders.

## Real photographs (from 23 December 2026)

All fourteen starters moved from made-up pictures to real photographs, one shoot for each shop. These come from Pexels under
the Pexels License (free for commercial use, no credit needed). They are cropped and made smaller, never altered.

- `dovercourt/`, all by Sasha Kim: 8483325, 8483330, 8483331, 8483337, 8483353, 8483355, 8483360, 8483367, 8483368, 8483668 to
  8483671, 8483674, 8483676, 8483684, 8483828, 8483842, 8484054, 8484067, 8484068, 8484079, 8484087, 8484090, 8484100,
  8484102 to 8484105, 8484107, 8484112, 8484114, 8484116, 8484118.
- `carlaw/`: 7256062, 7256066, 7256067, 7256068, 7256071, 7256073, 7256075, 7256081, 7256082, 7256085, 7256088, 7256089, 7256090, 7256091, 7256093, 7256096, 7256097, 7256098, 7256104, 7256105, 7256106, 7256107, 7256108, 7256109, 7256110, 7256112, 7256114, 7256115, 7256116, 7256117, 7256118, 7256120, 7256121, 7256129.
- `tobin/`: 8801040, 8801041, 8801056, 8801059, 8801061, 8801063, 8801067, 8801076, 8801077, 8801079, 8801080, 8801081, 8801082, 8801084, 8801086, 8801088, 8801091, 8801103, 8801110, 8801114, 8801116, 8801126, 8801127, 8801129, 8801131, 8801132, 8801146, 8801159, 8801161, 8801169, 8801176, 8801183, 8801190.
- `northline/`: 5319489, 5319495 to 5319498, 5319500, 5319501, 5319503, 5319505 to 5319507, 5319510, 5319511, 5319517, 5319518, 5319569,
  5319577, 5319578, 5319581, 5319585, 5319586, 5319589 to 5319591, 5319593, 5319594, 5319596, 5319597.
- `palmerston/`: 7755143, 7755144, 7755145, 7755146, 7755150, 7755157, 7755171, 7755183, 7755209, 7755210, 7755214, 7755219, 7755221, 7755222, 7755237, 7755239, 7755241, 7755250, 8533211, 8533212, 8533213, 8533214, 8533215, 8533216, 8533222, 8533223, 8533224, 8533226, 8533228.
- `wabash/`: 6611417, 6611418, 6611419, 6611420, 6611421, 6611423, 6611424, 6611425, 6611426, 6611427, 6611429, 6611430, 6611431, 6611432, 40895252, 40895253, 40895268, 40895278, 40895282, 40895286, 40895288, 40895295, 40895297, 40895300, 40895301.
- `rushton/`: 5973903, 5973905, 5973910, 5973912, 5973917, 5973928, 11112728, 11112729, 11112731, 11112732, 11112733, 11112734, 11112735, 11112736, 11112737, 11112738, 11112739, 11112740, 11112741, 11112742, 11112743, 11112744, 11112745, 11112746, 11112748, 11112749, 11112750.
- `haddon/`: 6231714, 6231715, 6231716, 6231719, 6231723, 6231724, 6231726, 6231728, 6231738, 6231747, 6231753, 6231756, 6231758, 6231762, 6231778, 6231789, 6231800, 6231818, 6231819, 6231820, 6231823, 6231825, 6231826, 6231828, 6231830, 6231832, 6231833, 6231835, 6231836, 6231845, 6231850.
- `pellerin/`: 5993945, 5993946, 5993947, 5993948, 5993949, 5993950, 5993951, 5993952, 5993954, 5993964, 5993967, 5993968, 5993969, 5993970, 5994742, 5994743, 5994744, 5994745, 5994746, 5994747, 5994748, 5994749, 5994750.
- `osler/`: photographs 39103174, 39103179, 39103182, 39103183, 39103184, 39103185, 39103190, 39103191, 39103192, 39103193, 39103195, 39103196, 39103198, 39103199, 39103201, 39103202, 39103203, 39103204, laid into the empty frames of 6373506, 6373508, 6373509, 6373510, 6373514, 6373516, 6373518. The
  prints are samples to show the website, never something a shop may sell.
- `lisgar/`: 4846084, 4846086, 4846087, 4846089, 4846094, 4846097, 4846427, 4846434, 4846435, 4846437, 4846442, 4846444, 4846445, 4846446, 4846450, 4846451, 4846455, 4846456, 4846459, 4846461, 4857757, 4857759, 4857760, 4857763, 4857765, 4857771, 4857772, 4857774, 4857775, 4857776, 4857779, 4857780, 4857781, 4857784, 4857785.
- `marchmount/`: 6605177, 6605192, 6605196, 6605197, 6605199, 6605201, 6605202, 6605203, 6605205, 6605208, 6605209, 6605210, 6605301, 6605303, 6605304, 6605306, 6605310, 6605315, 6605337, 6605343, 6605344, 6605345, 6605346, 6605348, 6605349.
- `tarlow/`: 7234509, 7234510, 7234512, 7234513, 7234517, 7234519, 7234521 to 7234528, 5933677, 5933678, 5933680 to 5933685, 5933687, 5933688, 5933690, 5933691, 5933693, 5933696.
- `brunton/`: 7718648 to 7718653, 7718655 to 7718658, 7718660 to 7718662, 7718664 to 7718667.
- `tilbrook/`, all by Cup of Couple: 6963767 to 6963772, 6963774, 6963778, 6963782, 6963785, 6963787, 6963789, 6963790, 6963801, 6963803, 6963805,
  6963806, 6963808, 6963809, 6963811 to 6963814, 6963816, 6963817, 6963819, 6963820 (added 24 December 2026). A few were cleaned up: marks
  on the wall taken out and the wall made one even white.

- `garrick/` (added 25 December 2026), nearly all by cottonbro studio: straight 6769359; jump 6769361; tapered, walk 6764029; trucker 6770034;
  quilt 6765169; quilt2 6765171; patch 6764033; patch2 6764014; panelskirt 6770814; panelskirt2 6770820; loose, trio 6770026; loose2 6764728;
  cropped, cropped2 6770908; tee 6769350; tee2 12039633; buttonskirt 6770025; buttonskirt2, paneltop2 6765167; coat, coat2 6770909; paneltop
  6770818; hero 6769373; stack 6764132; stackwide 6764143; waist 6769365; legs 6764007; fitting 6770979; cut 6770987; linesit 6765184 with
  6765167; line 6765186 with 6765167; scissors 6770982; sewclose, cloth 6770981; sewwide 6770989 with 6770982; lost 6764039; back 6769371.
- `halfpenny/` (added 25 December 2026): every standing book is one photographed blank book, 5798319, with our own cover on it; every open book is
  4554344 with the pictures laid on its pages. Pictures on and in the books: grazing 20144183, 20144177, 20144185, 20144174; yellow 14822537; sea
  20103735; blossom 16804540; swan 37296517; passenger 37296500; window 20144164; stairs 20144161; walking 14822530; red 20144185, 20144174; museum
  20157756; boat 20157737. The workshop: type 4140919; paper 34649157; ink 6620990; printer 6621016; sheet 6620965; drum 6620991; press 6620971;
  bench 6620982; reading 14153073.
  Both folders: people and things are cut out and set on a coloured tile (mint, apricot, sky, lilac), and a maker's name, a tag and a sign were taken
  out. The part around the tile is see-through (WebP), so the page colour shows in every colour of the website (`photosNoBackdrop`).

- `second-drum/` (added 25 December 2026): every print, poster, zine and card is our own artwork, a photograph split into two or three inks and
  printed as dots by a script, then set on a coloured sheet. Photographs used: snapper 31024081; cactus 17879990; heron 20211797; orange 7214589;
  berry 10150447; dog and opening 30881136; mother 29240776; loose 9017575; ways and crossing 5641953; lemon 8647195, 34105481, 12515931; birds
  12634713, 9028203, 20211797; swim 5641954; okay 9486676; pack also 7214898, 11317179. The studio (one shoot): press-print 5641933; printer
  5641936; shelves 5641956; portrait 5641957.
- `drawings/`: drawings any shop may use (Style › Your drawing). `branch.svg` is a print traced from the leaves in `tilbrook/hero.jpg`.
  `darn.svg` (a darned patch), `rising-sun.svg`, `half-disc.svg` and `coin.svg` (half a coin, for the sample shop Halfpenny Books only) are our own.

The older folders (`slow-season/`, `catalogue/`, `larder/`, `halden-row/` and the like) stay: shops that started earlier may still show them.

To find a set: photo numbers that follow each other are usually one shoot by one photographer, so once one picture fits,
look at the numbers around it.
