# Studio (the theme editor)

Studio is the only designer. `docs/THEME_EDITOR.md` is long: read its "Architecture map", "The section/block contract" and "Persistence model", then `grep` it for the feature you are changing (don't load it whole).

## Standing rules

### Studio is the only designer
- Add or change every theme/design feature in Studio (`studio/StudioEditor.tsx`); custom pages live only in Studio › Pages (never a separate Pages screen).
- **After every theme-editor change, end the reply with a plain-English click path** in the admin, using the real on-screen labels from the code (tab names, accordion `title`s, button text), never from memory.
- Essentials (`studio/essentials.ts`) reuses the same controls as Theme settings / Text & labels, never a second store (`essentials.test.ts`: at most 8 steps, 12 settings).
- `beforeShop` Studio (no store yet): keep new top-bar actions that need a real shop behind `!beforeShop`.

### Everything shopper-facing is editable
- Every storefront element needs a show/hide control in `STYLE_GROUPS` (`studio/styleSchema.ts`, default = current behaviour) and its words in Text & labels (`COPY_SCHEMA`, via `getCopy`), in the same change that adds it.
- Indirect sentences are copy too (errors, notices, SEO, template `aria-label`/`alt`, renderer fallbacks); in `SectionComponents.tsx` use `fb("Type.field")` with `??` (`noHardwiredMessages.test.ts`, `sectionFallbacks.test.ts`, `storeCopy.coverage.test.ts`). Behaviour numbers and the placeholder image are Style controls.
- The shop's name is typed once (Text & labels › Site name). Only `features/site/shopIdentity.ts` may spell the placeholder name (`shopIdentity.test.ts`); copy uses `{name}`, sections `{{shop.name}}`, fallbacks `fb(key, useShopName())`.
- No hard-coded colours: design keys or `var(--token, #hex)`; never literal `rgb()/hsl()`; every Tailwind colour class listed in `features/site/storefrontColorClasses.ts`; section fallbacks use tokens. Enforced by `designerCoverage.test.ts`, `studioCoverage.test.ts`, `themeTokens.test.ts`.
- No sample content for shoppers; empty-section samples show only in the preview (`noSampleContent.test.tsx`). Starter sections carry `sample: true` until edited.

### Themes, templates and starters
- Presets, brand kit and starters may only set keys with a Studio control. `themeCheck.test.ts` runs `themeProblems` on every `THEME_LIBRARY` entry; `themeLibrary.test.ts`, `brandKit.test.ts`. Add the control with the key; never allowlist around a test.
- Every theme stays readable: `themeReadability.test.tsx` checks every look, section and buy-box block. Fix the colour, never loosen the check. A look's fonts must be `FONT_CHOICES` families in listed weights (`themeFonts.test.ts`).
- Templates (`features/site/templateStyles.ts`): read `var(--tpl-…, own look)`, write no colour, font or words, answer every knob, and use `template*` keys, never the Riso ones (`templateCoverage.test.ts`). To add one: `TEMPLATE_STYLES` + `TEMPLATE_CSS`/`lookCss`, `PALETTES`, a `THEME_LIBRARY` look, a home layout, a `lookFeel`.
- Changing a shipped theme offers an update to every shop using it: change themes on purpose.
- The website is chosen and changed only on Online store (`WebsitePicker.tsx`). Studio itself has no Designs workspace, My themes screen or theme import, and must not get one back.
- Starters apply whole only to new shops; each is a finished sample shop for its own made-up brand (`content.sampleBrand`, real words, products with a shelf, two sentences and options; never "Your headline" or "Example …": `sampleShops.test.ts`). A real shop keeps its own name and products, the starter's sections arrive `sample: true`, and its sample banner is swapped for the shop's own (`withOwnBanner`). `starterDesign.test.ts` applies each twice.
- Looks without their own sample shop take content from sample sets (`admin/starterSamples.ts`, chosen by `sampleSetFor(sells)`): neutral "Example …" words, no made-up makers or reviews, photos in `public/samples/<set>/` from Unsplash's free licence only, each listed in `public/samples/LICENSE.md` (`starterSamples.test.ts`). A new kind of shop needs only a new set.
- Starters fill empty pictures from the shop's sample set (`studio/starterPhotos.ts`) and never replace a photo the starter brings; example products are never sold (`comingSoon.ts` `notForSale`, server `purchaseProblem`). Services shops get `starterForShop(theme, sells)`; booking sections are never re-worded (`SERVICES_WORDED`).
- A new structural design key goes in `DESIGN_STRUCTURE_KEYS` (`themeImportCheck.test.ts`) and, if it has its own editor, `designDiff.ts` `STRUCTURAL`.
- Section designs only set the section's own fields with values its controls offer; a new section type must be placed in a kind in `studio/sectionDesigns.ts` (`sectionDesigns.test.ts`). Bands use colour schemes, never a colour. Never replace an owner's own schemes (`fromLook`).

### Controls must reach the shop
- Every control has a baseline file in `scripts/studio-control-baseline/`; after adding or changing one run `AUDIT_UPDATE=1 node scripts/studio-control-audit.mjs` and commit. Never mark a working control `none`.
- `storefrontOverrides.test.ts` fails on a control nothing reads: wire it or delete it. Any new storefront root injecting token `<style>` renders `<StorefrontOverrides>`.
- CSS must win where it lands; a default must draw exactly as before; `defaultValue` equals the storefront's unset fallback (`styleDefaults.test.ts`). Reviving a dead control means a new key defaulting to today's look. Fine-tune conflicts go in `studio/fineTuneConflicts.ts`.
- Settings buttons go through `openTarget`; extend `scripts/studio-e2e.mjs` when Studio behaviour changes. Browser checks that pick a look use one the picker offers.

### Click-to-edit, structure and search
- New storefront regions carry `data-studio-target` + `data-studio-label` (or `regionProps` in every layout); `studioTargets.test.ts`, `studio/targetLabels.ts`, `elementCatalog.test.ts`. Header parts inside `<header>`, footer inside `<footer>`, pop-overs `role="dialog"` (+ `STUDIO_OVERLAYS`, `useStudioOverlay`).
- New `STYLE_GROUPS`/`COPY_SCHEMA` groups go under a heading in `studio/settingsMap.ts` (`settingsMap.test.ts`). Every new setting gets a line with a short name in `studio/styleTopics.ts`, under the thing it changes (`styleTopics.test.ts`).

### Preview pipeline
- Receivers follow Studio only through `subscribePreview` (`previewSubscribe.test.ts`); snapshots stay clone-safe (`toCloneable`).
- Preview pages never write (`inEditorPreview()`); Pay does nothing; Studio Health only reads. New page kinds go in `healthRoutes`. Custom code runs on public pages only.

### Data, saving and resolution
- Drafts in admin-only `themes/workspace`, saved websites in `savedThemes/{id}`, all through `admin/themeStore.ts` (revision-checked). Never put draft, theme or schedule data in public `settings/website`. Outside Studio use `draftFieldUpdate`; shopper code reads `getPublicSettings()`.
- Resolve designs only through `features/site/designModel.ts`; "All pages" writes via `writeDesignValue`; book sections via `bookTemplateSurface`/`sectionsSurface`.
- Never auto-overwrite unsaved edits; a conflict during Publish never publishes. Schedules apply only on the server (`functions/themeSchedule.js`), entered in the shop's own time zone and stored as UTC.
- Changing the shape of saved designs = a new step in `features/site/designFormat.ts` (`designFormat`, notes: stage one), never a silent rewrite.
- Compare with `designEqual`, never `JSON.stringify`; keep normalisers identity-preserving. Tolerate `$dyn` values; show them via `displayValue()`.

### Studio code rules
- One panel on the left: the page's list, or the settings of what is picked. Each action has one home (the part's own bar on the page); a new section field shows under More choices unless its key is added to `COMMON_KEYS` (`studio/inspectorState.ts`). A setting only some layouts draw needs a line in `studio/partSettings.ts`; `partSettings.test.tsx` names it.
- A page's built-in parts live in its section list (`features/site/pageParts.ts`): one of each, "Photos and buying" and the shop page's "Products" never hide or go, none is copied or removed. A new product piece needs a name and `PIECE_SETTINGS` (`studio/productPieces.ts`; shop page: `shopPagePieces.ts`). The shop page and category pages share one list (`shopPageSections`, `showOn`).
- No `window.confirm/prompt/alert` (`say(…Undo)`, `useConfirm`, `usePrompt`); name every edit `change(fn, { label })`; failures via `studio/friendlyError.ts`; shortcuts in `studio/shortcuts.ts`.
- Ask the Helper: a new layout or piece also needs its line in `siteFacts.ts` and its act in `helperEdits.ts` (`docs/agent-notes/studio/2026-12-23-ask-the-helper.md`).
- Moves and bulk edits through `studioWorkflow.ts` helpers, never splicing arrays.
- Uploads through `uploadStudioImage`/`uploadMediaImage` into allowed folders (`admin/storagePaths.test.ts`); never `data:` pictures; `ResponsiveImage` for new section images.
- Url-like fields use picker kinds, never `text` (`sectionFieldKinds.test.ts`). Catalog sections select through `merchandising.ts`. Breakpoints only from `features/site/breakpoints.ts`.
- A closed dialog builds nothing (guard children with the open flag).
- Colophon look for Studio lives in one block at the end of `studio.css`; add new boxes to its lists. Ink buttons use `--rp-primary`/`--rp-on-primary`.

### Storefront contracts Studio relies on
- A section = registry schema + identically named renderer + mapping + library entry + a kind. New card sections go in `noPhotoCards.test.tsx`.
- `StoreHeader`/`StoreFooter` are the only header and footer (`storeChrome.parity.test.tsx`). One header on every page; the menu is read only through `headerNav` and written through `studio/headerPanel.ts`; the footer's links through `footerLinkGroups` and `studio/footerPanel.ts`. Header layout lives in `features/site/headerLayout.ts`; presets never override an explicit header choice.
- New book cards use `fm-card` + `fm-card-title`/`fm-card-price*` (`cardClasses.test.tsx`); a new buy-card piece needs a block type and a refreshed parity fixture. Fixed-bar sections go in `LAZY_EXCLUDED_TYPES`.

### Deploy
- Rules for `media`, `previewTokens` and Storage deploy with the frontend; Functions with schedule changes.

## Feature notes

Before changing a feature, read its notes. `grep -n '^## ' docs/agent-notes/studio.md` lists the older ones (it is long: read only your section); the newer ones are one file each in `docs/agent-notes/studio/`. Starters: `add-a-starter.md`, `starter-maker.md` and `studio-starters-rethink.md` in `docs/agent-notes/`. A new note is a new file there.
