# Older notes (October 2026)

History, moved word for word from the old `AGENTS.md`. **Search it, don't read it whole.** The area guides and the newer
notes in this folder win wherever they disagree: the Riso Press / Riso Noir look described here is retired in the admin
(Colophon now), and "see CLAUDE.md" means the area guide for that topic.

## Theme editor — go all the way to Shopify parity

Studio › Menus › Shop categories provides searchable Edit/Delete, descriptions,
optional images, direct book counts, visibility, parent placement and order.
Category details use Studio's draft/publish workflow. Book assignments save live
through explicit actions, using published names so Discard Draft cannot orphan
books; publish new categories before assigning books. Category deletion preserves
books and promotes children, with keep/remove/move assignment choices. Cleanup
refreshes catalog membership; transactions update only categories/genres/updatedAt
and support up to 400 books per save. For larger categories, use Edit › Assigned
here in groups of up to 400 before deleting. The picker includes the full catalog
(drafts too), and counts exclude parent roll-ups and PUBLICATIONS' automatic view.

> The **Studio editor** (`src/app/admin/studio/StudioEditor.tsx`) is the default Design editor users see; it is the only designer (the old `ThemeEditor.tsx` / `ThemeEditorPro.tsx` / `ThemeEditorBuilder.tsx` and `?editor=legacy` are gone). Put every design feature there. See CLAUDE.md › Theme editor and the Studio 2.0 roadmap in `docs/THEME_EDITOR.md`.
>
> **A Studio control is done only when it changes the preview:** add it to `scripts/studio-control-baseline/ (one file per control)` (`AUDIT_UPDATE=1 node scripts/studio-control-audit.mjs`) and keep CI's `studio-controls` and `studio-browser` jobs green. Rules: CLAUDE.md › *Studio controls must reach the shop*.

The `/admin` theme editor is the most-requested area to "make as good as
Shopify." It is **already large and capable** (sections/blocks,
drag-and-drop, color schemes, fonts, draft/publish, live preview). The failure
mode here is **stopping after one small increment**. Don't. When asked to
enhance it:

The default Settings → Design experience is `studio/StudioEditor.tsx`: its
section/block outline, inspector, Edit/Browse preview and draft workflow are
the primary editing surfaces. Custom pages created
in Studio join the storefront header by default, and their public routes render
the themed storefront header. There is one header (`features/site/StoreHeader.tsx`: shop mode in MainSite, page
mode everywhere else) and one footer (`features/site/StoreFooter.tsx`); wishlist, account, tracking and 404 get them
through `StoreChrome` (Style › Header › `showStoreChromeOnUtilityPages`). Build header/footer features there only —
`storeChrome.parity.test.tsx` guards every Studio hook. Checkout keeps its own minimal header. The iframe preview receives the unsaved design,
settings, catalog and published-page collection as one live snapshot; preserve
that full-state contract when adding Studio-editable storefront data. Snapshot
delivery uses `postMessage` plus a same-origin message-event fallback so iframe
load timing cannot strand the preview on the published design; keep the snapshot
structured-clone safe (`toCloneable`) and mirror it to the **Preview in new tab**
window over `BroadcastChannel("studio_preview")` (`features/site/previewTab.ts`).

Shop categories are shared catalog structure. Admins can manage them in Studio ›
Menus › Shop categories or create-and-assign one in a book's Categories & tags
tab; the book workflow must update the live storefront and Studio draft together
without replacing unrelated design fields.
New book cards must carry the `fm-card-*` classes (`cardClasses.test.tsx`).
**Section groups (2.2):** three every-page section lists, all root-only: `headerSections` (under the header),
`globalSections` (above the footer) and `overlaySections` (pop-up) — rules in `features/site/sectionGroups.ts`, rendered by
`GroupSections` in `sectionRender.tsx` (`StoreHeader` renders the header group and `PopupSections`). Write any section list
with `writeSections` (`studio/studioWorkflow.ts`); a group is a plain array. The pop-up waits for the cookie answer, then
Style › **Pop-up** (delay, how often, position, width, shading, colours, hide on phones); in the preview it opens only on
request. Announcement bar messages (`announcements`, link + show-from/until Toronto days) are edited in Theme settings ›
Header & announcement bar › **Announcement messages**; without a list the single `announcementText` is unchanged. Header
links with sub-links have **Show sub-links as a mega menu (columns)** + featured card in Navigation › Header menu.

**Section library (2.6):** Add section is a panel in Page layout (`studio/StudioSectionLibrary.tsx`); pointing at a card
shows it on the page through a preview-only `__studio-candidate` section (`studio/sectionLibrary.ts` `withCandidate` —
never saved). The canvas toolbar's **+ Section above / below** sends `INSERT_AT`. A registry entry's `bestIn`
(`{ group | template, note }`) powers **Add it there instead**. Thumbnails are code-drawn (`studio/sectionThumbs.tsx`; map
new types in `KIND`). Saved sections and shared blocks are renamed/deleted there (`deleteSharedBlock` bakes content into
placements). Product-page sections can read the current book with `useSectionPage()` (`components/sectionCopy.ts`).
Newsletter forms sign up through `features/site/newsletterSignup.ts` and never write from the preview.

**Custom book fields + dynamic sources (2.7):** field definitions are in public `settings/bookFields` (Books › edit ›
**More details** edits them and each book's answers in `book.custom`; `features/site/bookFields.ts`). A section/block field
can be connected to a page detail — saved as `{ "$dyn": "book.custom.series" }` or `{{book.title}}` tokens — and
`SectionList` resolves it with `resolveDynamicSettings` (`features/site/dynamicSources.ts`) from `SectionPageContext`
(book: `BookDetail`, category: `MainSite`, page: `PageView`), so renderers only ever see plain values. Never render a raw
setting value in Studio UI without `displayValue()`; code reading setting values as text must tolerate `$dyn` objects.
Section › Visibility › **Hide when a connected detail is empty** (`hideWhenEmpty`). Studio's Content tab offers
**Connect to a detail…** (`studio/StudioConnect.tsx`).

**Alternate templates (2.8):** extra book/collection page layouts — list in root-only `design.alternateTemplates`, each on
surface `productPage~<id>` / `collectionPage~<id>` (`features/site/templateAlternates.ts`; layered storefront → default →
alternate by `designModel`). Books pick one with `book.templateId` (Books › edit › Categories & tags › **Book page
template**), categories with `category.templateId` (Navigation › Shop categories › Edit). Studio: Page layout › template
card (New template from this one / Rename / Delete); the preview URL carries `?template=<id>`. Collection alternates carry
sections only. Use `bookTemplateSurface` / `categoryTemplateSurface` / `sectionsSurface` — never read `design.productPage`
directly for a book's sections.

**Product information as blocks (2.9):** the buy card is the ordered list `productInfoBlocks` (on `productPage` or an
alternate template) — rules in `features/site/productBlocks.ts`, rendered by `renderBlock` in `BookDetail.tsx`, edited in
Page › **Photos and buying** › Pieces, in order (`studio/StudioProductPart.tsx`). No list = the hand-written card exactly
(`productCard.parity.test.tsx` + `__fixtures__/productCardDom.json`); a new buy-card piece needs a built-in block type and a
parity fixture refresh. `heading` and `buy` are required. Buy-card visibility reads `regionDesign` (the shown template).

**Version history 2.0 (3.1):** Theme actions › **Version history** (`studio/StudioHistory.tsx`) keeps each Publish (last 30
unpinned), `draft-latest` and named, pinned **checkpoints** (`adminApi.saveThemeCheckpoint` / `updateThemeVersion` /
`deleteThemeVersion`; pinned rows are never pruned, max `THEME_PINNED_LIMIT` 20; `draft-latest` can't be renamed or pinned).
**Compare** uses `studio/designDiff.ts` `diffDesigns` (labels from `STYLE_GROUPS`, `COPY_SCHEMA`, the registry and templates;
sections matched by id) and **Use this version's** applies `restoreItem` as one named `change`. Publish/Discard dialogs list
`summariseDiff` lines. New structured design keys with their own editor belong in `designDiff.ts` `STRUCTURAL` so they get
a readable name. Studio's `confirmNode`/`promptNode` render last so questions asked from inside a dialog open on top.

**Live sync (3.2):** while Studio is open, `useStudioPersistence` follows the private working copy (`watchWorkspace`;
the fixture fakes it with `__studioFixture.remoteSave(draft, { publish })`). `decideRemoteChange` (pure, `studioWorkflow.ts`)
ignores revisions not newer than this tab's, takes another tab's save when nothing is unsaved here, and otherwise shows the
**This design was saved in another tab or device** banner (Bring in / Use their version / Later). Remote drafts go through
`normalize` before any comparison. Never auto-overwrite unsaved edits.

**Studio Health (3.3):** Theme actions › **Studio Health** runs `studio/healthAudit.ts` `auditDocument` on the preview
iframe's own document (contrast, picture descriptions/size/weight, link names and targets, tap targets, headings, fonts,
page size, title/description) and lists findings with **Show me** / **Edit this part** (owner = the bridge's node key,
`ownerOf`). New storefront parts are covered automatically when they carry the usual `data-fm-section` /
`data-studio-target` hooks. The audit only reads the DOM; never change the preview from it except the brief Show me outline.

**Themes workspace + share previews (3.4):** Studio › **Themes** (`studio/StudioThemes.tsx`) lists the live theme, the draft,
My themes and presets with `ThemeThumb` drawings; Preview uses the canvas only (`themePreview` state, like History's
preview). Share links are `previewTokens/{token}` (admin writes; public `get` by exact token while unexpired — never list);
the storefront reads them only through `features/site/themePreview.ts` + `publicApi.getThemePreview`, never caches the
shared design, keeps it noindex and out of analytics (`trackingGuard`, `useSiteData`), and always shows
`ThemePreviewBanner`. Deploy `firestore.rules` with the frontend for share links to work.

**Scheduling & campaigns (3.5):** Studio › Theme actions › **Schedule publishing…** (`studio/StudioSchedule.tsx`,
`studio/themeSchedule.ts`) writes admin-only `themeSchedule/{id}`; `functions/themeSchedule.js` (run inside
`unpaidPaymentSweep`, every 15 minutes) publishes due entries into `settings/website.design` and switches campaigns back
at their end unless a later Publish happened. Never put scheduled designs in the public settings document, and never
apply schedules in the browser. Times are entered in Toronto time and stored as UTC ISO.

**Performance (Phase 4):** compare designs with `designEqual` (`features/site/designEqual.ts`), never `JSON.stringify`, and
keep normalisers identity-preserving (return the same object when nothing changes) so edits share structure. Heavy Studio
derivations (Find index, "changed" counts) are computed only while their panel is open. Storefront sections from the third
on use `content-visibility: auto` (`lazySections`, default on; not in preview, groups or fixed bars) — a new section with
a fixed-position bar belongs in `LAZY_EXCLUDED_TYPES`. `components/sectionPerformance.test.tsx` caps section DOM size.

**Media library (2.4).** Studio › **Media** (`studio/StudioMedia.tsx`) lists admin-only `media/{id}` records; library
uploads (`uploadMediaImage`) store WebP copies at 480/960/1600 px under `assets/media/<id>/`. Picking a picture for a
section/block field writes its URL plus a public `${field}__media` record (Theme settings images get the URL only, but
their uploads still land in the library); render section images with `components/ResponsiveImage.tsx`
(srcset only when the record's `src` matches; plain URLs unchanged). Replace/where-used/filters live in the pure
`studio/mediaLibrary.ts`; Delete refuses a picture still in use, including in My themes or Version history. Deploy Firestore (`media`) and Storage rules with the
frontend; until then Media explains the library is off and image fields keep URL + plain upload.

Studio's **Find anything** (Ctrl/Cmd+K, `studioSearch.ts`) indexes `STYLE_GROUPS`/`COPY_SCHEMA` automatically — a new control needs a
plain-English label so shop owners can find it. Selection commands come from `contextCommands` (add one there plus a case in
`runContext` in `StudioEditor.tsx`); `>` searches commands only. Studio drafts are only ever saved through `admin/themeStore.ts`
(private `themes/workspace`; no public `draftDesign` fallback since 1.7 — never reintroduce one). **Auto-fit for phones** (`autoMobile.ts`) writes phone/tablet overrides; keep it in sync
with the phone keys the renderers read (`mobilePadding*`, `mobileColumns`, `mobileHeadingSize`, block `grid.tablet/mobile`).
Links, books, categories, pages, videos and fonts in section/block fields are **picked, not typed** (Studio 2.3): use the
field kinds `link` / `book` / `books` / `category` / `page` / `video` / `font` (`studio/StudioPickers.tsx`), which store the
same strings as before, and choose catalog books only through `selectBooks` in `features/site/merchandising.ts`. Saved
designs must keep rendering identically (`catalogSources*.test`), and `sectionFieldKinds.test.ts` rejects url-like `text` fields.

1. **Read `docs/THEME_EDITOR.md` first**, plus the whole section/block system —
   `studio/StudioEditor.tsx`, `ThemeEditorExtensions.tsx` (the `SECTION_REGISTRY`),
   `SectionComponents.tsx` (renderers), and the `(Sections as any)[section.type]`
   mapping in `components/sectionRender.tsx`. The files are big; budget for that instead of
   guessing.
2. **Honor the full section contract.** The storefront resolves renderers by the
   registry `type` name — a registry type with no identically named renderer
   renders nothing. The registry and `SectionComponents.tsx` renderers are
   currently at parity; keep them in lockstep. Rendered sections/blocks also carry stable
   `data-fm-section` / `data-fm-block` edit hooks for template-aware preview selection, and section settings support scoped CSS. Adding/fixing a section means:
   registry schema **+** matching renderer **+** storefront mapping **+** library
   entry **+** verify it actually shows on the live storefront, not just the
   editor preview. The single section library is Studio's registry-driven
   **Add section** dialog.
   Parity is also enforced by a permanent test
   (`src/app/components/sectionParity.test.ts`). Custom pages can carry their
   own section stacks via dynamic `page:<slug>` templates
   (`buildPageTemplates` in `ThemeEditorExtensions.tsx`), and full-theme
   presets can bulk-apply a `global` token record (see the
   "Punk" entry in `THEME_LIBRARY`).
   Draft management is explicit: the top bar shows Live/Draft/Unsaved, and
   **Discard Draft** must reset the persisted working copy plus local history
   without modifying the published `design`.
   Visual and feature controls expose **All pages / This page only** scope.
   All-pages writes must update every static/dynamic template while preserving
   its page-specific section stack.
   Studio composition blocks may nest three levels, carry breakpoint-specific
   grid/alignment/visibility overrides, and link to `design.sharedBlocks` for
   synchronized reuse across compatible section renderers. Preserve local placement overrides when editing a linked
   source, and keep recursive operations immutable and depth-guarded.
3. **Work the roadmap, complete a milestone end-to-end.** Pick a checklist item
   from the roadmap in `docs/THEME_EDITOR.md` (sections-everywhere, more section
   types, live-preview/UX, theme management), finish it fully, then **tick it off
   and update the doc** in the same PR. Prefer one milestone done completely over
   several half-done.
4. If a request is open-ended ("enhance the theme editor"), state which milestone
   you're taking and why, then take it all the way — don't stop at a cosmetic
   tweak.

When prompting this agent, naming a specific roadmap milestone gets the most
complete result.

> [!IMPORTANT]
> **Everything shopper-facing must be editable in Studio — nothing "built into the site".**
> Any storefront element (box, row, link, heading, text) needs a Studio control to hide/show it
> and its words in Text & labels (`COPY_SCHEMA`). Add the toggle to `STYLE_GROUPS` in
> `studio/styleSchema.ts` (default = current behaviour) in the same change that adds the element.

> [!IMPORTANT]
> **Sentences that reach shoppers indirectly are copy too.** Error messages (`new Error("…")`),
> notices (`setNotice`/`setError`), `window.prompt`, SEO titles/descriptions, template-literal
> `aria-label`/`alt`s and renderer word-fallbacks must all come from `getCopy()` (Studio › Text & labels —
> groups *Checkout*, *Order tracking*, *Reviews*, *Sections*, **Site & sharing**) or, inside
> `SectionComponents.tsx`, from `sectionFallbacks.ts` (`fb("Type.field")`, each backed by a Content
> field; use `??` so clearing a field blanks it). `noHardwiredMessages.test.ts` and
> `components/sectionFallbacks.test.ts` enforce this; `designerCoverage.test.ts` also rejects literal
> `rgb()/rgba()/hsl()` (use `rgba(var(--accent-rgb, …), a)` or a design key). Behaviour numbers
> (low-stock thresholds, recently-viewed count, search-result cap) and the no-photo placeholder image
> are Studio › Style controls read with `designNumber()` / `placeholderImage()`. Site name, default
> title/description and share image live in Text & labels › **Site & sharing** and Style › Logo &
> wordmark › **Share image**; `lib/seo.ts` reads them via `setSiteIdentity` (published by `useSiteData`).
> No sample books or announcements are shown to shoppers; empty sections show their "how to fill me" sample
> only in the Studio preview (`sampleInPreview`/`sampleHtml`, guarded by `components/noSampleContent.test.tsx`).
> Footer policy link/page titles are Text & labels › Footer (`policyTitle*`).

A Studio › Style control is not done until it visibly changes the live preview on every surface that shows the element: card title/price and small-print rules come from the shared `features/site/StorefrontOverrides.tsx`, which every storefront root that writes its own token `<style>` (MainSite, BookDetail, `StorefrontThemeStyle`) must render; `storefrontOverrides.test.ts` enforces this and fails on any Style control nothing reads.

New storefront regions must carry `data-studio-target` + `data-studio-label` so clicking them in the Studio preview opens their settings (see CLAUDE.md › Click-to-edit in the preview).

Studio's announcement, header, navigation and footer are listed in **Page layout**'s Header / Footer groups
(the separate Shared layout tab was retired in 1.5; old `tab=shared` links open Page layout). In Edit mode, double-click plain text in the
iframe (or focus its edit hook and press Enter), then choose **Done** to commit
one undoable draft change or **Cancel** / Escape to restore it. Typing keeps the
preview stable; Save, Publish and Exit wait until the edit finishes. Announcement,
wordmark, masthead and footer labels edit their existing Studio fields. Linked
block text updates its shared source while placement stays local. Unsupported rich content
and templated labels open the inspector instead of flattening their content.
Browse mode restores normal interaction and removes editing focus hooks.

Studio canvas tools include a contextual section/block toolbar (Edit, Move up/down,
Duplicate, Hide, Delete and supported Add block). Plain-text clicks select on the
canvas without opening the inspector; Edit opens it. Structural actions on inherited
shared children stay unavailable, while their text edits still update the source.
Double-click supported rich-content fields for bold, italic, underline, links,
paragraph/heading style and alignment. Unsupported embeds/styles keep the inspector
path; formatted commits are sanitized and one undoable draft action.
**Spacing** exposes padding handles and renderer-supported gap handles. Dragging snaps
to 4px (Shift = 1px), arrow keys adjust values, and Escape cancels. The active preview
size controls desktop/tablet/phone scope; Reset removes that size's overrides. Numeric
spacing fields also live in Layout & style. The shared renderer applies padding once
at the content box and carries the same responsive overrides onto the storefront.

## Storefront look (Riso Noir)

The public site defaults to Riso Press on black/white with a flare accent. Keep it token-driven:
no literal colours in `RISO_STOREFRONT_CSS`, RGB triplet variables stay comma-separated, and any new
shopper-facing string needs a `COPY_SCHEMA` entry + `getCopy` call so it is editable in the theme
editor (see `docs/THEME_EDITOR.md` › Riso Noir). Payment UI stays conventional and legible.

Colour schemes (Studio › Theme settings › Colour schemes) are the way to give one part of the shop
its own palette: a scheme's roles become `[data-scheme]` token variables (`schemeCss` in
`features/site/colorSchemes.ts`, emitted by `StorefrontOverrides`). New storefront parts should read
the shared tokens (`--bg-color`, `rgb(var(--fg-rgb))`, `var(--surface)`, `var(--accent)` …) rather
than fixed design keys alone, so a scheme reaches them; new book cards carry `fm-card`. Never change
how a saved scheme without `v: 2` renders — `colorSchemes.test.ts` guards that.

## Product page

The book page is the Riso "catalogue card" layout; every part of it is a `pdp*` control in Studio ›
Style › Book page · buy box & details (see CLAUDE.md). Trust-signal lines were removed on purpose.

## Public storefront readiness repairs (2 October 2026)

Public designer coverage: Wishlist, Customer account and Order tracking have Studio canvases and section stacks. `features/site/storefrontRegions.ts` owns the public region manifest, responsive styling and click-to-edit hooks; its categories are generated in `studio/styleSchema.ts`. Add new optional regions there and attach `regionProps` in every supported renderer layout. Required commerce/consent regions support presentation controls without hide toggles. Page-only region writes merge with root settings; product overrides must retain precedence over catalog defaults. Keep phone region overrides in `autoFitRegions`. See `docs/THEME_EDITOR.md` for the page-by-page coverage and verification limits.

Public product links retain unique slugs and use immutable book IDs when slugs collide; catalog records are never rewritten. The storefront reads the entire paginated catalog and the sitemap uses the same route resolver. Unknown URLs show editable recovery content. Custom pages share the support/policy footer, with **Show page footer** in Studio > Style > Custom pages.

Phone navigation (`MobileStorefrontNav`, shared by the homepage and standalone page/product header) defaults to a sideways-scrolling row of tabs (`mobileNavStyle: "tabs"`, size `mobileNavTabSize`); a category with sub-categories is a `NavDropdown` tab like the desktop header. Studio > Style > Header & announcement bar > **Phone navigation style** switches to the keyboard-accessible disclosure menu (`"menu"`, label Text & labels > Header > **Mobile menu**). **Show phone navigation** controls visibility; existing header visibility controls apply inside both. Missing-page visibility controls live in Style > Custom pages; words remain in Text & labels > Custom pages & 404.

Checkout rejects placeholder/wrong-mode publishable keys and disables payment until an inline Stripe Element is ready. Teardown is idempotent and exception-safe. Admin payment readiness reports invalid keys. Server totals and webhook-only Stripe-paid-order/inventory authority are unchanged. A production payment is still unverified until the owner configures valid Stripe credentials and completes a sandbox order, webhook, refund, email and fulfillment walkthrough. Public placeholder content still needs owner review.

## Admin Overview (7 October 2026)

**Overview layout** (`AnalyticsDashboard.tsx`, panels in `Overview{Parts,Sales,Marketing,Customers,Stock}.tsx`):
period control (+ Refresh) → compact **Ready to sell?** strip (`ReadinessStrip`; "N of M ready", only open checks listed,
done ones under *Show completed*, hidden when all pass; `launchReadiness.ts` + `readinessProgress`) → two KPI rows → "To do today" beside
newest orders → Revenue/Traffic chart (every day filled, *Compare with the period before*) → **Dig deeper** tabs
Sales · Marketing & traffic · Customers · Stock. Keep new Overview content inside those groups.
Everything sales-related (revenue net of partial refunds, orders, AOV, **conversion = paid orders ÷ visits**, chart revenue)
comes from real paid non-test orders (`overviewInsights.ts`); the webhook-bumped `analytics.orders/revenue` are not read.
Orders and traffic share calendar-day windows (`periodKeys`, UTC day keys like the `analytics/<date>` docs); all orders/books are
loaded (`getAllOrders`, `getAllBooks`), traffic via `getDailyAnalytics` (400 days). Traffic maths is in `overviewTraffic.ts` (pure, tested).
Marketing/Customers/Stock load carts and back-in-stock sign-ups only when opened.
**Storefront signals** (`funnelApi` in `lib/commerce.ts`, guarded by `lib/trackingGuard.ts`: analytics consent, not Studio preview, not a signed-in
admin): daily `analytics/<date>` docs get `increment()` merges for `visits`, `funnel`, `categoryViews` plus `sources`, `devices`
(from `trackSession`), `bookViews` (`trackProductView`) and `searches`/`noResults` (`trackSearch`, personal-looking terms dropped via
`cleanSearchTerm`). `firestore.rules` caps those maps and lets only the admin read `analytics`. **Deploy rules before the frontend.**
New panels say "Not recorded yet" until data exists — never a made-up zero.

## Pre-orders

A published book with `preorder: true` sells before its `publishDate` (see CLAUDE.md › Pre-orders). The rules live once in
`src/shared/preorder.ts` (the Functions use its generated copy `functions/shared/preorder.js`; `pnpm run build:shared`). Pre-orders never change
stock, price or payment authority; the server stamps `preorder`/`releaseDate` on order lines from the catalog, and the
**Awaiting release** queue plus `labelProblem` keep parcels back until release or **Ready to ship now**.
