# The starter maker (22 December 2026, approved by the owner)

Plan: https://claude.ai/artifact/7TQr1vJ7MWECyjCyy86S7i. New starters are recipes in
`src/app/admin/studio/starterMaker/`, turned into ordinary `THEME_LIBRARY` entries by `starterMaker.ts`. The nine older
starters stay hand-made. A made starter writes only settings Studio has a control for and has no CSS of its own (nothing
in `templateStyles.ts`).

## Add one
1. Write `starterMaker/<brand>.ts` (copy `tarnfell.ts`): 12 or more products in 4 or more categories, each with two photos,
   a sold-out one, and a detail (`details`) for the shop page's filter. The id never contains the brand's name.
2. Give `frame` wishes, best first. The maker takes the best mix no other starter has. Add it at the **end** of
   `recipes.ts`: order matters, each is kept different from those before it.
3. Photos in `public/starters/<brand>/`: one real shoot (free licence) for the whole range, never made-up pictures
   (`studio/2026-12-23-starters-with-real-photos.md`). List the photo numbers in `public/starters/README.md`. Paint out makers' marks. About 150 KB each, 260 KB for the opening.
4. Its pages and words (`starterPages.ts`), four styles (`starterStyles.ts`), strengths, blurb (`websiteChoice.ts`),
   `STARTER_INFO`, release 1 (`starterVersions.ts`, then `node control-room/starterReleases.js`), French
   (`src/demoShop/french/`), and the id in `STARTER_SITES`, `BOTH`, both `AWAITING_YES` lists and the control room's
   `STARTERS`. `AWAITING_YES` hides it from shops until the owner turns it on in the control room.
5. Card pictures: `STARTERS=<id> node scripts/starter-thumbs.mjs` (starts its own server; computer and phone, every colour).
   Run it again after any change to how a starter looks: CI's `starter-pictures` fails on a picture that no longer matches.
6. Check: `STARTERS=<id> node scripts/starter-check.mjs`, then the tests in `add-a-starter.md` step 5.

## What is checked
- `recipeProblems`: colours that read, the size of the range, a description on every picture.
- `starter-check.mjs`: one main heading on every page, and words over photos measured against the photo in every colour
  version (`WORDS_ON_PHOTOS=only` runs just that part, about a minute for three starters).
- Words over a photo use `--photo-ink` on `--photo-shade-rgb` (`photoColours` in `colorSchemes.ts`): the lighter of the
  theme's two colours on the darker. Never `--bg-color` on `--fg-rgb`: a dark theme turns that upside down.

## Not yet
- Product page, header and footer sections wait for Studio's move to blocks; then the made starters are re-made.
- Titles and descriptions for search belong to the SEO code, never to a starter.

### Lifting the older starters (22 December 2026)

Warehouse and Larder went to twelve sample products in at least four categories. Two rows on one home page must not repeat
the same products: the first eight in `sampleProducts` fill the "new" row, and the category row below it is sorted by price
(`productSort: "priceLow"`, four shown) so it lands on the other four. Check that again when a price or the order changes.
`CollectionListSection` gained the design `cards` (rounded photos, name underneath, two across on phones); the older
rounded design keeps all its columns on phones, so don't use it for four categories. French lives in
`demoShop/french/lifted.ts`.

### Mix your own (22 December 2026, approved by the owner: option A, choose from three)

Online store › Change your website › Mix your own. The owner picks a feel, colours and what matters on the home page, and
sees three finished websites with the shop's own products. No AI and no cost: `starterMaker/mixYourOwn.ts` (`mixThree`) is
pure, and the same answers always make the same websites. `MixYourOwn.tsx` draws each one with the real storefront, small.
- A mix is an ordinary theme with the id `mix-your-own`, made by the maker's `themeFrom`. Use this goes through
  `applyChosenLook` like any starter, so it lands in the draft and Switch back works for 30 days. It is not in
  `THEME_LIBRARY`: once used, the shop is on its own design.
- What the owner wrote (headline, story, questions, opening photo) comes along and is marked `own`, so it never shows as a
  sample (`presetContent.ts`). It is read from the draft, published or not.
- Openings are listed in `OPENINGS`. One that needs four photos waits until the shop has four. A book shop's covers stand
  tall, so wide openings start from our own photo instead. Product rows always fill to the end.
- **Keep** saves a mix to `savedThemes` with its answers (`KeptMix`, `keepMix` in `chooseLook.ts`), six at most, under a key
  made from the answers, so keeping the same one twice is one. Kept mixes show only inside Mix your own, not with the
  shop's saved designs (`ownSavedDesigns`). The draft and the website don't change.
- **Photos**: `photosMissing` counts products with no photo and speaks up when fewer than four have one or a quarter miss.
- The answers go with the design (`themeBase.mix`), so the control room can count what shops choose (`shopLooks.js`).
- To add a feel, a colour set or an opening, add it to its list. The tests run every feel with every set through
  `themeProblems` and every colour set through `colourProblems`.
- Look at it: `/admin-fixture.html?page=design&mix=1` (a homeware shop; `&photos=few` leaves most without photos) and `/studio-fixture.html?starter=mix-your-own/bold`.
  The two pictures on the card come from `scripts/mix-thumbs.mjs`.
