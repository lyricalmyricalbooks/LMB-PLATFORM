# Adding a starter website (recipe, 24 November 2026; playbook 1 December 2026)

**A new starter is a recipe now:** see `starter-maker.md` (22 December 2026). This page still explains each list a starter
is added to and the checks it must pass.

**Read first: the starter playbook** (https://claude.ai/artifact/Mthn75yNavnPxC392tvM8u, Julian, 1 December 2026). It
replaces the order of work below; the steps here are the technical how-to for its stages. The playbook in short:
1. Brief (what the shop sells, which existing features it shows off; a starter is a design, never a feature).
2. Three Figma directions; Julian picks one.
3. Draw **every screen on the screen list** (`studio/starterScreens.ts`, about 35: bag, checkout, order confirmed,
   search, menus, sold out, account, pop-ups…), each with its states, plus a style sheet. A Figma file of 10 home
   and product screens left Larder with loose ends.
4. A build plan; Julian approves it.
5. Build in order: look, frame, pages, pop-ups and states, then the existing feature it shows off. New looks are always
   Studio choices; words for any shop (no book words in a general shop).
6. Robot checks: `scripts/starter-check.mjs` walks every screen at desktop and phone, as each kind of shop, with an
   accessibility check per screen, and a search check per page (`scripts/starter-screens-a11y-baseline.json`) and Escape closing every pop-up. Add the
   id to `FULLY_CHECKED_STARTERS` once every screen is built; CI job `starter-screens` then guards it. `scripts/starterWalk.mjs`
   and `partSettings.test.tsx` take a listed starter through the designer by themselves (`studio/2026-12-27-every-starter-in-the-designer.md`).
7. A 30-minute owner test in Studio, a side-by-side sheet against Figma, a release (`starterVersions.ts`), and Julian's
   yes on the contact sheet.

Budget about 9 days per starter, most of it stages 3 and 5. Existing shops are never changed by a new starter.

**From the owner (29 December 2026):** the big idea must be in how the page is built, never in what the sample shop sells, so
prove a design with a second, very different shop and ordinary photos before showing it. A redrawn starter is added as a new
one, and the designer only gains choices: nothing it had may go missing (`studio/2026-12-29-mural-starter.md`,
`studio/2026-12-29-four-starters.md`). Try it in the designer on a shop with its own products too, not only as the sample.

## 1. Read the design
- Open the Figma (or mockup) file and list every part: page bands top to bottom, fonts, colours, buttons, cards, photo
  shapes, the words on each band, the product page and the footer.
- For each part, name the Studio home it will use: a palette (`PALETTES`), a Style control (`STYLE_GROUPS`), a section
  design (`studio/sectionDesigns.ts`) or a template style (`lookCss` in `features/site/templateStyles.ts`).
- A part with no home gets one first: a new section design (only the section's own fields), or a new section type with
  its renderer, registry entry, Content fields and a kind in `SECTION_KINDS`. Never a one-off that Studio can't edit.

## 2. Build the look and the pages
- Add the `THEME_LIBRARY` entry (`studio/themeLibrary.ts`): `id`, `name`, `mood`, `palettePreset`, the `global` keys,
  `homeLayoutTemplate`, and `content`:
  - `sections` for every page it shapes, plus `headerSections` / `globalSections` for the every-page bands
  - `productBlocks` for the buy box
  - `starterPages` (ids from `pageStarters.ts`)
- A starter is a finished sample shop for its own made-up brand (`content.sampleBrand`, real words, products with a
  shelf and two sentences; never "Your headline" or "Example …": `sampleShops.test.ts`). Give one sample product
  `soldOut: true` so its sold-out page and back-in-stock box can be checked.
- Add any new font to `FONT_CHOICES` in the weights the look uses.
- Pick the look's feel in `lookFeel` (`admin/lookGallery.ts`).

## 3. Samples
- A starter ships its own sample products and photos (`content.sampleProducts`, `public/starters/<id>/`): keep each
  photo under about 150 KB, and list every photo with its licence. Looks without their own sample shop take the shop's
  sample set (`admin/starterSamples.ts`).
- A new kind of shop needs a new sample set: photos in `public/samples/<set>/` from Unsplash's free licence (never
  `plus.` photos), lines in `public/samples/LICENSE.md`, and the set in `starterSamples.ts`.
- Check the services version: `starterForShop(theme, "hair")` should give a price list, Book a time cards and opening
  hours in place of product rows.

## 4. List it
- Add the id to `STARTER_SITES` in `admin/lookGallery.ts` and to `STARTERS` (id and the same name) in
  `control-room/starterSites.js`. `starterSites.test.js` fails until the two match.
- If the control room has saved a starter choice, the new starter waits there as "new, waiting for you", hidden from
  shops. That gives the owner a yes before it is listed.

## 4b. Make its three styles (about half a day)
Every starter comes in three named styles: the same layout with its own colours and fonts (Aurel Cobalt, Aurel Sand,
Aurel Night). Shops see them as swatches on the starter's card in Studio › Themes.
- Add the starter to `STARTER_STYLES` in `admin/studio/starterStyles.ts`. The first style is the starter as it ships
  (only `id`, `name` and `swatches`). Give the other two a `global` (use the `palette({...})` helper so every colour the
  look sets is covered: page, words, accent, raised boxes, logo, bag, footer, picture tint) and, for bands with their
  own colour, a `sections` patch by section type. Pick names that say the feel (Sand, Sage, Night), not numbers.
- Fonts come from `FONT_CHOICES` in listed weights. A dark style sets `overlay: "#000000"` so words over pictures stay
  readable, and switches bands that flip to a light colour scheme (`scheme-inverse`) to `scheme-default`.
- Add the same ids and names to the starter's `styles` in `control-room/starterSites.js` (its test compares them), so
  the owner can hide a style under Starter websites › Styles.
- Add each style's header colour (not the notice bar's) to `PICTURES` in `control-room/shopPicture.js`, the starter's own
  style first: the control room draws the shop's name on it. `shopPicture.test.js` fails until it is there.
- The theme checks run every style (`STYLED_LOOKS`, id `starter/style`); fix the colour, never loosen a check.
- Screenshot each style in Studio (pick the swatch, then Try this starter) at desktop and phone.


## 4c. Give it a version (a few minutes)
- Add the starter to `STARTER_VERSIONS` in `admin/studio/starterVersions.ts`: release 1 with today's date and one plain
  sentence, and `looks` (run `npx vitest run src/app/admin/studio/starterVersions.test.ts`: it prints the signatures).
  Add the same `version: 1` to its line in `control-room/starterSites.js` STARTERS.
- **Changing a starter later** (any colour, font or style key, in any style) fails that test until you add the next
  release with a note an owner understands and copy the new signatures. Every shop on the starter is then told "A new
  version of … is ready" in Studio, can preview it, and keeps its own changes when it updates. Bump the control room's
  `version` too. Change a starter on purpose only.
## 5. Check
- Tests: `starterDesign.test.ts`, `themeCheck.test.ts`, `themeReadability.test.tsx`, `templateCoverage.test.ts`,
  `themeFonts.test.ts`, `starterStyles.test.ts`, `neutralStarters.test.ts`, `sectionDesigns.test.ts`, `starterSamples.test.ts`, and root
  `control-room/starterSites.test.js` and `control-room/shopPicture.test.js`.
- Every starter on every shop type: `scripts/studio-e2e.mjs` reads `STARTER_SITES` and tries each one in Studio as a
  bookshop, a clothing shop and a salon (`?sells=`), at desktop and phone. It fails when the look is unstyled, the page
  scrolls sideways, a header button covers the shop name, or a non-book shop shows the books menu. A new starter is
  checked by it with no edit; it must pass before Show. Run one starter with
  `STUDIO_ONLY="starter <id>" pnpm run test:studio`.
- Screenshots, desktop and phone, next to the design file, all from the real product:
  - the Studio fixture (`/studio-fixture.html#designer?tab=themes` › Whole websites › Try this starter)
  - the storefront
  - Choose your look (`/admin-fixture.html?start=look&page=overview`)
  - a services shop (`&sells=hair`)
- Fix every difference, then show the owner the real screenshots.
- Once the owner says yes, open Control room › Shops › Setting up › Starter websites, tick Show (and Mark New) and save.

## Studio fit (1 December 2026)
- Studio measures "Changed" against the starter (`styleDefaults` in `themeSwitch.ts`): a fresh shop on the starter shows no
  changed controls, and a changed one offers "Use <starter>'s value".
- A control that only shows once another switch is on (announcement bar, social icons) waits for it: add the pair to
  `NEEDS` in `styleSchema.ts`, and Studio says so once with Turn it on.
- Run the control audit on the starter before a release: `AUDIT_STARTER=<id> AUDIT_CHECK=1 node scripts/studio-control-audit.mjs`
  (4 shards with `AUDIT_SHARD=k/4`, about 10 minutes). It fails when a control that changes the plain look does nothing
  on the starter and isn't on `scripts/studio-control-starter-baseline/<id>.json`. Fix the starter's styles (never add a
  forced rule: `forcedRules.test.ts` only lets their number go down), then take the control off the list with
  `AUDIT_UPDATE=1`.

## Pick its own frame (26 November 2026)
Give the new starter's `global` a header layout, product page design, card design, shop page layout, footer design and
bag side that, with its heading typeface and background, share at most two parts with any other starter.
`starterFrames.test.ts` checks it; see Frame designs in `studio.md`.
