# Feature notes: src/app/admin/CLAUDE.md

The dated feature notes that used to live in `src/app/admin/CLAUDE.md`, kept verbatim. That guide holds the standing rules and is
loaded whenever work happens in its folder; this file is read on demand. Find a feature's section by its heading (Grep).
Add new feature notes here, newest last, and put any new must-follow rule in the guide itself.

## Inventory app link (11 October 2026)

**Page removed (15 November 2026, Julian):** the stockroom lives inside the one admin, so Inventory › Inventory app link
(`InventoryLinkPanel`), its sub tab (`#inventory/link` now opens Inventory) and every alert that sent the owner there are
gone; `inventoryLinkAlerts` keeps only the refused-label alerts (action `order`). The server side below still runs
(sign-up starts it, `signup/shopMaker.js`), the admin still reads `links` for the read-only stock guards, and a single
book is matched from its Stock and sales tab (`linkNewBook`); a product with editions is matched edition by edition there
(16 November 2026: `EditionMatches`, `printedEditions`, `guessEdition` in `StockroomBookPanel.tsx`; editions of one product
may share a stockroom book, other products may not, same rule as `validateLinks`). The notes below describe the server and the old page.

The shop and the inventory app (`lyricalmyricalbooks/LMB-PLATFORM (apps/stockroom)`, Firebase project `lmb-test-stockroom`) share sales
and stock; the contract is `docs/INVENTORY_LINK.md` (same file as the inventory repo's `docs/website-link.md` — change both).
**The inventory app is the master count** for every linked edition; nothing here is a payment path.
- **Transport (plan 1.21):** the inventory app lives in this shop's project, in its own named Firestore database
  (`stockroom`, `SHOP_STOCKROOM_DATABASE` in `functions/shopConfig.js`). Functions open it on the project's own Admin app
  (`functions/inventoryLinkStore.js`, the only code that touches it; never `(default)`), so nothing is granted. The Connect
  card shows the grant steps only for `not-granted` (access removed); `no-stockroom` means the shop has no stockroom yet.
  `IAM_URL` and `INVENTORY_APP_URL` (`<project>-stockroom.web.app`) come from the shop profile.
- **Sales → app:** `onOrderInventoryPush` (any write to `orders/{id}`) and the 5-minute `inventoryLinkSweep` write
  `websiteOrders/{orderId}` in the inventory project. `functions/inventoryLink.js` `orderFootprint` counts physical copies of
  linked editions per order (box sets as their parts, minus `restockedItems`/`partialRestockedItems`), never what `writeStock`
  happened to do. The website's own record `inventoryPushes/{orderId}` (server-only, deny-all rule) is written first; links are
  frozen per order line. Orders count from the owner's start day (`startDay`, then a backfill). Section 3 › **Send older orders too**
  moves it earlier only (`startSales` again): `markPastOrders` stamps `websiteLink/website.pastFromAt` first (informational), then the
  backfill restarts. A later day is refused. The app brings every order in by itself (no "Bring them in" step): sales typed in
  by hand are linked, unclear ones wait under Needs you; its Storage check proves each book moved to Firestore intact.
- **Stock → website:** the app publishes `websiteStockFeed/{book}`; for each linked edition the sweep sets
  `max(0, min(feed.base − Σ inventoryPushes.net[book], feed.onHand))` (`stockPlanFor`), per book in one transaction that skips a
  book changed after the run started, with an `inventoryLog` row (reason "Inventory app"). Automatic runs (owner switch, every
  15 min) hold big changes, untracked books and books with no print run; the owner's confirmed preview applies them.
- **Postage from the app:** `app.shipment` on the inbox doc → `applyAppShipment` attaches tracking (`trackingSource:
  "inventory-app"`, `order-operations.externalLabel`) or dispatches with `externalDispatchProblem` (`functions/fulfillmentGuard.js`,
  parity with admin `dispatchProblem` in `dispatchGuard.parity.test.ts`; stricter on open cancel requests). `labelProblem` refuses a
  second website label. Refusals reach the app (`shipmentReply`) and the admin alerts (`shipmentIssues`).
- **Shared piles:** editions of one book linked to the same inventory book (signed/unsigned) share their copies
  (`functions/stockPools.js`): `readBooks`/`stockChanges` move every edition of the pile, `reserveStock` holds against it.
- **Counting on / no count:** a confirmed Apply turns `trackInventory` on for an `untracked` row even when `to === from`.
  A matched book with no count (`no-feed`, drop-down shows no "(N on hand)") is one the inventory app hasn't published;
  the app moves books left in its old storage over by itself on open (`_fbAdoptBook`).
- **Linked stock is read-only on the website:** `inventoryApi.adjustStock` refuses (`reason: "linked"`), `adminApi.updateBook` keeps live
  stock (`lockLinkedStock`), the editor/catalog/edition dialog show "Counted in the inventory app", CSV import skips it.
- **Admin:** Inventory › **Inventory app link** (`InventoryLinkPanel.tsx`, pure helpers `inventoryLink.ts`): connect → match books →
  send sales → preview/apply stock → automatic. Server ops are `createStripeCheckoutSession` `action: "inventoryLink"`
  (`functions/inventoryLinkAdmin.js`). Link state is admin-read `systemStatus/inventoryLink`; alerts in `adminAlerts.ts` `inventoryLinkAlerts`.
- **Safety rules from the first review (follow-up PR):** stock is applied only when the catch-up recorded every order that may
  have changed (`catchUp` `complete`; a full page resumes from `catchUpResumeAt`) and any re-send after new matches finished
  (`relinkBatch`, cursor `relinkCursor`). App labels are refused while `operations.labelPurchasePending`. Confirmed Apply turns
  `trackInventory` on only when every edition is a matched printed one (`untracked-mixed` hold otherwise); a `_` link on a book now
  sold in editions holds (`now-has-editions`). Removing matches never needs the inventory app (Unmatch all). Order detail ›
  **Remove the inventory app label** (`fulfillmentAction("clear_app_label")`). Waiting orders age by `pendingSince`.
- **Switching apps (23 October 2026):** the rail opens with **Website · Inventory** (`admin/AppSwitcher.tsx`, pure rules
  `admin/appSwitch.ts`, shared with the inventory app's `src/lib/app-switch.js`; docs/INVENTORY_LINK.md › Switching between the
  apps); phones/tablets also get an **Inventory ↗** pill in the top bar (owner's ask: one tap on the phone). Each app names its
  tab (`lm-website-admin` / `lm-inventory-app`); a click goes to the tab this page opened before, else `window.open("", name)`
  (which also finds the tab that opened this one), else a new one — never `opener.focus()`, which browsers ignore (opener
  kept on purpose for the name lookup), and a deep link changes only the
  `#fragment` (`#orders/<id>` here, `#website-order=<id>` there) so neither app reloads. Installed apps (standalone/TWA) use the
  plain link so the phone hands it over. The count is `pendingImport.count` (null = link not connected, no badge), set with `startDay` by
  Dashboard's alert check (`setInventoryLink`). Order detail's toolbar has **See it in the inventory app** only for orders the
  link sent (`orderInInventoryApp` = the server's `countsForInventory`) with printed books.
- **One to-do list and new books (25 October 2026):** docs/INVENTORY_LINK.md › One to-do list and new books. The sweep reads
  `websiteLink/app` every run (`todo` → `state.app.todo` via `cleanAppTodo`; `linkRequests` = the app's "Add to the app", applied by
  `linkRequestPlan` in a transaction with Match these' guards, answers in `state.appLinkReplies` → `websiteLink/website.linkReplies`),
  writes `websiteLink/website.todo` (`websiteTodo`: owner holds, open matches, app-only books; only when its `stable` signature
  changes) and, hourly with the match check, `websiteLink/catalog` (`shopBooksForApp`) and `state.appOnlyBooks` (`appBooksForShop`).
  A link added there sets `status.relinkPending` too so the run's own relink can't clear it. Admin: alerts `inventory-app-<id>` (action
  `inventoryApp`, button opens `INVENTORY_APP_URL + appHash` through the switch) and `inventory-link-app-books`; Inventory app link ›
  **In the inventory app, not in the shop** › **Add to the shop** (BookEditor `prefill` + `onCreated` → op `linkNewBook`, draft only) /
  **Not for the shop** (`ignoreAppBooks`, Undo = `unignoreAppBooks`). The app's list price reaches the website (`projectInventoryCatalog`
  `price`); a draft gets it only in CAD (`shopDraftFrom`).
- **Book details in step + one search (27 October 2026):** docs/INVENTORY_LINK.md › Book details in step, and one search. The hourly
  match check also writes `websiteLink/catalog.linked` (`linkedForApp`), `state.detailDiffs` (`detailDifferences`, the rule both apps
  share, pinned by `docs/link-details-fixture.json` in both repos) and `state.appBookIndex` (`appBookIndex`). Inventory app link ›
  **Details that differ from the app**: **Use the app's** (op `applyDetail`: re-reads both sides, refuses a changed signature, writes one
  field via `detailPatch`, stamps `detailsChangedAt` so the next sweep refreshes the app's copy) / **Leave as is** (op `keepDetail`,
  `keptDetails { id: signature }`); opening the page runs op `checkDetails`. Alert `inventory-link-details`. Admin search
  (`GlobalSearch` `appBooks`/`appConnected`) adds **In the inventory app** rows (`matchAppBooks`, `inventoryBookUrl`) and **Search the
  inventory app for “…”** (`inventorySearchUrl`); deep links into the admin: `#search=<text>` (`searchFromHash`, opens the search and puts
  the page's address back) and `#catalog/book/<id>` (route `bookId`, opens the book editor, address becomes `#catalog`).
- **Deploy** Firestore rules + Functions with the frontend. Local tests use in-memory fakes (`functions/inventoryLink.fakes.mjs`);
  they don't prove the IAM grant, the deployed trigger or the inventory app's import.

## Riso Press admin design system

`src/app/admin/riso/` implements the published **Riso Press design system**
(artifact https://claude.ai/artifact/MvJwSgL7vE4vExRKaC9Gph): newsprint/ink palette, flare
`gold` primary fill with **ink** text (never lighten it), `gold-text` for flare words,
square corners, 2px ink outlines on objects and hairlines inside lists, flat offset
shadows by day, warm-grey night mode, Anton / Archivo / DM Mono, status = glyph + word.
If tokens change there, update `riso.css` to match.

**One admin look (10 November 2026, Julian):** the admin has a single look, **Colophon** (warm cream page, white tiles with
22px corners, ink pill buttons, a light `#e6e3dc` rail whose open item is a white pill, Archivo + DM Mono). There is no
look choice: no avatar-menu switch, no picker in Choose your look or setup mode, nothing in `localStorage`. Every admin
colour is a `--rp-*` token in `riso/adminThemes.css`: the base block, then `:root[data-admin-look="colophon"]` by day and
night (set by `riso/adminLook.ts` `applyAdminLook`, by `setup.html` and by the stockroom's `index.html`, so dialogs outside the shell follow
it). Chrome rules are the last layer of `pressroom.css` (`:root[data-admin-look="colophon"]`); the stockroom uses the same shared copies. Old
`adminLook` values on press records are kept in the data and ignored. `riso.css`, `adminCompat.css`, `studio.css` and
every other admin stylesheet name no colour: `riso/adminThemes.test.ts` fails on one and checks words against their
backgrounds (4.5:1) by day and night. A new colour is a new token with a day and a night value. `--rp-legacy-*` are the
old day-only utility remaps in `adminCompat.css`; inline colours in admin TSX (email previews, photo crop) are not covered yet.
Shop website templates are separate and stay customizable in Studio.

**Five-item menu (28 October 2026, plan 1.27):** the rail shows `MENU` from `riso/nav.ts`: Home, Orders (orders,
customers, discounts, gift cards, messages), Books (books, inventory, reviews), Design, Settings (the Settings pages).
`sidebarItems` turns it into five `NavEntry`s whose id is their first page; the item holding the current page
(`menuItemFor`) lists its pages under it with their own counts, and its badge is their sum. NAV still lists every page
for titles, search and routes; `nav.test.ts` checks every page sits in exactly one item.

**Pressroom (22 October 2026, the owner's concept A, https://claude.ai/artifact/AR9vcvX5mR5JNCDHeBpFte):** the last layer of
`riso.css` ("Pressroom") restyles the whole admin: cream page, 232px ink rail (`--rp-rail*`; "Website admin" under the wordmark, 16px line icons in one column (faint, label colour on hover/current), active item
cream, `data-nav` on each item, Orders badge red), 64px top bar with a hairline (search, "Shop open" as glyph + word, round
ink avatar), 72px Anton titles, 40px underlined page tabs, figures as a ledger (2px ink rule over mono labels/36px mono
values), cards as flat sheets (1px border + 2px ink top rule, no shadow; every `--rp-shadow*` is `none` except
`--rp-shadow-float` for dialogs/menus/toasts), 36px flat sentence-case buttons, 28px chips (ink when chosen), mono table
heads with 56px rows, rounded tinted badges, alerts as tinted lines with an underlined text action. Restyle through these
classes; don't bring back shadows, offset boxes or uppercase buttons. The top bar holds only search, shop status and the
avatar menu (View site, Help, appearance, Log out live in that menu; Add book is on Books), plus the Inventory app pill below 1024px; the rail has no account card.
Every Pressroom selector is scoped `.rp:not(.studio-editor)` so Studio keeps its own look; keep new layer rules scoped the same way. Overview draws its own
masthead: `Dashboard` skips `PageHeader` there and passes the alerts through `PageAlertsSlot` (`riso/components.tsx`), so
`OverviewBoard` renders title + period chips → alerts → tabs → figures with the updated line and board actions under them.

- `riso.css` — semantic `--rp-*` tokens (light + night) and every `rp-*` component
  class; reduced motion, 44px coarse-pointer targets, visible focus, print.
- `components.tsx` — AppShell, Sidebar, Topbar, PageHeader, Breadcrumbs, SectionCard,
  SectionHead, MetricCard, buttons, IconButton, TextField/TextArea/SelectField/
  SearchField, Toggle, Checkbox, StatusBadge, DataTable (row states, sticky head),
  FilterBar, Pagination, Tabs, TabBar, Dialog/Drawer/ConfirmDialog (focus trap, Escape,
  focus restore), `useConfirm()`, ActionMenu, Toast, SyncChip, Empty/Loading/ErrorState,
  SaveBar. `shellParts.tsx` — GlobalSearch, ActivityLogDialog. `nav.ts` — nav config.
- `src/app/lib/useFocusTrap.ts` — shared by admin dialogs and the storefront cart drawer.
- **Sidebar:** `sidebarItems(NAV)` (`riso/nav.ts`) shows each Settings child as its own top-level item (`settings/<page>`,
  own icon, `section: "Settings"` heading); `NAV` keeps the nested shape for page titles and admin search. What's new
  (`admin/WhatsNew.tsx`) is a one-line sidebar button (latest title, unread dot via localStorage `lm:whats-new-seen`)
  that opens every note in a Dialog.
  Settings › **Email sender** is the one email page (`settingsTab: "notifications"`, `NotificationEditor`); the old
  `communications` id/route (`#settings/communications`) opens the same page and is no longer a separate menu item.

**Admin address bar:** the page on screen lives in the hash (`admin/adminRoute.ts`, pure + tested): `#orders/<id>`,
`#settings/payments`, `#customers`, `#gift-cards/<id>`, `#designer?…` (Studio). `Dashboard.tsx` reads it at boot and on
Back/Forward, writes it on every page change (switching orders replaces, new pages push) and names the browser tab.
Back/Forward never close the book editor or Studio (the address is put back). Add a new admin page to `ADMIN_TABS`.

**Migrated (built from these components):** shell, Login, Reviews, Activity Logs,
Orders list + detail, Overview, Books catalog, Discounts, Settings › General,
Payments, Shipping (profiles/zones/rates + dialogs), Notifications (+ Inventory sync). `Dashboard.tsx` renders migrated pages
outside the legacy wrapper via its `migrated` flag — add new ones there.

**Home, "One list" (22 December 2026, Julian picked design A):** `HomeHead` (greeting + one line that sums the day up) → `SetupStart` → `HomeToday` or `HomeServices`, all in `overview/home.css` (`.rp-home-*`). To do is one card, `TodoList` in `OverviewParts.tsx`: it reads `RunRow` props, puts urgent kinds (`TODO_TONE`) first, colours only the first urgent line orange, shows five and folds the rest. The shop's alerts are drawn inside it (`AlertsPage onHome`, urgent ones above the jobs, reminders below, through `AlertPartContext`), and `TodoCap` around Home shares the total with the greeting, so never draw a job outside the list. Before the shop opens, the guide sits beside `ShopPreviewTile` and To do hides while empty; once open, Grow your shop is drawn under the figures through `growSlot`. The till and Connect Google are slim lines at the foot.

**Home (11 November 2026, admin clean-up):** the menu's first page (`overview`) is `overview/HomePage.tsx`: Get started (`SetupStart`), the Connect Google prompt and `HomeToday`. It reads only settings (launch checks), every order, every book and `getAdminBadgeCounts`; the To do counts are `homeTodoCounts` (pure). The old widget board (`AnalyticsDashboard.tsx`, `OverviewBoard.tsx`, `overviewBoard.ts` and its 84 widgets) had no way in once Analytics got its own page, and was removed with the panels only it drew; Home's download went from about 720 KB to about 60 KB. Saved boards in `adminPrefs/overviewBoard` are left in the data, unread. Analytics lives in `analytics/AnalyticsPage.tsx`. The notes below about periods, traffic and signals still describe the pure rules (`overviewRange`, `overviewTraffic`, `overviewInsights`…).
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

**Not yet rebuilt** (still legacy markup, styled by the scoped compatibility layer in
`theme.css` under `.admin-reso[data-admin-theme="reso"]`, which maps old dark utilities
and violet/blue accents onto Riso tokens): the theme editor's panels. (Taxes is Riso now.)
The order page's return panel opens with a four-step tracker (`returnStepsDone`, `.fw-return-steps`). The Book editor and catalog are Riso components plus `admin/books.css`.
**Admin UX pass (19 October 2026):** top bar `ShopStatusMenu` (`riso/shellParts.tsx`: Shop open/closed/Checkout paused, Close/Open
the shop through the existing confirm, Store status settings); Help and appearance are also in the avatar menu; search opens from a
magnifier on phones. Alerts have their own page (`#alerts`, `AlertsPage.tsx`, 12 November 2026): no banner stack above pages; the top bar's `AlertsPill` (`AdminAlerts.tsx`) shows the count and opens it, urgent first, each a To do style tile with Hide for now (`useAlertDismissals`, shared by both). Fixture: `admin-fixture.html?alerts=1&page=alerts`. `DataTable` `stackOnPhone` turns rows into cards at ≤767px;
Riso buttons take `busy`. Settings pages group cards with `admin/settingsLayout.tsx` (`SettingsTabs` sub tabs, one `SettingsGroup` panel per topic,
`HowTo`, `friendlyError`); Email/Reviews/Messages errors go through
`admin/plainError.ts`, sign-in errors through `admin/loginError.ts` — never show raw `err.message` in admin. The order page lays itself
out by its own width (container query on `.fw-detail` in `fulfillment.css`).
**Sub tabs (owner's preference, 20 October 2026):** split a long admin page into sub tabs (Riso `Tabs` + `TabPanel`) rather than
one long scroll: Settings › General / Payments (`SettingsTabs`), Email sender (Emails · Sending setup · Deliveries). Panels stay mounted (`hidden`), so unsaved edits survive a switch and one SaveBar covers every tab;
mark a tab with edits with `unsaved`. Tab ids must be unique on the page (`rp-tab-<id>`). Overview and Design are out of scope.
The open sub tab is in the address bar (`#settings/general/visitors`, `#inventory/link`; the first tab has no slug): add a page's
tabs to `SUB_TABS` in `adminRoute.ts` and take `subTab` / `onSubTabChange` through `useSubTab` (`settingsLayout.tsx`); switching
replaces the history entry, and an alert's button opens the tab holding its fix (`alertRoute` in `adminAlerts.ts`).
**Settings look (22 October 2026, owner):** every Settings page renders inside `.rp-settings` (ShopSettings root): cards are flat ruled rows (no box/shadow), the fold chevron sits at the row's right end, buttons are flat and sentence case, `HowTo` is one underlined toggle (`.rp-howto`), `SettingsGroup` has no line under the tab. A card `description` is one short line (≤70 characters, `settingsWording.test.ts`); no explanatory paragraphs, no `rp-kicker`.
Never wrap `rp-*` chrome in `.admin-light` — its `aside button` / `input` rules override
it. Don't add new compat rules for new work; compose the components instead.

## Publisher fulfillment desk (2 October 2026)

Orders reads the full paginated catalog of orders and private `order-operations` records.
Queues: Needs attention, Ready to pack, Ready to ship, In transit, Completed, Unpaid and All orders; oldest first.
Address review, country/province diagnostics, customer-confirmed corrections, item packing checklists, holds,
parcel presets (browser-local), batch packing with individual results, combined pick lists and separate packing slips
prepare orders for explicit tracked dispatch. Labels never dispatch an order. Terminal/refunded orders cannot be prepared.
Payment remains webhook-controlled; the order detail no longer offers Mark as paid. New internal notes and operational
history live in admin-only `order-operations`, never the guest-readable order. Older public activity is not migrated.
Private document ID reads and collection listing need no composite indexes. Deploy Firestore rules before the frontend.
Deploy updated Functions with the frontend: label requests recheck preparation and claim money-spending purchases
transactionally; uncertain purchase failures stay locked for Shippo reconciliation to prevent duplicate charges.
Address correction is disabled after label purchase. Stripe totals, inventory and refund authority are unchanged.
**Labels from Stockroom › Shipping (11 November 2026):** the label step's state lives in `useLabelPurchase.ts`, used by
OrderDetail and by `stockroom/ShipLabelDialog.tsx` (LabelBuyer without "Ship without a label", plus a confirm before
`buyCanadaPostLabel`). A waiting row whose number is a website order (`shopOrderId`, `getOrderById`) gets **Buy label**;
`joinShopOrders` drops rows whose order has a label or left, since the stockroom hears of it later. No new server path,
rule or stockroom write. Fixture: `admin-fixture.html?page=stockroom/shipping` (WEB-1041 ready, WEB-1042 not packed).

## Fulfillment workspace UX repair (2 October 2026)

Order detail uses one sequential FulfillmentWorkbench: shipping address, books to pack, shipping/dispatch.
Only the current step exposes its primary action; completed address details expand in place. Parcel setup
and tracked dispatch use focused Riso dialogs; preset naming is collapsed. Holds and refunds are under
More order actions, with refund details and explicit final confirmation. Customer/payment summaries are
secondary; activity and internal notes are collapsed. Phones render order cards and a Work queue selector,
with Filter & sort in a dialog. Batch packing asks for confirmation and retains per-order outcomes.
The private operations, label purchase safeguards, payment authority and server data contracts are unchanged.

## Admin improvement pass (10 October 2026)

- **Inventory:** every stock edit goes through `inventoryApi.adjustStock` — a transaction over pure `planStockChange`
  (`inventoryInsights.ts`): −/+/receive/undo apply a delta to the live count; a typed count refuses if the live count moved
  unless confirmed. Writes only `stockLevel` / that edition's stock + an append-only admin `inventoryLog` row (reason).
  Rows are per edition; box sets, gift cards, digital and untracked are read-only. 0 → >0 warns how many `stockAlerts`
  will be emailed. Cost prices live in admin-only `inventoryCosts/{bookId}` (never on public books). Low-stock line:
  `lowStockThreshold(settings)` (`settings/website.inventory.lowStockThreshold`, default 5). The old-shop stock copy was
  removed; Inventory › **Inventory app link** replaced it. "Can it run out" rules for Overview: `admin/stockRules.ts`
  (tracked only when `trackInventory === true`).
- **Orders:** desk refreshes only while visible and merges `onChanged(order)` (fired only on real changes) instead of
  reloading; J/K, `/`, Esc. One search matcher `admin/orderSearch.ts`. Deletion only for unpaid/cancelled/test orders
  (`deleteRefusal`, mirrored in the `orders` delete rule). `reconciliationPending` shows "Paid in Stripe — awaiting webhook".
  Manual orders: More order actions › Payment received — mark paid (`canMarkManualPaid` → server `markOrderPaid`).
  **Partial refunds:** `refundOrder` takes `amountMinor` + `restockLines` (`functions/partialRefund.js`); the order stays paid
  with `partiallyRefunded`/`refundedAmountMinor`, restocks only ticked lines/inspected copies; a later full refund refunds the
  rest without double restock. Partial refunds email the customer (from main's order-email fixes); not yet: rollback of a bank-failed partial refund.
  Partial returns allowed (`functions/returns.js`). Resend confirmation stamps `confirmationEmailRequestedAt`; `emailLog`
  rows carry `orderId` and Order detail lists them. Parcel presets in `settings/parcelPresets`.
- **Books:** list rules in `admin/catalogList.ts`, editor rules in `admin/bookEditorState.ts` (`editorDirty` ignores
  recalculated fields, `needsPublishReview` only on becoming published/new issues, ISBN lookup Open Library → Google Books
  fills empty fields only, weights stored "N unit"). `BookEditor` `onSave({ stayOpen })`. Import leaves stock unchanged unless
  "Set stock to the file's numbers". `bulkPricing.planPriceChange` skips gift cards / sales not below the new price.
- **Shell/Overview/Customers:** read-only order screens share `admin/ordersCache.ts` (call `invalidateOrders()` after
  changes). Nav badges: `adminApi.getAdminBadgeCounts()`. Heavy admin pages are `React.lazy`. `?debug=true` is dev-only.
  Customers: LTV net of refunds, "VIP · lapsed", marketing consent = `newsletter` minus `marketing-optout`, private notes/tags
  in admin-only `customerNotes/{sha256(email)}`. Overview › Download sales report (`salesReport.ts`).
- **Messages:** replies via `sendTestEmail` `action: "replyToMessage"` (`functions/messageReply.js`), stored in
  `contactMessages.replies`, status `replied`; paged 100 at a time with server counts.
- **Discounts/Gift cards/Reviews:** category discounts follow storefront membership (one shared copy,
  `src/shared/discountCategories.ts`; the parity test runs on the generated server copy). `/?discount=CODE` share links (`features/site/sharedDiscount.ts`,
  from `main.tsx`) pre-fill checkout; server stays authoritative. Summaries `admin/discountDescribe.ts`. Gift-card expiry:
  `giftCardAdmin` `op: "setExpiry"`. Reviews: admin-set `verified` and `featured` (Studio-editable badge/label); deleting a
  review deletes its `reviewContacts`. Review-request email `functions/reviewRequests.js` inside `unpaidPaymentSweep`
  (`review_request.enabled` default off — the editor treats missing as off — and `delayDays` default 14).
- **Settings:** `admin/settingsDirty.ts` guards leaving unsaved settings (+ beforeunload). Maintenance
  (`maintenance.enabled`) closes checkout server-side in `priceOrder` (`store_closed` → Text & labels › Checkout ›
  `coStoreClosed`); General › Store status sets it and the construction wall. Shippo origin from General › Location
  (`functions/shopSettings.js`). `nightlyFirestoreBackup` → admin-only `systemStatus/backup`. Taxes in the menu
  (`TaxesSettings.tsx`, shape unchanged). Shop alerts (Notifications › Shop alerts) = `shopAlerts.newOrder` / `.shipped` / `.dailyOrderDigest` (older `new_order_admin.enabled` is the newOrder fallback).
  `{{items_table}}` placement via mirrored `placeItemsTable`. `adminSecrets/*.migratedFromPublic` gates "rotate key" warnings.
- **Deploy** Firestore rules + indexes + Functions with this frontend. A second admin email was not added (owner must name it).

## Reports, analytics and performance (10 October 2026)

- **Days:** Overview periods, the chart, the sales report and the Orders CSV put each order on its **Toronto** day (`lib/shopDay.ts`
  `orderDay` / `shopDayKey`; `periodKeys`). Daily traffic stays on the **UTC** days `analytics/<date>` is keyed by
  (`trafficPeriodKeys`, `dailyWindow`) because `firestore.rules` fix those ids to today ±1 — a day's visitors can differ from its orders
  by the evening hours; don't change the write keying without the rules. The CSV keeps raw `Date`/`PaidAt` and adds `ShopDate`/`PaidShopDate`.
- **Shopper bundle:** `lib/analyticsKeys.ts` (`analyticsKey`, `deviceOf`, `cleanSearchTerm`) and `lib/shopDay.ts` are pure and shared; `lib/commerce.ts`
  must not import `admin/*` (`lib/shopperBundle.test.ts`). `/track` reads orders with `publicApi.getPublicOrder` (Lite SDK; `adminApi` re-exports it).
  The catalog is read `CATALOG_PAGE_SIZE` (300) books per request, published books only.
- **Sources:** an order's `referralSource` is normalised with `analyticsKey` so it joins the visit stored under the same key. Funnel `purchase` is counted once
  per real order (`funnelApi.trackPurchase`, never `isTest`/`sandboxPayment`) and `checkout_start` once per session; `publicApi.recordVisit` uses `trackingAllowed()`.
- **Overview figures:** "waiting to ship" (`toFulfil`) excludes Awaiting release and Ready for pickup and ages from payment/release; Where the money goes shows gift cards
  used/sold and a net without sales tax; automatic offers show `appliedDiscount.title`; reviews average/approved use server aggregates; the Overview loads `dailyDocsNeeded(days)` traffic docs.
- **Admin reads:** the Orders desk and nav badge refresh the newest 100 orders incrementally (`getRecentFulfillmentOrders`, `mergeNewestPage`) and fully every
  `FULL_REFRESH_MS` (10 min); an order page patches the shared copy (`patchCachedOrder`). Alert refresh failures show **Couldn't finish checking for problems → Try again**
  (`checkFailedAlert`); a failed/overdue nightly backup shows an alert (`backupAlert`, `systemStatus/backup`).
  The shell's alert/badge check runs every `ALERT_CHECK_MS` (5 min) only while the tab is visible (catches up on return), reuses an
  orders copy under `ALERT_ORDERS_MAX_AGE_MS` (`getOrdersCached({ maxAgeMs })`; the desk's refresh feeds it through `noteLoadedOrders`),
  and returning from an order re-counts from `peekOrders()` plus the last check's webhook/email-log/status reads. Discounts and Reviews
  read orders through `getOrdersCached()` too.
- **Storefront load errors:** `useSiteData` returns `loadError` + `retry`; product, custom pages and Home show Text & labels › Header › `catalogLoadError` / `catalogRetry`
  with a button, and a failed read is never `fresh` (so no "not found"/noindex).
- **Background jobs (`functions/sweepLimits.js`):** `runInBatches` runs work a few at a time and stops at a deadline. `onBookRestocked` (300 s) marks alerts `restockPending`
  and sends in batches; `backInStockSweep` (every 15 min, new) finishes leftovers while the book is still in stock. `unpaidPaymentSweep` alerts the owner before its slow checks.
  `dailyOrderDigest` reads the last 180 days (≤1500 orders) and `order-operations` only for open orders; `abandonedCartSweep` reads only the 7-day window (≤500) and
  `pruneOldCarts` deletes carts older than 30 days. `nightlyFirestoreBackup` deletes `backups/<day>/` folders older than 30 days (needs Storage delete on the bucket;
  a failure is recorded as `pruneError`). No new Firestore rules or indexes. Deploy Functions with the frontend.

## Overview analytics 2.0 + Google Analytics (13 October 2026)

- **Ranges:** `admin/overview/overviewRange.ts` `resolveRange(preset, { custom, compare })` — Today / 7 / 30 / 90 days, This month,
  Last month, This year, 12 months, Custom (clamped to today, ≤ 731 days); compare = the equally long block before or
  `lastYear` (`yearEarlier`). Toronto day keys; `trafficShift` moves a range ending today onto the UTC-keyed traffic docs
  (same as the old rolling windows); `trafficWindow` gives the UTC days `adminApi.getDailyAnalyticsBetween` reads (the
  whole comparison window, however long ago; days that can't be written any more are kept for the admin session,
  `admin/dailyTrafficCache.ts`, cleared by Start traffic counts again). Orders split with `splitRange`
  (`overviewInsights.ts`); `splitPeriods` stays for older callers. The choice is remembered per browser (`lm:overview-view`).
- **Chart:** `overviewSeries.ts` — `buildRangeSeries` (day points + the matching comparison day), `bucketSeries`
  (day/week/month, `autoGrain`), `metricValue` (revenue, orders, units, aov, visitors, conversion), `seriesSummary`,
  `monthPace` (labelled projection, shown under the headline). "Today" charts the last 7 days.
- **What changed:** `overviewChanges.ts` `whatChanged` (revenue + driver, title riser/faller/new, country, visitors,
  conversion, discount share, refunds; max 6, biggest first). **Profit/Titles:** `overviewProfit.ts` — line revenue after
  the order's discount and partial-refund share; cost = `inventoryCosts/{bookId}` (`inventoryApi.costs`) else
  `book.costPrice`; digital lines cost 0; unknown cost is left out and reported as coverage, never guessed; gift cards
  skipped. `titlePerformance` + `OverviewTitles.tsx` (Dig deeper › **Titles**, CSV). **Customers:** `overviewCohorts.ts`
  `cohortRetention`, `repeatTiming`, `newVsReturningRevenue`; **Sales:** `operations` (median paid→shipped, payment/currency
  mix) and `hourHeatmap` (Toronto weekday × hour).
- **Connect Google (platform plan 6.17):** on a shop with `PLATFORM_GOOGLE_URL`, `ConnectGoogleCard.tsx` (`googleConnect.ts`,
  `functions/googleConnect.js`) replaces the Google Analytics and Search Console cards in Visitors & Google and shows a
  prompt on the Overview and in Marketing & traffic until connected. The platform writes the same
  `settings/website.analytics.ga4MeasurementId` and `adminSecrets/googleAnalytics` fields the older cards do, so the tag
  and reports below work unchanged. `useGoogleConnect().mode === "own"` (no link) keeps the older cards. On those shops
  Email sender › Sending setup shows the "Send from" choices (Colophon's address, Connect Google, your own web address) instead of the Gmail app-password panel (`senderStatus.backup === "platform"`).
- **Settings › Google (4 November 2026):** `GoogleSettings.tsx` (+ `google.css`, pure card states in `googleHub.ts`) is
  the one page for every Google service: hero (headline, account, "n of m working" meter, chips that scroll to parts
  needing a look), **Included with your sign-in** cards (analytics, search, Shopping, email, web address: badge, two
  "what you get" lines, Google's own line, Try again or Open in Google), **Extras** as switches saved together through
  `connectLink(extras)`, then Disconnect. Listed only when `runsOnColophon()` or the platform answers (Dashboard
  `googleOn`); Visitors & Google keeps a pointer card. Switching extras off saves at once (`googleConnectApi.turnOff`, no Google trip); switching one on opens Google's page
  on the shop's one account, and another account comes back as `?google=other_account` with nothing changed.
  Fixture: `admin-fixture.html?gstate=coming|ready|connected|trouble&page=settings/google`.
- **Google Analytics 4:** Settings › General › **Google Analytics** (`GoogleAnalyticsCard.tsx`, `admin/googleAnalytics.ts`).
  Measurement ID (public) = `settings/website.analytics.ga4MeasurementId`, written only by that card (`updateSettings` drops
  `analytics` so a stale settings form can't put an old ID back); property ID = admin-only `adminSecrets/googleAnalytics`.
  Storefront: `lib/ga4.ts` loads gtag only after `googleTrackingAllowed()` (analytics consent, not Studio preview/share link,
  not the shop owner signed in — signed-in customers do count), never on `/admin`; declining later sets `ga-disable-<id>`.
  **Google only ever gets `cleanLocation()`** (origin + path + `ref`/`utm_*`/click ids): emailed links carry addresses,
  signed tokens, order keys, sign-in codes and cart ids in the query string. It is set in `config` and before every event.
  A missing ID (settings not loaded yet) keeps the queue. GA `purchase` is sent only for `paymentStatus === "paid"`. Events: router `page_view` (`Ga4PageViews` in
  App.tsx, `send_page_view: false`), `view_item` (BookDetail, once per session), `add_to_cart` (CartContext.addToCart),
  `begin_checkout` (Checkout), `purchase` (`funnelApi.trackPurchase`, CAD order totals, never test/sandbox). Reports: action
  `ga4Report` on `createStripeCheckoutSession` (`functions/googleAnalytics.js`, admin, `LIMITS.ga4`): the Functions' own
  service account token from the metadata server (scope analytics.readonly) — no key stored. Owner setup: add that service
  account (shown by **Check connection**) as a Viewer on the GA4 property and enable the Analytics Data API in the project.
  `overviewSources.ts` gives one `TrafficFigures` shape: `googleTraffic(report)` when connected, else `shopTraffic(daily…)`.
- **Reset:** Marketing & traffic › The shop's own counter › **Start traffic counts again** → action `resetTraffic`
  (`functions/trafficReset.js`, admin, typed `RESET`) deletes every `analytics/<date>` doc and records
  `systemStatus/trafficReset` (`at`, `removedDays`). Never touches orders, revenue or Google Analytics.
- Deploy Functions with the frontend. No Firestore rule or index change.

## Overview analytics 3.0 + your own visits (18 October 2026)

- **Where the files live (27 October 2026):** the Overview's files (`AnalyticsDashboard.tsx`, `Overview*`, `overview*`,
  `salesReport.ts`) are in `admin/overview/`. Helpers the Overview shares with Settings cards (`googleAnalytics.ts`,
  `bigQueryJourneys.ts`, `clarityAdmin.ts`, `dailyTrafficCache.ts`) stay in `admin/`. Four files in the folder are used
  outside the Overview too, so check those screens when changing them: `overview/overviewInsights.ts` (paid-order and
  refund rules behind Inventory, Customers, Discounts and launch readiness) and `overviewShared.ts`, `overviewRange.ts`,
  `overviewVisitors.ts` (used by `googleAnalytics.ts` and `bigQueryJourneys.ts`).
- **Owner never counted:** `lib/ownerDevice.ts` (pure). A browser is the owner's (`localStorage lm:owner-device` = on) after the
  first admin sign-in there (`markOwnerDeviceOnSignIn` in `Dashboard.tsx`, unless the owner chose "off"), via Settings › General ›
  **Your own visits** (`OwnVisitsCard.tsx`), or by opening any page with `?owner-device=on|off` (`takeOwnerDeviceLink`, first in
  `main.tsx`, strips it). `trackingGuard.neverCounted()` also refuses `looksAutomated()` (webdriver, bots, headless, speed testers);
  both the shop counter and GA4 use it. The device flag is for visits only (the owner may ring up a customer's order on it); orders
  by `SHOP_OWNER_EMAIL` are `isOwnOrder`: kept in Orders, to-dos and readiness, left out of every Overview figure (`shopOrders` in
  `AnalyticsDashboard`) and the Monday email; the owner's own carts are left out of cart stats.
- **New counters** (`lib/commerce.ts` funnelApi, all behind `trackingAllowed()`): `bookAdds`, `wishlistAdds`, `unbuyableViews` (free
  maps per book id; the bag and wishlist only emit `lib/shopSignals.ts` window events, listened to from `main.tsx`), `checkout`
  (fixed keys `CHECKOUT_STEPS`, once per step per visit/day) and `vitals` (`lib/pageSpeed.ts`: one key per visit
  `<phone|computer>_<lcp><inp><cls>`, g/o/p/n, Google's limits, PerformanceObserver only; sent at 45 s or when hidden, so visits
  closed sooner are often lost). `firestore.rules` checks only the maps a write changes (`ch`), because a merge write carries the
  whole day doc and checking every map overran the 1,000-expression budget; the emulator script's "busy day" checks guard it.
  Add a step to both `CHECKOUT_STEPS` and `checkoutStepOk`. The "delivery" step counts only once the address is complete.
- **Panels** (pure maths in `admin/overview/overviewSignals.ts`, UI in `OverviewMarketingExtras.tsx`): Titles › Into bag + flags (`titleFlag`);
  Marketing › Where checkout loses people, Campaigns and links that sell (order `acquisition`, GA4 batch 3 `campaigns`), Pages that
  start sales, Page speed for real shoppers, Found on Google; Customers › Did the reminder emails work? + Newsletter sign-ups by week
  (`getAudienceSnapshot().pendingSubscribers`); Stock › Wanted but can't be bought. Never draw a zero for a signal never recorded.
- **Search Console:** `functions/searchConsole.js` (`action: "searchConsole"`, admin, `LIMITS.ga4` bucket `search-console`), the
  Functions' metadata token with scope `webmasters.readonly` (`metadataCredentials(fetch, scope)`); property in admin-only
  `adminSecrets/googleAnalytics.searchConsoleSite` (else the shop's domain, else the only one). Owner setup: add the service account
  as a Restricted user in Search Console and enable the Search Console API. Settings › General › **Google Search Console**.
- **Visitor widgets (19 October 2026):** traffic band `livePages`, `pageTime`, `visitHours`, `actions`, `outbound`, `newReturning`
  (`OverviewVisitors.tsx`, maths `overviewVisitors.ts`) read GA4 batch 4 (`pageTime`, `when`, `actions`, `pageActions`, `outbound`) and the
  realtime `realtimePages`/`realtimeMinutes` in `functions/googleAnalytics.js`; batch 4 fails soft (keys undefined → "Needs the latest server
  update"; a 400 retries its reports one at a time). `dropOff` (traffic) and `lookNoBuy` (titles) use the shop counters
  (`OverviewVisitorPath.tsx`, `overviewVisitorPath.ts`). Starter board `visitors`. No new storefront tracking or rules.
- **Monday summary:** `exports.weeklySummary` (Mondays 08:00 Toronto) → `functions/weeklySummary.js` (pure): last Mon–Sun vs the week
  before, real paid non-owner orders, visits from `analytics/<UTC day>`. Switch `settings/notifications.shopAlerts.weeklySummary`
  (missing = on), Settings › Email sender › Shop alerts, with **Send me last week's summary now** (`sendTestEmail` `weeklySummaryNow`).
  It attaches a two-page PDF (`functions/weeklyPdf.js`, hand-written PDF with built-in Helvetica, no package) drawn from
  `weeklyHighlights` (same sales rules; `analytics` maps for sources/devices/bookViews/searches/funnel; unrecorded = empty, never 0).
  `sendEmail` takes `attachments` (Gmail and Resend; never queued). If the PDF fails the email goes without it.
- **Fair day summary (combined admin, 3 November 2026):** `exports.fairDaySummary` (every day 21:00 Toronto, via the tick)
  → `functions/fairDayEmail.js` (pure; same rules as the till's end of day, a test checks it against the stockroom's
  `fair-mode.js`). It reads, read-only, the `hist` of books whose stockroom record was uploaded in the last 36 hours
  (`inventoryLinkStore.readBooksSoldSince`: `ts` first, then only the changed books). It sends only when the till sold
  something that day, once per day (`systemStatus/fairDayEmail.lastDay`); a shop without the stockroom sends nothing.
  The switch is `shopAlerts.fairDaySummary` (missing = on), shown under Shop alerts in the combined admin only, with
  **Send me today's fair summary now** (`sendTestEmail` `fairDaySummaryNow`, sends again).
- Deploy Firestore rules + Functions with the frontend.

## Round-2 catalog and settings (10 October 2026)

- **Book saves (`adminApi.updateBook(id, form, loaded, { removeMissing })`):** still diff-only (`changedBookFields`). Three additions in
  `admin/bookStockMerge.ts`: (1) `WRITE_ONCE_DEFAULTS` (status, trackInventory, chargeTax, allowBackorder) are written when the stored book
  has none, so a legacy book matches what the editor showed; (2) a book with editions never gets the editor's own stock total — its count
  is the sum of the merged live editions, computed inside the transaction; (3) `removedBookFields` lists keys that were on the loaded book
  and are gone from the form, and `updateBook` deletes them (`deleteField()`, also in the private document) **only when the caller passes
  `removeMissing: true` — the book editor, which sends the whole form**. Bulk edits and the CSV import send partial objects and must not.
- **Pre-order sync lives in `updateBook`:** when `preorder` or `publishDate` is in the write and differs from `loaded`, it calls
  `syncPreorderOrders` itself and returns `preorderSync { updated, failed }` (the editor toasts it; the CSV import gets it too).
- **Web address freeze:** a published book with an address keeps it (`slugLocked`, `slugFollowsTitle` in `bookEditorState.ts`); Books › edit
  › Details › **Change web address** asks first, then unlocks until the next save. Old links are not redirected (Firebase Hosting could, through `firebase.json` `redirects`; none are generated yet).
- **Old-shop stock copy:** removed (it read the inventory app's frozen Realtime Database). See *Inventory app link*.
- **PayPal:** `functions/paypalCredentials.js` picks the credentials per request mode. Live = Settings › Payments › PayPal Live client ID +
  private Live client secret (`adminSecrets/paypal`) when both exist, else the `PAYPAL_CLIENT_*` Functions secrets. Test = Test client ID +
  Test client secret only, never the live pair (PayPal refuses live credentials on the sandbox). Secrets use `SecretField` and
  `adminApi.removePaypalSecret`. The webhook still verifies with the one `PAYPAL_WEBHOOK_ID` secret (a sandbox webhook id is not separate yet).
- **Resend key:** `resendKeyProblem` (`privateKeys.ts`) is enforced in `writePrivateKeys`; Notifications › Advanced has **Remove stored key**
  (`adminApi.removeResendKey`), after which sending uses the `RESEND_API_KEY` Functions secret again.
- **Email sender:** Settings › **Email sender** (`#settings/communications`) is a card at the top of the Notifications page
  (`admin/senderSettings.ts`): sender name, reply-to, Resend backup address, saved into `settings/website.communications` (whole map kept).
- **Notifications load failure:** the editor shows an error with Try again and refuses to save; it never treats defaults as the saved copy.
- Items 16, 37, 38, 64, 66 and 138 of the round-2 list were already fixed on this branch (`inventoryApi.adjustStock`, `taxRatesEdit`,
  `checkoutClosed`, `planPriceChange`/`eachBook`, the Location postal code/country) and are pinned by `settingsRound2.test.ts`.
- **Deploy:** Functions with the frontend. No Firestore rule or index changes (`adminSecrets/{doc}` already admin-only).

## AI writing assistant (13 October 2026)

Settings › General › **AI writing assistant** (`admin/AiWriterCard.tsx`) stores a free Google AI Studio (Gemini) key, an
OpenRouter key + optional model, which one writes, and an optional house style in admin-only `adminSecrets/ai` (`geminiKey`,
`openrouterKey`, `openrouterModel`, `provider`, `voice`); never in public settings. `pickProvider` (`functions/aiWriter.js`) uses
`provider` when that key is saved, else OpenRouter, else Gemini. OpenRouter calls chat completions with the task's schema
(`toJsonSchema`) and reads the answer through the same `parseResponse`; an owner-named model is never swapped, the default list
(`OPENROUTER_MODELS`, first = `DEFAULT_OPENROUTER_MODEL` in `admin/aiWriter.ts`) moves on when one is retired. Key and model
rules are mirrored client-side (`aiWriter.parity.test.ts`). **Backup AI (20 October 2026):** with both keys saved, a used-up / out-of-credits / busy answer (`worthBackup`: 429, 402, 408, 5xx; never a refusal) from the chosen AI is retried on the other (`runWithBackup`, `backupProvider`); the chosen one then rests for 60 s on that instance (`restingUntil`). Gemini 429 tries the next model first (allowances are per model). Results carry `provider` and `fellBack`. Books › edit › Images › Describe all runs `DESCRIBE_AT_ONCE` (3) photos at once through `runPool` (`admin/aiWriter.ts`) and stops starting new ones on a 429 or missing key. `LIMITS.aiWrite` is 120 per 10 min. **Write with AI** buttons:
Books › edit › Search (SEO) (`bookSeo` → metaTitle/metaDescription), Books › edit › Details description toolbar (`bookDescription`,
plain paragraphs, **Undo AI draft**) and Studio › Pages › Search listing (`pageSeo`; the server is told the shop-title suffix length).
Books › edit › Images › **Describe with AI** (per photo, or every photo without a real description; task `photoAlt`: the server
fetches the photo itself, only from the shop's own Storage bucket (`photoImageUrl`, ≤7 MB, `photoAiUrl` picks the ~960px copy) and sends
it to Gemini as inline data; the photos are public already). Alt text that is really a file name ("01", "IMG_9564") counts as none:
`features/site/photoAlt.ts` `describedAlt` (BookDetail falls back to Text & labels `bookPhotoAlt`, the SEO pane's check flags it).
All go through `admin/aiWriter.ts` `askAi` → `createStripeCheckoutSession` `action: "aiWrite"` (admin only, `LIMITS.aiWrite`) →
`functions/aiWriter.js` (pure, tested): JSON-schema output, honesty rules (no invented facts), retired models fall through
`MODELS` on 404, plain-English errors (`aiErrorMessage`). `bookAiInput` sends public catalog facts only — never cost, stock,
shelf, files, customers or orders (free-tier prompts may be used by Google). Drafts land in the editor; nothing is saved by
the AI path. Written fields are replaced only after a Riso confirm. Deploy Functions with the frontend; no rule or index change.
**Studio (3.0 phase 8):** **Rewrite with AI** under section/block text fields (`ConnectableField`) and Text & labels
(`StudioCopyField`) — `studio/StudioAiRewrite.tsx`, task `rewrite` (keeps `{placeholders}` and links or changes nothing;
rich text sanitised on both sides); **Draft a section with AI** in Add section (`studio/StudioAiDraft.tsx`, task
`sectionDraft`, kinds in `DRAFT_TYPES` of `studio/aiStudio.ts` = `functions/aiWriter.js`, parity-tested; no quote/review
sections). Both land as one undoable Studio change; nothing is saved by the AI path. A new AI task needs a `TASKS` entry and
a `needs` branch in `handleAiWrite`. The fixture fakes the server with `setAiTransport` (`__studioFixture.aiAnswer`).
Rich text with pictures/videos/dividers/alignment is rewritten words-only: `protectRichText` / `restoreRichText` hold them out as
`[[keep-N]]` / `[[line-N]]` markers (server `TOKEN_RE` requires them back; each once, in order); links keep target/rel by address; coloured words are still refused. Studio › Pages
bodies have the button too, with a local Undo (`localUndo`). Pictures (incl. pasted `data:` ones) never go to Google.

**Whole pages and versions (2 December 2026, plan "Studio to Shopify/Squarespace level", phase 6):** the draft panel
(`studio/StudioAiDraft.tsx`, now "Draft with AI") has One section / A whole page. **Show 3 versions** sends `sectionDraft`
three times with `angle` 0-2 (`DRAFT_ANGLES` in `functions/aiWriter.js`) and lets the owner try each on the page. Task
`pageDraft` plans 2 to `PAGE_DRAFT_MAX` (5) sections from `DRAFT_TYPES` (`cleanDraft` keeps each kind's own fields;
unknown kinds and untitled sections are dropped; `sectionsFromPageDraft` in `aiStudio.ts`). Studio previews several
candidates at once (`withCandidate` takes a list: ids `__studio-candidate`, `-1`, `-2`…) and `addDraftedSection` adds them
in one undoable change. Studio's AI now shows on Colophon shops too: the server writes through the shop's own project
(`platformAi`, under the `ai-writing` spending gate); the "Open AI settings" link stays hidden there. The section prompt
no longer assumes a poetry publisher.

## URL redirects (11 October 2026)

Settings › General › **URL redirects** (`admin/RedirectsCard.tsx`) maps an old shop address to a new path or `https://` link,
stored in the public, admin-written `settings/redirects` doc (`{ items: [{from, to}] }`; no new rules). Pure rules in
`features/site/redirects.ts` (`cleanRedirects`, `redirectProblem` refuses home, shop routes, duplicates, self and loops,
`findRedirect`, `parseRedirectLines` for pasted lists). The storefront follows a redirect only from a "missing" view —
`NotFoundPage`, `BookDetail` with no book, `PageView` with no page — through `useMissingRedirect` (reads
`publicApi.getRedirects`, never in the Studio preview, keeps the shopper's query, stops after `MAX_REDIRECT_HOPS`), so a real
page is never hijacked. These are browser redirects, not HTTP 301s. No shopper-visible words, so no Text & labels entry.
**Pages of 500 (plan 5.6):** up to `MAX_REDIRECTS` 5,000, saved as `redirects/1` … `redirects/10` (`{ items, page }`,
public read, admin write of ids 1–10 only in `firestore.rules`). `saveRedirects` writes every page or clears it in one
batch (`redirectsToPages`, filled in order) and marks the old `settings/redirects` doc `paged: true` with no items; every
reader goes through `redirectsFromStore` (`publicApi.getRedirects`, which the admin, the storefront and the prerendered
pages all use): pages by number, else the old doc's list while it was never moved, so older shops keep working until their
first save. Checks use a `RedirectIndex` map so a 5,000 list stays quick. The import says "Your shop is full" when it runs
out of room (`importRedirects` `full`, `oldLinksMessage`); the card shows "N of 5,000 used" and a find box past 100 rows.
Tests: `redirects.test.ts`, `redirectPagesApi.test.ts` (499/500/501/5,000, migration), `scripts/firestore-rules-emulator.mjs`.

## Bring your shop with you (28 October 2026)

Plan 3.1. `shopMove.ts` (pure) reads another shop system's export. **The words a press sees never name another shop
system** (`shopMove.test.ts` checks `SHAPE_WORDS` and `ShopMoveDialogs.tsx`); code names shapes by row layout:
`handle-rows`, `product-id-rows`, `parent-rows`, `listing-rows`, recognised by headings only (`recognizeExport`).
- **Books:** `BookImportDialog` calls `planShopMove`, which translates a recognised export into Import CSV's own columns
  (`movedBooksCsv`) and runs `planImport`, so every catalogImport safety rule holds. Row lines are the old file's.
  A new book with two or more priced editions gets `variants` (`editionsFor`; price = cheapest, stock = sum); an existing
  book's editions are never changed (warning). Listings whose choices have no price per choice get a note, not
  made-up editions. `htmlToDescription` writes the description toolbar's formatting (`features/site/descriptionLinks.ts`).
  `oldPaths` (per old line) holds the old shop's product addresses. After the import saves, `importRedirects` (plan 3.2)
  adds them to URL redirects as `/books/<id>` (ids survive renames), for created, updated and unchanged books; it never
  replaces an existing redirect, skips the shop's own routes and stops at `MAX_REDIRECTS` with a reason.
  **Plan 7.2:** `handle-rows` is read under the older headings (Handle, Variant Price, Image Src…) and today's (URL
  handle, Price, Compare-at price, SKU, Barcodes, Inventory quantity, Product image URL, Image position, Weight value
  (grams), Variant image URL); each field takes either (the `HANDLE`/`PRICE`/… lists). A file with both Barcode and
  Barcodes reads Barcodes. SEO title / SEO description go to `metaTitle`/`metaDescription` (also plain Import CSV
  columns). `shopMove.test.ts` proves one three-edition book gives the same plan in both layouts.
- **Customers:** Customers › **Bring customers over** (`ShopMoveDialogs.tsx`, lazy) → `readCustomerExport` →
  `planCustomerNotes` (merges into `customerNotes`; `MOVED_MARK` makes a re-run unchanged; tags capped by `parseTags`)
  and `newsletterJoiners` (said yes in the file, not subscribed, not in `marketing-optout`). Joiners are written only
  after the owner ticks the permission box, through `adminApi.addImportedSubscriber` (transaction; never touches an
  existing row; `status: "imported"`, `source: "import"`, `IMPORTED_CONSENT_TEXT`). The note also keeps `name` and
  `place` (plan 23.10), and `withMovedCustomers` lists a brought-over customer with no order here under **Not ordered
  here yet** (segment `moved`, counted in no figure). `saveCustomerNote` merges so a note save keeps them.
- **Photos** stay on the old shop's addresses until plan 3.1b copies them into the shop's own storage.
- **Past orders (plan 23.7, 3 November 2026):** Orders › **Bring past orders over** (`PastOrdersDialog.tsx`) reads the
  order file in the browser (`pastOrders.ts`, headings matched loosely, rows grouped by order number; cancelled, unpaid
  and non-CAD orders left out with a reason) and sends batches of 500 to the `importPastOrders` admin action
  (`functions/orderImport.js`). Only the server writes them: id `PAST-` + a hash of the old reference (`tx.create`, so a
  re-run adds none), `source: "import"`, paid (or refunded) and delivered, `reviewRequestedAt` set, no `shippedAt`,
  `stripePaymentIntentId` or `cartId`. **History only:** `onOrderCreated`, `handleOrderUpdated`, the stockroom link's
  `pushKind` and return requests all skip `source: "import"`, so a past order moves no stock and sends no email. The
  owner (not the bookkeeper) may delete one (`firestore.rules`, `deleteRefusal`). A new order hook must skip it too.
  Other currencies (plan 23.11): `readyToSend` converts every amount at the owner's typed rate and keeps what the old
  shop charged in `paidIn` (the server checks its shape); orders without a rate wait and count in no preview figure.
  Suggested rate (23.14): the `exchangeRates` admin action (`functions/pastOrderRates.js`) averages the Bank of Canada's
  Valet series over the orders' dates; the owner's typed rate wins. Take back (23.15): every run sends one `importBatch`
  (`run-<uuid>`); `removePastOrders` deletes only that run's `source: "import"` orders (400 a call, `more` to continue),
  offered on the result screen and on each imported order (`PastImportUndo`).
- **Your move so far (plan 23.17):** an Overview card under the setup guide (`overview/MoveProgressCard.tsx`,
  `moveProgress.ts`) for a press whose `firstWeek.bring` says it brought its shop. Each bring-over window calls
  `recordMoveStep` after it saves something; ticks live in `firstWeek.done` as `move-*` (the rules cap `done` at 20 keys:
  11 guide steps + 6 here). `recordMoveStep` never creates the doc, so a shop without one never shows the guide.
  Hidden with parts left, the card leaves a "Show it again" line (`adminApi.untickFirstWeek`, 23.19). The server's
  `onMoveFinished` (`functions/moveDone.js`, 23.20) emails the owner once on the change to all done; its rules mirror
  `moveProgress.ts` and `moveDone.test.js` checks the two agree. The email's counts (`moveCounts`, 23.24) are read only
  for that one change. With every part done the card says "You're all moved in" until Closed (ticks `move-list`, 23.25).
  `moveReminder` (daily 10:00 Toronto, 23.26) sends one email per stall of 7+ days, within 60 days of Get started,
  marked in `systemStatus/moveReminder` before sending. The links step opens `#settings/general/visitors` and scrolls
  to `gs-redirects`: the Overview's page switch can't reach a Settings sub tab.
- **A new rate for orders already here (23.23):** `importPastOrders(…, { rerate: true })` re-rates only orders the server
  made (`source: "import"`) with the same `paidIn` currency and amount; only the CA$ fields and `paidIn` change.
- **Several order files (23.27):** `PastOrdersDialog` keeps a list of chosen files merged by `mergePastOrderFiles`
  (one batch for all, so one take-back). "You're all moved in" shows `adminApi.movedCounts` (23.28), the client twin of
  `moveCounts` in functions/moveDone.js.
- **Discount codes (23.30):** Discounts › Bring codes over (`DiscountMoveDialog.tsx`, reader `discountMove.ts`) saves
  each code through `adminApi.saveDiscount` (same shape check as the editor). Not one of Your move so far's five parts,
  so finished moves stay finished.
- **Next file, file name, one order's rate (23.32-23.34):** the result screen's "Bring another file" resets to the
  chooser (choosing starts a new batch). Each order carries `file`, kept as `importedFile` and shown on its page.
  `ratePastOrder` (action in adminReports.js, `ratePastOrder` in orderImport.js) re-rates one `source: "import"` order
  from `paidIn.total` (total exact, other CA$ fields scaled); `PastOrderRate` on OrderDetail calls it. In move mode the
  admin fixture has one brought-over order, `past-1004`, and `getOrderById`.
- **Spreadsheets (23.35):** every file picker uses `SPREADSHEET_ACCEPT` and reads through `spreadsheetText()` in
  `spreadsheetFile.ts` (CSV/TSV text in any common encoding, .xlsx, .ods, and .xls via `xlsFile.ts` since 23.40 → CSV text); show errors with `readProblem(err)`.
  A new bring-a-file window must do the same. Test files made by real programs live in `testdata/spreadsheets/`.
- **Google Sheets (23.42):** put `<GoogleSheetLink onFile={(f) => choose(f)} />` beside a window's file button. It renders
  nothing unless the shop's Google account is linked, and hands over a stand-in `File` that `readSpreadsheet` reads
  through `readThrough` (another tab asks Google again), so the window needs no other change.
- **Match columns (23.36):** Books import keeps the owner's matches for unknown headings in `columns` state and passes
  them to `planImport({ columns })`; `mapHeadings` ignores a match for `id`, for a field a known heading already fills,
  or for a field matched twice. Choosing a new file starts from the matches remembered by `columnMemory.ts` (23.41, this
  browser only, saved when the import runs) for its unknown headings.
- **Sheets (23.37):** a window that reads one file uses `readSpreadsheet(file, sheet)` and shows `<SheetChoice>` beside the
  file name (renders nothing for one sheet or a text file); changing it calls the window's `choose(file, sheet)` again.
- **Excel downloads (23.38):** `xlsxWriter.ts` `toXlsx(rows, sheet)` / `saveTable(base, csv, format, sheet)`; a new table
  download should offer Excel first and CSV second the same way (Books › Export… is the pattern).
- **First rows (23.39):** keep the `readSpreadsheet` result (`{ file, ...read }`) in state and render `<FirstRows text>`
  under the file row; it stays folded so the window keeps its lean look.
- **Whole move on screen (23.22, in CI since 23.29 as `pnpm run test:move` in the `shop-admin-phone` job):** `node scripts/move-check.mjs` (`CHROMIUM_PATH`, `MOVE_SHOTS=dir`) drives
  `admin-fixture.html?move=1` with the demo's sample files and answers the old-shop server actions in the script.
  Extend it when a bring-over window changes. The fixture's dev-only `__fixtureIdToken` lets `oldShopApi.ask` run
  without Firebase sign-in.

- **Real files (13 November 2026):** `testdata/moves/` holds each popular system's product, order and customer
  export laid out as it really comes (file names name the system; nothing on screen does). `realExports.test.ts` reads
  each, checks the odd rows (gift cards left out with a notice, hidden products noted, guarded codes, photos) and
  imports it twice: the second run must be all unchanged. A new layout or a reader change adds its file there.
  `https()` in shopMove reads `http://`, `//host` and one builder's bare media file names; `book()` notes photos with no
  address and a sale on one edition. `parseMoney` reads `1.250,00`. `decodeText` reads two-byte text with no marker.
- **Take an import back (13 November 2026):** `importUndo.ts` (pure, `importUndo.test.ts`) records each product import in
  this browser (`lm:product-imports`, 5 runs, 14 days) and plans the undo: delete only books the run made that are still
  drafts, put back only fields that still hold what the import wrote, never stock. `ImportTakeBack.tsx` shows it on the
  result screen and, for an earlier run, on the start screen. Imports save four at a time (`runPool`) with `{ quiet: true }`
  on `createBook`/`updateBook`/`deleteBook`, and write one activity-log line per run. `pnpm run test:move` clicks it through
  on desktop and phone (the fixture's move mode keeps books in memory).
- **Imports in a shop that doesn't sell books (13 November 2026):** `planImport`'s `newKind` option (the dialog passes
  `startingKind(sells)`) saves new products with that `kind` and no book format, and moves a code in an ISBN/barcode
  column that isn't an ISBN to `barcode`. The new `barcode` field (label "Barcode / UPC"; the plain heading "Barcode"
  still means ISBN for a books shop) is matched after ISBN and before SKU. The dialog hides `BOOK_ONLY` columns from its
  list, template and Match columns for such a shop (a file that has them is still read), and row notes pass through
  `noteWords` (importPreview.tsx), which never rewords text in “quotes” or (brackets).

## Set up your shop (28 October 2026, code plan 6.3 and 6.9; was Your first week, 3.3)

Both read the admin-only `firstWeek/start` (`adminApi.getFirstWeek`) that the platform's setup step 12 writes once
(`sellingToday`, `publishes`, `country`, `plan`). No document, nothing shown: shops made before this, or by hand, never
see either. `overview/SetupStart.tsx` (rendered at the top of the Overview by `AnalyticsDashboard`) picks which:
- **Choose your look** (`overview/ChooseLookWelcome.tsx`, pure parts in `lookGallery.ts` (re-exported by `chooseLook.ts`, which also saves the look), lazy-loaded): while
  `welcome` is unset and the plan has a shop. A gallery of every `THEME_LIBRARY` theme (name, mood, three swatches,
  `LookPicture`: a small drawing in the theme's own colours and type with the press's name in the header; Preview opens
  it at phone or desktop width), two or three suggested per `publishes` (`SUGGESTED`). Use this look runs
  `applyChosenLook`: `openWorkspace` → Studio's `applyLook` (so `themeBase` is stored, as Studio › Themes does) →
  `saveDraft`, retried once on a conflict; then `updateFirstWeek({ welcome: { theme, at, skipped? } })`. Skip takes the
  first suggestion. The look goes into the **draft**; the guide's look step ticks once the published design has a
  `themeBase`. The preview is drawn, not a screenshot, so every theme has one by construction (`chooseLook.test.ts`).
  **Theme store (4 November 2026):** cards show a whole shop page (`overview/LookStage.tsx`: announcement, header,
  the template's own opening band and cards, chips, footer, drawn at 1200px or 390px and scaled by `ScaledStage`),
  filters All / Full templates / Light / Dark (`filterLooks`, `isTemplate` = own `themeStyle`, `isDarkLook`), and Try it
  on opens a full-size `Dialog` (`size="full"`): Previous/Next look (and arrow keys), Computer/Phone, Home/Product page,
  Your products/Samples (`sampleProducts(publishes)` when the press has none). Each look's faces load from Google Fonts
  once (`useLookFonts`). Drawn, not the real storefront, because setup mode has no shop to render.
- **Set up your shop** (`overview/SetupGuideCard.tsx`, pure `firstWeek.ts`; regrouped 4 November 2026, plan 28): one
  order for every answer, in three parts (`GROUPS`), Shopify-style: **Your shop** (the first-book step, `bring-books`,
  `import-spreadsheet` or `add-books` per answer; logo; look), **Ready to sell** (shipping, starter words per country,
  `shippingStarterWords`; taxes, Ready to sell's `tax` ok: rates set or collection off; Get paid, `card-account` ok on
  platform shops, plan 7.9, the payment checks on own keys; store policies, Ready to sell's `policies` ok), **Launch**
  (web address, optional: custom domain, or the owner ticks "Keep the free address"; practice order, an `isTest` paid or
  refunded order, plan 7.6, done once the shop is open; Open your shop, no wall, no maintenance). Rule: every Ready to
  sell `block` row has a step before Open your shop (firstWeek.test.ts). Rows are the setup-mode guide's accordion:
  `nextStep` (first open non-optional) opens by itself, any other row on a click, each part shows done/total (every row
  counted). Then **Reach more shoppers**, optional: Google (`#settings/google`, ticks on `firstWeek.google.connected`)
  and social media (ticked by hand). Optional steps never keep the guide on Home. A step with `hash` + `anchor` opens a
  sub tab and scrolls to a card (`jumpWhenShown`): policies and web address → `#settings/general/details`. Taxes is
  tickable ("I don't collect tax yet": with no rate no tax is charged). Gmail is
  never a step. **Open your shop** runs `openBlockers` (Ready to sell's `block` rows) and, when none, Dashboard's `toggleUnderConstruction(false)`
  (passed down as `onSetWall`). The `online` answer has a ninth step after it, **Move over from your old shop**
  (`switch`, ticked by hand, plan 23.8), opening Settings › General where **Check your old links** sits under URL
  redirects (`OldLinksCheck.tsx`, pure `oldLinks.ts`; the server's `readOldLinks` action reads the old shop's site map
  with `functions/moving/oldLinks.mjs`, a generated copy of `services/moving/oldLinks.js`). Its **Bring your own pages
  over** (plan 23.6) asks `readOldPages`, which rebuilds each old page with the allow-list in `services/moving/oldPages.js`
  (copied as `functions/moving/oldPages.mjs`); `pagesToSave` makes the drafts and redirects and never reuses a page's address. Pictures on public https addresses stay as `<img src alt>` and the hourly photo import copies them and rewrites `pages/*.body` (plan 23.13, `swapPagePictures`). The guide saves `progress { steps, done, at }` whenever it changes (`progressToSave`)
  for the platform's trial emails (plan 6.10, `services/trial-tips`). Steps missing from the saved `progress.steps`
  are new to that press (`addedSince`, fixed when the card mounts, since saving progress makes them old): they get a
  New tag and one "N new steps" line, and a hidden guide comes back for a needed one (`showFirstWeek`'s `added`).
  A done row opens on a click (to Change it); a row that gets done while open gives way to the next step.
- **Board look (10 November 2026, design handoff "Shop setup (bento)"):** the guide, `ShopOpenedCard` and setup mode's
  Home draw with `overview/setupBoard.css` (`.rp-sb-*`, tokens only, so every admin look keeps its own corners and type):
  the next step on the ink tile (`rp-sb-next`), an **Open your shop** tile listing `openBlockers` (Open my shop stays off
  while any remain), one tile per part. Rows here no longer open by themselves (the Next tile carries the action);
  setup mode's rows still do. Shop-open card says "<name> is open." and, for `sellingToday: "online"`, Check your old links.
- **Next step + progress (10 November 2026, design handoff "Colophon platform"):** the guide (Overview) and setup mode's Home lead with the Next step tile and `overview/ProgressTile.tsx` (ring, steps to go, Private now / Live), and keep the grouped list behind **See all N steps** (collapsed). Setup mode's Home no longer has the "Selling somewhere already?", "Once your shop is made" or "Need a hand?" tiles; the sign-up answer picks the next step (`nextGuideStep`). The store is made at sign-up (join/: three questions, terms, **Start my free trial** with plan `both`, then the "Setting up your store…" overlay from `signup/making.js` until the way in is ready); the plan is changed later in Billing. Not built yet from that handoff: the store switcher, a Launch checklist page, empty states, the trial banner, "brand/products" wording.
- `SELLING_TODAY` must list the sign-up form's answers and `StepId` must match `help/articles.js` `CHECKLIST_ANSWERS`
  (root tests check both). Firestore rule `firstWeek`: admin only, `hasOnly([... "publishes", "country", "welcome",
  "progress" ...])`, the four sign-up fields never change from the admin, `welcome`/`progress` shapes checked. The
  Overview's "designer" link opens Settings › Design (Dashboard maps it like general/notifications/taxes).

- **What you sell** (plan 10.1, `sells.ts`): sign-up's "What do you sell?" (`firstWeek/start` › `publishes`). Book
  answers (books, zines, comics, mix), a skipped or unknown one change nothing. Any other answer: Choose your look's
  suggestions for it (`lookGallery.ts` SUGGESTED, keys in the form's order, checked by `setup/later-steps.test.js`),
  starter Text & labels words put in the draft by `applyChosenLook` under the owner's own (`withStarterWords`), new
  products start as `startingKind` (BookEditor, also in `initialData` so it isn't an unsaved edit) and the guide's
  first-product step. A new shopper word with "book" in it needs a starter word in `sells.ts` (or `BOOK_ONLY_COPY`
  when it only shows for books); `sells.test.ts` fails otherwise.
- **Admin words** (plan 10.23, started): `adminWordsFor(answer)` is identity for a books shop and `goodsWords` (book →
  product, author → maker; e-book, bookkeeping left alone) otherwise. Dashboard provides it as `ShopWordsContext`
  (`shopWords.tsx`, `useShopWords()`); the menu, page titles, the product list and the product editor use it (the
  editor follows the product's own kind). Wrap new admin words with `w(...)` on those pages.

## Get started: your press first (29 October 2026, code plan 17.1 to 17.4, 17.8, 17.10, 17.11 and 17.13; redesigned 11 November 2026)

**Open and the first order (25 November 2026, sign-up plan move 5).** `ShopOpenedCard` gives three ready ways to tell
people: Post it (Sales channels), Email your people (`tellEmailHref`, a mailto with a written note) and Put it in your bio
(copies the link), plus the promise that the first order is emailed and celebrated. `FirstOrderCard` shows on Home once
the run is over, for the earliest real order (`overview/firstOrder.ts`: paid, not practice, not sandbox, not imported)
while the shop has at most `FIRST_ORDER_WINDOW` (3) real orders; Done saves `done.firstOrder`. The server's paid-order
email turns into "Your first order!" for the first real sale (`functions/firstOrder.js`) and writes `done.firstSale` with
`update` (never creating the document), which the control room's sign-up funnel reads (LMB-PLATFORM
`control-room/signupFunnel.js`, Setting up › From sign-up to first order).

**One list on Home (25 November 2026, sign-up plan move 4).** The run's order is now the look, the products (or
services), Get paid, contact details, shipping and the final check (`startRun.ts`; `paymentsStepShows` accepts `bring`
in place of `details`). Home shows it as one card, `OpenListCard.tsx`, with the rows from `openList.ts`: account and
name always ticked, then one row per step, contact and shipping as one "Delivery and policies" row (services: "Contact
and policies"). The contact step fills every empty policy opening needs with the details just typed (`pressDetailsPatch`
with `policiesToFill`, the same wording as "Start from our wording"; saved words are never touched). The step to do now opens inside its row (the stage's own card goes flat and its heading hides; the row's
title stands in); the final check sits at the card's foot. `RunProgress` (the old strip) is gone. The look step saves
`welcome.firstRun: true`: an older shop with `welcome` but no `firstRun`, `details` or `bring` still gets no run. The top
bar's Open button reads the list's count (`setRunLeft`/`useRunLeft` in `overview/firstStep.ts`, "Open · N to go") while
the run is on, and Ready to sell's blockers otherwise. "Make it yours" on the look row goes to `#designer?yours=1`.

**One sign-in (25 November 2026, sign-up plan move 3).** The sign-in page shows "Email me a sign-in code" when the shop
profile carries `platformUrl` (`emailCodeLink`, loginWords.ts): it goes to Colophon's `join/?open=<shopId>`, which signs
the person in with a six-digit code and calls the account switcher (`POST /api/accounts/switch`). The switcher hands back
the admin address with `#support=<token>` for the person's own account (LMB-PLATFORM `accounts/shopSignIn.js`), the
same door support visits use; never for someone with two-step on, and the plain address whenever the platform can't sign.

**Never asked twice (25 November 2026, sign-up plan move 2).** `PressDetailsStage` takes `known` (`SignupFacts`: the shop
profile's `name`, `firstWeek/start.country`, the sign-in email). When `nameAndCountryKnown` the step is "Where customers
reach you": the name and country show as one line and only the contact email and address are asked; Settings still wins
over sign-up answers (`pressDetailsFrom`). `join/` now always saves the starter "Your new store" showed as `look`/`lookStyle`,
so Choose your look opens on it. Fixture: `?start=details&fresh=1`.

The first-visit run at the top of a new shop's Overview (`overview/SetupStart.tsx`) is **Get started**. **The order lives
in one place**, `startRun.ts`: `nextRunStep` picks the step, `runSteps(platform)` lists the steps this press walks (five,
or six with Get paid) and `RUN_LABELS` names them. `overview/RunProgress.tsx` draws the mint progress strip above the
step's card (every step as a pill on desktop; "Step N of M · name" and a bar on phones; CSS `.rp-run*` in
`shared/admin-look/pressroom.css`). Step cards carry a plain title only; the number lives in the strip.

- **Your brand** (`PressDetailsStage.tsx`, `pressDetails.ts`, 17.2): name, email, ship-from address, written through
  `adminApi.updateSettings` (`info`, `location` only). Records `details: { at }`.
- **Your products** (`BringShopStage.tsx`, `bringShop.ts`, 17.3/17.4): "Where do you sell now?", the plain steps, then
  the Books importer. Records `bring: { at, from?, skipped? }`.
- **Your look** (`ChooseLookWelcome.tsx` or `SignupDesignStage`, 17.8). Records `welcome`.
- **Get paid** (`PaymentsStage.tsx`, `paymentsStage.ts`, 17.10): only when cards go through the platform. Records
  `payments: { at, ready? | skipped? }`; the final check keeps the card blocker.
- **Shipping** (`ShippingStage.tsx`, `shippingStage.ts`, 17.11): "Ships from" on one line with Change, then the country's
  starter. A shop that already has a profile **and** a full address passes the step by itself (records `skipped: true`
  once; a failed save shows the card with Continue), so the press never reads a "nothing new is added" screen.
- **Open your shop** (`FinalCheckStage.tsx`, `finalCheckStage.ts`, 17.13): the `openBlockers` as a hairline list with a
  fix each, the web address (`publicAddress`) with Change, the practice order (recommended), Open my shop / Finish later.

**Google left the run (11 November 2026):** it is optional and the Overview's own Connect Google card
(`ConnectGoogleCard variant="prompt"`) asks for it, so the step that mostly said "coming soon" is gone (GoogleStage.tsx
removed; `help/articles.js` `RUN_ANSWERS` and `services/trial-tips/startNudges.js` follow). Older documents keep their
`google` marker; the setup guide still reads it. Your stockroom is the stockroom's own one-screen check, not part of this run.
Fixture: `admin-fixture.html?start=details|bring|look|shipping|final&page=overview`.

A shop with a `welcome` already, or no `firstWeek` document, never sees the run.

**Phase 18 rule (planned on main):** a press gets its own backend only at launch. Every write above goes to
`firstWeek/start` and `settings/website` of the shop that already exists. Phase 18's setup mode (18.6 and 18.7) moves
these writes to the press's record in the platform project before the shop opens, through one adapter; the stages
themselves don't change.

## Going live on Colophon (28 October 2026, code plan 2.10)

- `launchReadiness` takes `platformCards` (default `platformCardsProvider()` from the shop profile) and `platformAccount`
  (the platform's `account.status`, loaded by the Overview with `adminApi.platformPayments("status")`; null when it
  couldn't be read). A platform shop gets a `card-account` row (block until the press's Square or Stripe account is
  connected and can take cards) and none of the key, deployment or Hosting rows: Colophon deploys its shops.
- Settings › Taxes › Start from a preset (`taxPresets.ts`): `applyTaxPreset` adds a rate only for a province with none
  (country and region compared without case), in the draft. Rates are as of October 2026 and the card says "Not tax
  advice". Shipping presets are the new-profile starters (`shippingProfileStarters.ts`). Plan 5.10: four Canadian presets
  (printed books, e-books, other goods, other goods with provincial sales tax). One rate per place covers the whole order, so
  each is for one kind of goods and a provincial rate is GST plus PST/RST/QST in one (book names `GST + PST BC`,
  `GST + PST SK`, `GST + RST MB`, `GST + QST` from `shared/taxBooks.ts`). How each tax treats printed books and e-books,
  with the official sources, is in the header of `taxPresets.ts`. No US states.
- Settings › General › Store policies › Start from our wording (`starterPolicies.ts`, plan 7.5): shown only under an
  empty policy; fills it with the shop name, Location address, contact email and the returns window book pages already
  give search engines (Text & labels › `seoReturnDays`, 0 = no returns after shipping). `withStarter` re-reads the draft
  and keeps any saved words. The card says "A starting point, not legal advice"; the four texts await a lawyer's read.
- Settings › General › Your web address (`CustomDomainCard.tsx`, plan 2.9) shows the older "Domain & visibility" field
  when the server answers `not_available` (no `PLATFORM_DOMAINS_URL`). Plan 5.9: "Your main address" line, **Make main** on
  a live address and **Remove** on any address but the main one, each behind a confirm (`domainActions` in
  `customDomains.ts`; `CustomDomainCard.test.tsx`). Going back to the shop's own address is a button under the main line.
  **Bringing a domain over (14 November 2026):** each own address shows a Connect · Secure · Live tracker
  (`domainStages`), the card looks again by itself every `RECHECK_MS` while one isn't live (quietly, only on screen),
  lines to take out come first with Copy on each name and value, and the www partner's lines stay folded. Fixture:
  `admin-fixture.html?page=settings/general&domain=waiting|securing|live`.
- Settings › Payments › Card payments (`PlatformPaymentsCard.tsx`, plan 2.2b) replaces the Stripe keys card on platform
  shops.
- **What Stripe still needs (plan 7.9):** `account.status` carries `needs: [{ words, pastDue }]` (plain words made by
  the platform, `services/payments/requirements.js`), `deadline` and `pastDue`. `needsLine` (platformPayments.ts) says it
  ("Stripe needs your bank details by 12 November."); the card shows it above one **Continue with Stripe** button that
  asks for a fresh Stripe page on every press (Stripe's links work once and are never emailed). The `card-account`
  readiness row ticks only once `paymentsReady` (cards and payouts). While something is past due, `cardAccountAlert`
  (adminAlerts.ts, action `cardAccount` → Settings › Payments › Ways to pay) puts a banner on every admin page; the
  Dashboard's 5-minute alert check reads the status for Stripe platform shops. The platform emails the owner once.
- QuickBooks (`BookkeepingSettings.tsx`, pure `quickbooksLink.ts`, plan 7.16): Connect to QuickBooks in three
  steps (sign in with Intuit, one line per day or every order, match taxes and five accounts), then last day sent, Send
  again and Disconnect. **It lives in the app store (Julian, 12 November 2026):** Settings › Apps shows a built-in
  QuickBooks card (Open, or Coming soon until `adminApi.bookkeeping("status")` says `enabled`) and, once connected, a row
  under Installed with Manage. Open shows the steps on the Apps page at `#settings/apps/quickbooks` (sub tab `quickbooks`);
  the old `#settings/bookkeeping` is an alias for it, and Intuit sends the press back there. No menu lists it elsewhere.
  Fixture: `admin-fixture.html?page=settings/apps` (`&qb=off` or `&qb=connected`). The button is text only ("Connect to QuickBooks"), as
  Intuit asks; the admin has no French yet, so there is no French label. Tax names are each rate's `bookName` (plan 7.11)
  or "Tax <place>" until then.

## Bookkeeper role (28 October 2026, code plan 7.17)

Team role `bookkeeper` (Settings › Team, or the platform's account page): reads the money and changes nothing.
- **Rules:** `isBookkeeper()` in `firestore.rules` (verified pass, `role == "bookkeeper"`) appears only in three read
  rules: `orders` (get, list), `giftCards`, `analytics`. Never books, customers, newsletter, settings, keys, the Team or
  any write (`securityRules.test.ts` and the emulator script check). `isAdmin()` never names it.
- **Server:** `adminRole` ignores it, so every `requireAdmin` action refuses it. `requireBooksReader` (`roles.js`
  `booksReader`) lets it in only to `platformPayments` step `status` (payouts on or paused, the fee); `connect` stays
  admin-only.
- **Admin:** `Dashboard` asks `adminApi.bookkeeperSignIn()` before setting `user`; a bookkeeper gets
  `BookkeeperDesk.tsx` (period sales, tax and shipping collected, payouts, Orders and Sales report CSVs) and never the
  admin shell, so none of the admin's reads run. `bookkeeping.ts` (pure) blanks shoppers' and gift card recipients'
  email addresses in its downloads. A first sign-in learns the role after `login()` refreshes the pass (`onLogin`).
- **Stockroom:** the same role reads the tax centre's key-free copy (`apps/stockroom/src/lib/bookkeeper-copy.js`).
- **Accountant seat (13 November 2026):** people see the role as **Accountant** (id stays `bookkeeper`; Team page shortcut
  "Invite your accountant"; invite email `teamInvite.js` "Your access to <shop>'s books"). The desk has tabs Overview,
  Sales and tax, Transactions, Expenses, Receipts, Artist payouts (book shops): the owner's `TaxCenterView` drawn with no
  `onTaxCenter`/`onState` (so no write button shows) and `ReceiptsVaultCard` with no `onSaved`. Records come from
  `stockroomApi.loadForBookkeeper` (catalog, each item's records, and the Tax centre rebuilt from its copy by
  `taxCenterFromCopy`; never `taxCenter`, `invoiceSettings` or submissions). The stockroom rules let the role read
  `books/{id}`, `data/{part}` and the `catalog` setting (and the old Realtime Database books), never write. The copy now
  carries receipt links, `ref`, `voided` and the saved number-only rates; it refreshes when the owner next saves the
  Tax centre. Fixture: `admin-fixture.html?accountant=1` (`bookkeeperLoad.test.ts`).
  The desk's last tab, **Reports** (shops with a stockroom), reads `reportsForBookkeeper` (Bookkeeping › Reports'
  figures-only copy, below) through `loadBookkeeperSetting` and draws `stockroom/BookkeeperReportsCard.tsx`.

## Download for another shop system (28 October 2026, code plan 7.18)

Settings › General › Backups & export › **Download for another shop system** (`BackupsExportCard.tsx`, pure builders in
`shopExport.ts`). Books: one line per edition, extra photos on their own lines, in the older handle-rows headings
because those are what `shopMove.ts` reads (`shopExport.test.ts` round-trips the file through `planShopMove`); move to
the newer headings only together with shopMove. Gift cards stay out. Customers: buyers from orders plus newsletter
sign-ups; "Accepts Email Marketing" is yes only for a current subscriber who has not opted out. Words on screen never
name another system. The stockroom's matching stock file is `apps/stockroom/src/lib/stock-locations.js` (7.19).

## Download your shop (10 November 2026)

Settings › General › Tools › **Download your shop** (`DownloadShopCard.tsx`; also in the cancel step and on the paused/closed
`PlanDesk`). One click builds a zip in the browser from this shop's own admin reads (`takeoutRun.ts`, nothing leaves the
page): `products/` in four layouts (Shopify = `shopExport.ts`, WooCommerce, Squarespace, Big Cartel = `shopTakeout.ts`, each
read back by `shopMove.ts`; `shopTakeout.test.ts` round-trips them), `customers/`, `orders/`, `pages/`, `settings/` (private
keys stripped), `backup/books.json` and `images/` (`takeoutPhotos.ts`, best effort, 400 MB cap; `images.csv` lists any left at
their web address). The browser can read the photos only because the shared bucket answers reads from any address (readying step 8, `setup/sharedProject.js`, `photoAccess` in `clients/google.js`); a project readied before that needs the readying run again. Screen words say "another shop system"; only the files inside the zip name a system. It writes one
`export` audit-log line ("Downloaded the whole shop…") that the control room reads. The emailed server copy
(`services/export`) stays for closed shops' 90 days and privacy requests. A new layout = a writer in `shopTakeout.ts`, an entry
in `takeoutFiles`, a round-trip test.

**Back up to a folder (10 November 2026):** `LocalBackupCard.tsx` (Settings › General, under Download your shop) and
`localBackup.ts`. The press picks a folder once (File System Access, Chrome and Edge only; the handle lives in this browser's
IndexedDB, the plain facts in localStorage `lm:local-backup`); `backUpNow` builds the same files as the zip (`buildTakeout` in
`takeoutRun.ts`) into a dated sub-folder, replaces a same-day one and keeps the newest 7 of our own `shop-backup-…` folders only.
`LocalBackupAuto` (mounted in Dashboard) runs it quietly once a day when the toggle is on and the browser still allows the folder;
otherwise the card asks for a click. Copy always says the shop is also backed up in the cloud. One `export` audit-log line
("Backed up to a folder on the computer: …") feeds the control room's Took their data.

## Import keeps sizes and colours (plan 10.6, 29 October 2026)
`shopMove.ts` reads each version's choices by the old shop's option names (`picksOf`) and gives the product
`options` only when every version picks one value of the same options and no two versions match (`optionsOf`).
`planShopMove(…, { keepOptions })` writes them (`options` + `variants[].options`) only for a shop that doesn't sell
books: `BookImportDialog` reads the sign-up answer from `ShopSellsContext` (Dashboard). A books shop keeps today's
editions list, so an old shop's "Format: Hardcover" never turns into option buttons. `productsForAnotherShop` writes a
product's own Option1–3 Name/Value (names on its first line), so the export and import round-trip.

## Messages from Colophon (plan 19.14, 2 November 2026)

The platform's control room writes the admin-only `platform/messages` document (`{ messages: [{ id, words, level,
startsAt, endsAt }] }`, rules: admins read, no browser writes). `PlatformMessagesBar` (`PlatformMessagesBar.tsx`, under
`PlanBannerBar` in `Dashboard.tsx`) shows each message between its dates as an `rp-alert` banner over every admin page
(important ones in the warning tone), at most three, with Close kept in `localStorage` (`platformMessages.ts`
`pickPlatformMessages`, tested in `platformMessages.test.ts`, which also checks nothing outside `app/admin` reads it). The
storefront never imports it. Admin-only words, Studio-free.

## Setup mode (code plan 18.6, 3 November 2026)

The admin a press meets before its shop exists, served by the platform at `/app/` (`setup.html`, `src/setupMode/`,
built by `pnpm run build:setup` with `vite.setup.config.ts` into `dist-setup/`; the walkthrough serves it at `/app/`).
- **No shop database.** `main.tsx` signs in with the platform's own account (it loads `/signup/config.js` and the
  Firebase SDK the front door uses, so the front door's sign-in carries over) and never imports `../main`,
  `lib/firebase` or `adminApi`. Every answer goes to the press's setup record through `door.ts` (`GET /api/press`,
  `POST /api/press/setup`); the shop maker (18.9) carries it into the new shop.
- **Same shell and menu** (`pages.ts` `setupMenu` is `sidebarItems(NAV)`, nothing added): Plan stays under Settings, as in
  the open shop, and Help is a sidebar-footer button (`#help`). Home is the
  setup guide; Design (the Choose your look gallery), Settings › General, Settings › Plan and Help work; every other
  page is `OpensWithShop` and writes nothing. Pages live in the address (`#settings/general`); an address that names no
  page (the skip link's `#rp-main`) leaves the page alone, so nothing typed is lost. General saves only the fields that
  changed, so an answer saved meanwhile at the front door isn't written over.
- **Look gallery without the database:** `lookGallery.ts` holds the pure gallery parts; `ChooseLookWelcome` takes
  `apply` (setup mode passes one that does nothing) and loads `chooseLook.applyChosenLook` only when it isn't given.
- **Open my shop (18.8):** Settings › Plan ends with `OpenShopCard`: a terms tick (version from `/api/plans`
  `termsVersion`) and one button calling `door.openShop` (`POST /api/press/open`). The press then reads "Your shop is
  being made" and the top-bar button goes away. A refusal shows in plain words and the press stays in setup.
- **Books (18.7):** `setupMode/ImportPage.tsx` reads a product file in the browser (`planShopMove` with no books), shows
  the first 150 rows, problems first, with `importPreview.tsx` `ImportPreviewRows` (also used by `BookImportDialog`), then
  keeps it through `door.keepImport` (upload link from `POST /api/press/import`, a PUT straight to storage, then
  `/import/kept`). Each upload has its own path (`pendingImportPath`) and becomes the kept file only on `/import/kept`. The guide's
  Bring your books step is optional: counted only once a file is kept. The shop maker (18.9) brings it in.
- **First landing (4 November 2026):** Home's guide is an accordion (the next step open with its why, button and "How this
  works" help link from `pages.ts` `STEP_HELP`; any step opens on a click), then "Once your shop is made" (trial days
  only from `/api/plans`) and "Need a hand?" (`SETUP_QUESTIONS`, ask a person via `accountUrl`, default `/account/`).
  A "You're ready" card tops Home once only Create is left; the opened step is remembered per press for the visit
  (sessionStorage). On a phone the welcome title is smaller (`.rp-setup-home`, `setupMode/setup.css`). Locked pages say what they will do (`lockedPageLine`; pages.test.ts fails a locked menu page without a line) and lead
  back to the guide. Help ids are checked against `help/articles.js`.
- **Help in place (4 November 2026):** `main.tsx` loads the platform's `/help/articles.js` (one copy) into
  `SetupHelp.tsx` `helpAnswersFrom`; step help, Need a hand? and Help open answers in place, falling back to help-centre
  links when they didn't load. Help's **Ask a person** (`AskForm`, `id="ask"`) sends `door.askForHelp` →
  `POST /api/support/open` (no shopId: a press in setup has no shop; the body notes the press name), one request id per
  try so a retry makes one request.
- **Plan words:** free days are promised only when `/api/plans` gives a trial, and as "your first shop"
  (billing gives one trial per account). Prices that fail to load say so with Try again.
- **Hand-over and the making (code plan 18.9, 4 November 2026):** setup step 20 writes `firstWeek/handover` (look,
  admin look, kept file as `parts/<n>` pieces; rules: admin read, never written from a browser). `setupHandover.ts`
  reads it; Get started's bring step offers the kept file to `BookImportDialog` (`initialFile`), the look step passes
  `chosen` to `ChooseLookWelcome` (the setup look alone, See every look for the rest). A shop without a hand-over, or
  one that can't be read, runs Get started as before. A file that arrives after the bring step shows on `KeptFileCard`
  until `done.setupFile` (the bring step sets it too when it offered the file). In setup mode an `opening` press stays on Settings › Plan, where
  `CreateShopCard` asks `door.presses()` every 5 s (`making`: done of total, now) until the record is `open`, then
  shows Open my shop's admin (`openUrl`); `making.canRetry` adds Try again (`door.retryShop`). Every page but Help shows
  the timeline once the press isn't in setup.

## One admin for shop + stockroom (3 November 2026)

A shop whose profile has both apps gets the combined admin: `combined.ts` (`combinedAdmin`, `STOCKROOM_PAGES`),
`riso/nav.ts` `COMBINED_MENU`, `StockroomFrame.tsx` (the stockroom's pages, framed from `/stockroom/app` on the shop's
own address, kept open once opened), route `#stockroom/<page>`, and no Website · Inventory switcher. Shop-only shops keep
`MENU`. Full notes and the next steps: LMB-PLATFORM `docs/combined-admin.md`. A new stockroom page in the menu goes in
`STOCKROOM_PAGES` and `COMBINED_MENU` (combined.test.ts checks every page is listed once and exists in the stockroom).
Other pages ask the stockroom through `stockroomBridge.ts` (`ask`, `openBook`; the frame opens hidden on first need):
the book editor's **Stock and sales** tab (`StockroomBookPanel.tsx`, combined admin only) reads one book's figures from
the stockroom's own `bookSummary`, never from a copy here, and matches an unmatched book with `linkNewBook`.

## Sales channels and Social posts (plan 27.5-27.7, 4 November 2026)

Design and rules: `docs/social.md` (platform root). `SalesChannels.tsx` (tab `channels`, under Books in both menus) and
`SocialPosts.tsx` (tab `socialPosts`, under Orders; Marketing in the combined admin) share `socialChannels.ts` (pure,
tested). They call `adminApi.social(step, args)` → `functions/socialLink.js`. `#social-posts/book/<id>` opens the
composer on a product (Books › row › Post to social). Keep words lean (Julian, 4 November 2026): one short line per
card, no explanations the badge or button already gives. Screens: fixture `?page=channels` / `social-posts`.
Round two (4 November 2026, plan 27.10-27.12): Overview widget `social` ("Social media that sells", `socialPerformance`
in `overview/overviewTraffic.ts`, on the Marketing board), the composer's Square picture toggle (`square`, on by
default; `functions/socialPicture.js`) and the Shop alerts switch `socialPostFailed`.

## Partner company logos (4 November 2026)

A card or dialog about one outside company passes `logo` (`SectionCard logo="quickbooks"`, `Dialog logo={["instagram", "facebook"]}`); the logo sits on a white tile before the title in every look, day and night. Google sign-in uses `GoogleSignInButton` (Google's own style and words). Logos come only from `shared/brand-logos` (README there: sources, owners, rules); never redraw or recolour one, and never show a rival shop builder's.

## Design before the store (10 November 2026)

Sign-up's **Design my shop first** (join/) saves the answers (no terms, no store) and opens `/design/studio?press=<id>`:
the real Studio (`StudioEditor beforeShop`) with sample products, built by `vite.design.config.ts` into `dist-design/`
(site/build.js copies it to `/design/`; `/design/**` is the storefront the preview frames). `src/designFirst/beforeShop.ts`
is its draft store: every save goes to the press record's `design` (signup/pressRecord.js, ≤400 KB) through
`POST /api/press/setup`; parts that need a real store say `WITH_YOUR_STORE`. Studio autosaves there, hides Publish,
Save draft, Discard, Schedule and View website, and Done saves then goes back to join/. Setup step 20 hands `design` over
in `firstWeek/handover`; Get started's look step (`SignupDesignStage`) publishes it (the shop is still private) and
records `welcome { theme: themeBase id or "custom" }`, with Try again or **Pick a look instead** on a failure.

## Every combination (11 November 2026)
A product sold in options (`usesOptionPicker`) gets **Every combination** on the Editions tab (`VariantGrid.tsx`, pure
`variantGridRules.ts`): figures (combinations, in stock, sold out/low, price range), Set price / Set stock for every row
(stockroom-counted stock left alone, `fillEvery`) and one row per combination with price, SKU and stock. Edits go into the
editor's form and save with it (`updateBook` still keeps live stock). The long card per combination opens on request.
The Editions tab sits under `ShopWordsContext` with the editor's own `w`, and `goodsWords` turns edition(s) into
variant(s), so a non-book product reads Variants. Inventory rows carry `sku` (shown, searchable). Server stock and holds
per combination: `functions/productVariantsStock.test.js`. Fixture: `admin-fixture.html?variants=1&page=catalog/book/tee`.

## Design page (redesign, 11 November 2026)
The menu's Design / Online store item opens `design` (`DesignHome.tsx`, pure words in `designPageWords.ts`, `#design`), not
Studio: a mint tile with the live look (`design.themeBase.name`, `designPublishedAt`), an apricot tile with the changes
waiting (`diffDesigns` of the live design against `openWorkspace`'s draft, both through `normalizeDesign`), and Pages
(Home, then `getPages` with Live or Draft; a row opens Studio at `heroPage` / `page:<slug>`). Open Studio and View site
sit by the title. Studio (`settings/designer`, `#designer…`) is on no menu item; its links still open it directly, and
leaving it returns to `design`. Fixture: `admin-fixture.html?page=design`.

**Setup mode in the v4 shell (12 November 2026):** `src/setupMode/SetupAdmin.tsx` wears the open admin's v4 shell: the
flat rail with the Website · Stockroom switch (`setupMenu(side)` = `sidebarItems(NAV, sideMenu(side))`, `setupSide`),
one page header above the page, the item's pages as pills (Settings: the grouped column, `itemSections`), and General,
Payments and Plan as form kit pages (`SetupForm`: `FormPage` + `CardsAsSections`). Pages don't draw their own header
(Home keeps its welcome). Stockroom pages are locked and say what they hold (`lockedPageLine` falls back to the page's
description in `combined.ts`).

**Order detail as a page (12 November 2026, v4 mockup 1b):** an open order is its own page on every width
(`OrdersDesk` shows only the detail when an order is selected; Back returns to the table). `OrderDetail` sets the
shell's header with `PageHead` (order number, customer · date, ← Orders) and puts prev/next, Print packing slip and ⋯ in
`PageActions`. The workbench's step bar is Paid → Packed → Shipped → Delivered. A `StatusBar` says the next step
(`orderNextStep.ts`, pure and tested) and its button runs the same action as that step's own button (address review,
pack, dispatch, delivered); a label or a wrong address takes you to its step. The desktop Ship station side-by-side
view is gone; phones keep their list.

**v4 form kit (12 November 2026, Julian's mockups v4):** form pages use `riso/FormKit.tsx` (FormPage, FormSection, FormField,
SummaryRail, StatusBar). A page built from many SectionCards takes the kit look by wrapping them in
`<CardsAsSections.Provider value>` (`riso/components.tsx`): each card then draws as a kit section, and the older
TextField/SelectField inside take the kit's field look (`pressroom.css`). The product editor is its own page now (Dashboard renders
it in the content slot, not an overlay): tabs Details (every former tab as a section, one scroll; `goTo` scrolls to a field or
`[data-be-section]`) and Stock and sales (combined admin), a mint You keep rail and one StatusBar. Sub-pages with a back link use
`PageHead`; the shell hides the group's page list for them (`data-sub`).

**Settings form card (redesign, 11 November 2026):** `SectionCard bodyClassName="rp-formrows"` lays its TextField /
TextArea / SelectField children out as rows (label and hint left, control right, hairlines; stacked on phones; CSS in
`shared/admin-look/pressroom.css`). General opens on **Your press** (`gs-details`, first in `SUB_TABS`, so
`#settings/general` opens it and the store status tab is `#settings/general/store`): name, email, about, then the
ship-from address (anchor `gs-location`), then web address, What you sell, policies.

**Order page in Colophon (redesign, 11 November 2026):** restyle only (the mockups have no order page). Colophon-scoped
rules at the end of `fulfillment.css` (workbench clips to its rounded card, the active step is no longer a sunken band,
strip steps are rounded `--rp-surface-2` tiles with the current one ringed in `--rp-primary`, desktop only: phones keep
the tab strip) and in `OrdersDesk.tsx`'s inline CSS (queue `.od-list` is a borderless rounded card, the open row a
rounded tint with no edge bar, list headings in body type).

**Till payment sheet (12 November 2026, v4 mockup 1j):** the Till (`stockroom/TillPage.tsx`) has one **Charge <total>**
button; it opens `PaySheet` ("Take payment"): How they pay (`SHEET_PAYS`: Cash, Card reader, QR, Other = e-transfer or
free copy), and for a one-currency cart Exact / 20 / 50 / 100, Cash given and a Change due / Still to pay tile
(`cashChange`, `till.ts`). Charge runs the till's own `charge(method)` (queue, Undo, upload unchanged) and waits while the
cash typed is short. The stockroom app's own till has the same sheet (`apps/stockroom/CLAUDE.md`).

**Home in v4 (12 November 2026):** To do tiles (`RunTiles`, `OverviewParts.tsx`) take their tone from the job's kind
(`todoTone`: Orders mint, Sales apricot, Payments white, Stock sky, the rest lilac) and have **Mark done**, which hides a
tile in this browser while its count stays the same (`lm:home-done`, `{ "<kind>|<label>": count }`); nothing left shows
the mint All clear. Shop + stockroom: **Both sides at a glance** (`GlanceTile` in `HomePage.tsx`): orders to pack, items
low or out of stock (`stockroomGlance`: the Stock page's `needAttention`, opens Reorder) and owed by stockists
(`buildStockists().owed`, opens Stockists), read from the same records load as the stockroom to-dos. Home's header has no
buttons (the till is in the rail foot and the Selling today tile).

**Bulk bars on the lists (12 November 2026, v4):** Orders (`OrdersDesk.tsx` list) and Products (`BookCatalog.tsx`) have a
tick box per row and a header box (the rows shown; indeterminate when some are ticked). Ticking shows a bar inside the
table card: Orders "N selected · Mark packed · Clear" packs only `packableOf` orders (queue "Ready to pack") one by one
through `fulfillmentAction(id, "pack", { packingKey })`, toast "Nothing to pack in the selection" when none are; Products
"N selected · Set as draft · Clear" writes only `status: "draft"` through `updateBook(id, patch, loaded)` (the editor's
transactional save, `draftableOf` skips drafts). Failed rows stay ticked. The mockup's **Mark sold out** is not built:
the shop has no sold-out switch and stock counts belong to the stockroom (`lockLinkedStock`).

**Stockists in v4 (12 November 2026):** `stockroom/StockistsPage.tsx` opens with three tiles from `stockistsSummary`
(`stockists.ts`, pure): copies out (sky), sold not paid yet (apricot: `view.owed` and the pending, non-voided ledger
sales' copies) and settled this year (mint: invoices marked paid, by `paidAt`). The table adds Last settled (newest paid
invoice) and one action: **Settle** (one payable invoice → its Mark paid dialog; several → the stockist's drawer),
**Bill them** (owed but nothing billed → Invoices with that stockist) or Up to date. **Recent movements** lists
`recentMovements` (newest 8, voided left out). The mockup's shared Terms form is not built: commission is per stockist
(Edit details) and nothing stores a settle-every setting.

**Invoices in v4 (12 November 2026):** `stockroom/InvoicesCard` (InvoiceDialogs.tsx) opens with three tiles from
`invoicesSummary` (`invoiceMake.ts`, pure): Outstanding (sent, sky), Overdue (apricot when any) and Paid, last 30 days
(mint, by `paidAt`, now on `InvoiceRow`), then filter pills with counts (`INVOICE_FILTERS`, `inFilter`: Sent = owed, not
yet overdue). The table has Customer, Issued, Due, Amount, Status and one action: **Mark sent** for drafts
(`markSentChange`) and **Mark paid** for sent/overdue (confirm, then `markInvoicePaid` from `stockists.ts`, the same
settle Stockists uses). Create invoice and the details, reminders and letterhead buttons sit in the page header. The
mockup's "Download statements" is not built (no such feature) and its "Send" is labelled Mark sent (nothing is emailed).

**Tax centre and Bookkeeping (12 November 2026, mockup "Tax centre + Bookkeeping"):** the **Tax centre** item is one
page, `taxcenter` (`TaxCenterPage` = `taxPage("tax")`): `TaxTop part="page"` (tiles, rates | channel, Past filings and a
**Next filing** tile) plus `TaxSeasonCard`. Its header (`PageActions`) holds the year switcher (`YearSwitch.tsx`:
`moneyYears` from the earliest record, at least last year; `useMoneyYear` shared by every money page for the visit,
sessionStorage `lm:money-year`), **Mark period filed** (an ended quarter not yet filed) and Download tax summary. Periods
come from `yearPeriods(year)` (`taxPeriods.ts`: this year = open quarter + year to date; a past year = its quarters and
Whole of YYYY). **Bookkeeping** has five pills: `books` Overview (`BookOverview`: Revenue/Expenses/Net profit and Paid to
artists (publishers) or Gross profit from `yearFigures`, P&L, Where the money goes, Cash flow, Reports and exports,
stock value, card fees), `reconcile` Transactions (ReconcileView + ledger), `expenses` (missing costs first, Log expense,
recurring, rules, trips), `receipts` (`ReceiptsGrid.tsx`, pure `receiptsModel`; the drop zone opens Log expense with the
photo read) and `artists` (`ArtistPayouts.tsx`, pure `artistRows` from `authorMoneyPlan`; a row opens the book to settle;
hidden for non-publishers in `Dashboard` `hiddenPages`). Every Bookkeeping page's header has the year, **Log expense** and
**Export for accountant** (the year's ledger CSV). Old addresses open the new pages (`MOVED` in `combined.ts`:
taxsales/taxrates/taxfilings → taxcenter, taxledger → reconcile, taxcosts → expenses, taxyear → books). Payments
(`payouts`) and Insights (`intel`) are off the menu but still open from links. Not built (nothing behind them): bank feed
matching, chart of accounts, a setup tab, PDF reports, one-click Run payouts, tax registration and reminders.
`part="all"` still draws the old one-page layout (moneyReports tests). Fixture: `admin-fixture.html?page=stockroom/books`.
Analytics is split into the v4 pages Overview · Traffic · Books/Products · Checkout (`SUB_TABS.analytics`, `PageTabs` in `AnalyticsPage.tsx`); the period pills stay on every page.

**Payments page (12 November 2026):** `payouts` (`stockroom/PaymentsPage.tsx`, pure `paymentsModel.ts`) is off the
Bookkeeping menu since the Tax centre + Bookkeeping mockup but still opens from links: payouts paid out and pending,
payment links open and Pay by QR and links. Read-only.

**Receipts by email (beta, 12 November 2026):** Bookkeeping › Receipts opens with `stockroom/EmailReceipts.tsx` (API and
pure words in `receiptInboxApi.ts`, server `functions/receiptInbox.js`): Opening soon / off (Get my receipts address) / on
(the address with Copy, Check now, ⋯ How it works · Get a new address · Turn off, Gmail's forwarding code, the waiting
receipts). **Check and add** opens the Log expense page with `emailReceipt` (`LogExpenseCard`): the email's file is kept
first, the expense is saved with it attached in one write, then the email is cleared; a failed file adds nothing. Not a
port of the old Gmail receipt finder (Julian didn't like it): no Gmail sign-in, no scanning a mailbox. Fixture:
`admin-fixture.html?page=stockroom/receipts` (`&receipts=off|soon|code`).

## Bank feed (beta, a paid add-on, 13 November 2026)

Bookkeeping › Transactions opens with the **Bank feed** card (`stockroom/BankFeed.tsx`, above `ReconcileView`), always
marked Beta and "with Plaid" (`PlaidLogo.tsx`, Plaid's own logo in the text colour; the owner asked for Plaid to be
named and shown). States: Opening soon (`available: false`) · the add-on's price with **Add bank feed** (to Settings ›
Plan) · **Connect your bank with Plaid** (Plaid Link, loaded only on that press, `bankFeedApi.connect`) · the banks and
**To review**. `bankMatch.ts` (pure) says what each line most likely is: a card payout (`reconcileModel` net amount,
a day before to five days after), an expense already in the books (same amount and currency within four days), else a
new expense under the sorting rules' category (`categoryFromRules`). Confirm, Add expense (saved with `saveTaxCenter` +
`addBusinessExpense` under one stable id per line, then `decide` marks it `added`) or Skip; **Confirm all** covers
payouts and existing expenses only. Without `onTaxCenter` (the bookkeeper) the card is read-only.
- **The add-on** is `AddOnsCard` on Settings › Plan (`BillingHub.tsx`, `addOns.css`), shown only when the billing
  status carries `addOns.bankFeed` (the platform has opened it); `billingCall(plan, "add-on", { addOn: "bank-feed", on })`.
  The words say when it is billed (after a calendar month a bank was connected; nothing in the trial) and that turning
  it off disconnects the banks.
- Fixture: `admin-fixture.html?page=stockroom/reconcile` (`&bank=soon|off|connect|signin|empty`) and
  `?plan=open&page=settings/plan` (`&bankaddon=on|none`). Tests: `BankFeed.test.tsx`, `bankMatch.test.ts`.

**Bookkeeping › Reports (13 November 2026):** sixth pill `bkreports` (`stockroom/ReportsPage.tsx`, pure figures in
`stockroom/moneyStatements.ts`): Cash today / You own / In 90 days tiles, a **balance sheet** for any day (cash = the
ledger's money in less out to that day, less unpaid invoices, plus unfiled website sales tax held; owed = unpaid invoices;
stock at cost; owes = unfiled sales tax by quarter (`unfiledSalesTax`, `filingsOf`) and artist shares; past days use
today's stock and shares, said in a note), spreadsheet and Print or save PDF (`documentKit`), the **90-day cash forecast**
(`cashForecast`: invoices on their due day or today when late, recurring costs via `chargesBetween`, expected costs,
sales tax on its due day, and the last 90 days' usual weekly sales; 13 weeks drawn by `ForecastChart`) and the header's
**Download tax pack** (`taxPackFiles` + `packReceipts`: numbered CSVs, every cloud receipt fetched into `receipts/`,
misses listed). Unpaid supplier bills (`billList`, dated by `billDate`, paid by `paidDate`) are the **Bills to pay** liability; the
forecast takes its invoices, repeating invoices and bills from `moneyDue.ts` (sources `invoice`/`repeat`/`bill`). Opening the page saves `bookkeeperReports.ts`'s copy as
the setting `reportsForBookkeeper` (no customer names, no receipt links; `day` keeps it to one write a day unless a figure
changes); the stockroom rules open that one setting to the bookkeeper (firestore.rules, database.rules.json, the emulator
script's two-shop checks). Fixture: `admin-fixture.html?page=stockroom/bkreports`.

**Quotes, repeating invoices and bills to pay (13 November 2026):** Invoices has three tabs (`invoices`, `quotes`,
`recurring`, one "Invoices" title in `combined.ts`, menu names in `riso/nav.ts`); Bookkeeping gains `bills` (Bills to pay).
- **Quotes** (`quoteMake.ts`, `QuotesPage.tsx`): the book state's `quotes` list (id-keyed, merged row by row), numbers
  `Q-YYYY-NNN`, statuses draft/sent/accepted/declined; Expired is read, never stored (sent and past `validUntil`).
  `acceptQuoteChange` makes the draft invoice and stamps the quote in one save, idempotent by the invoice id the page
  fixes before the first try. The paper's quote mode (`invoicePaper.ts` `{ quote: true }`) has no payment link or bank.
  The editor is `InvoiceEditor kind="quote"`.
- **Repeating** (`recurringInvoices.ts`, `RepeatingPage.tsx`): the book state's `recurringInvoices` list. The run is
  client-side like the reminders (`AutoReminders.tsx` → `sweepRepeating`, weekdays 9 to 6, at most 12 a run): the
  invoice id is `inv-<pattern>-<date>` so two tabs file it once, the email is stamped on the invoice before it goes
  (`stampRepeatEmail`) and the invoice turns sent only when it went, so autoRemind chases it like any other. Months keep
  the anchor day (`nextDay`). Invoices › an invoice › Repeat it starts one (`repeatFromInvoice`).
- **Bills to pay** (`bills.ts`, `BillsPage.tsx`): `taxCenter.bills`. `payBill` logs the expense through
  `addBusinessExpense` (vendor, `fromBill`, the bill's file as receipt) and marks the bill paid in one setting save.
  Pending notes stay for costs with no amount yet; "From a cost you noted" turns one into a bill and clears it in the
  same save. `billsAlert` (due within `REMIND_DAYS` or late) is an alert with action `bills`.
- **Alerts:** Dashboard keeps the automatic runs' alerts by id (`reminderAlerts`), so one never hides another.
- **For the forecast and balance sheet:** `moneyDue.ts` (`openInvoices`, `openBills`, `expectedRepeats`, `moneyDue`)
  gives one row shape (kind, direction in/out, amount in its own currency, due day, late). Read it; don't re-derive.

## Live visitors (13 November 2026, gap list 34)

Analytics' "on the shop now" uses Google's figure when Google is connected, otherwise the shop's own count:
`src/app/lib/liveVisitors.ts`. Each storefront tab that `trackingAllowed()` lets count, while on screen, adds one to the
current UTC minute of `live/<UTC day>` (`m.<minute of the day>`) once a minute (`startLivePings`, started from
`useSiteData`). The admin watches today's doc (`adminApi.watchLiveVisitors`) and shows the larger of the last full minute
and this one (`liveNow`). `firestore.rules` › `live`: a visitor raises one minute within two of the server clock by one,
on the server's day, and can't rewrite or remove anything; only the admin reads it (emulator checks, two-shop check).
One small doc per day; a browser whose clock is off by more than two minutes isn't counted.

## Admin walkthrough and Help page (14 November 2026)
`walkthrough/tourSteps.ts` (pure: stops, chapters, `tourFor`, card placement) and `walkthrough/AdminTour.tsx` (welcome, a
spotlit stop per page, end card). Offered once per owner (`walkthrough/tourStore.ts`, value `tour-2`, device + `adminPrefs`);
again from Help or the avatar menu. Each stop points at the rail item `[data-nav]`, or on phones the bottom pill / More / menu
button. A new menu page that matters gets a stop. Help is the `#help` page (ask box on a mint tile; search in helpAnswers.ts: stems, stop words, same-meaning groups, one-letter typos, ALSO_ASKED owner words per answer, checked by helpQuestions.test.ts — add a question there when an owner reports a miss; the best answer in full, other matches as links, Take the tour · Ask a person; Julian 14 Nov: keep it simple, and help is admin-only: the public site has no Help link) (`HelpPage.tsx`, pure `helpAnswers.ts`), reading the
platform's `help/articles.js` through the `@help` alias. Fixture: `admin-fixture.html?tour=1`.
Help best practices (14 Nov): answers for the page Help was opened from come first (`answersForPage`, Dashboard's `helpFrom`), each answer asks "Did this answer your question?", Ask a person carries the question as `?subject=` (`askWith`; accounts/app.js fills the form), Related = same topic (`relatedTo`), See all answers by topic, "/" focuses the box, Escape/Clear empties it. A missed question with no answer at all needs a new article in help/articles.js (update help.test.js's count).

## Running costs tracker (14 November 2026)
Settings › Billing › **Running costs** (`RunningCosts.tsx`, `runningCosts.css`; words in `platformBilling.ts`:
`billEstimate`, `trendWords`, `alertWords`, `moneyLike`). It asks the platform's billing door for `costs`
(`services/billing/costTracker.js` + `billing.costTracker`, the same meters and straight-line estimate as the heads-up
email) and only lays the answer out: So far (mint), By month end (apricot), the month's bill (fee, founding discount on
the fee only, running cost, tax at the rate of the next bill's `cents`), Where it goes (five plain groups that add up to
the total), Month by month (billed months, this month dashed as the estimate) and the email-me amount with an on-track
line. Nothing measured yet, or a failed read, falls back to the three plain facts. No Home tile: the v4 Home has no
slot for one. Fixture: `admin-fixture.html?plan=open&page=settings/billing` (`&costs=over|new|trial`, `&cur=usd`,
`&founding=1`). Control room: Costs › Each shop's use › "Owner sees so far".
**Records by the day + heads-up alert (14 November 2026):** Shop records is the shop's share of the shared database
(`services/usage` `databaseUsage` reads Firestore's own figures, `shareDatabase` splits them by each shop's other use, the
same split reconciliation gives), so it is no longer $0 until the month closes. So far / month end come from `monthPace`
(`services/billing/runningCost.js`: sizes kept are a whole month's price, never multiplied by the straight line), shared by
the tracker, the control room and the heads-up email. When the email goes, billing stores `costAlert.headsUp`, which
`shopPlan.js` copies to `platform/plan` as `headsUp`; `billHeadsUpAlert` (adminAlerts.ts) turns it into an Alerts tile
(action `billing`) for the rest of that month; raising the amount past the month end takes it off. No extra reads: the
admin already watches `platform/plan`. Fixture: `admin-fixture.html?plan=open&costs=over&page=alerts`.
**Files note (Digital D3b, 18 November 2026):** the platform's daily running-cost job also gives a shop whose files kept
cost more than $5 this month (`STORAGE_NOTE_CENTS`, `services/billing` `storageNotes`, once a month, no email) a
`storageNote` { month, amount, size } on `platform/plan`; `storageCostAlert` (adminAlerts.ts, action `billing`) shows it
on the Alerts page for the rest of that month. Downloads of bought files now count in "Visitors" on Running costs
("…, 400 MB of it downloads", `fileGb`).
**Text reminders line (17 November 2026):** when the platform's `costs` answer has `texts` (`accounts/billingRoutes.js` `textsLine`, from `services/texts` `forShop`), `textsWords` in `platformBilling.ts` puts one hint under Where it goes: the month's texts and cost so far, or "free during your trial". Control room: Costs › Each shop's use › Texts. Fixture: `&texts=sent`.

## Bookings (beta, 14 November 2026)
Orders › **Bookings** (`Bookings.tsx`, `bookings.css`, pure `bookingsView.ts`, calls in `bookingsApi.ts`) shows only while
`platform/features.bookings` is true (`useBookingsOn`, Dashboard hides the page otherwise; rules let admins read
`platform/features`, nobody write it). Tabs: Calendar (a week, new / move / cancel / no-show / paid at the shop),
Services, Hours & rules. Every write goes to the server (`bookingsAdmin`), never straight to Firestore. Turned on per shop
in the control room's shop record › Bookings (beta). Fixture: `admin-fixture.html?page=bookings`.
**Group classes:** the service dialog's *Who can book a time* (One customer / A group class: places and weekly class
times). In the week, everyone at one start of a class shares a card (`daySlots`, `classCount` in `bookingsView.ts`); a
name opens that person's booking.
**Waiting list:** the week reads op `waitlist` for its seven days (again whenever the bookings change) and shows a
dashed "N waiting" pill under a day's cards (`waitingByDay`, `waitingText`); it opens `WaitingDialog` (name, email,
what they wait for, Remove = op `removeWaiting`). The server emails them; the owner never has to. Someone holding a
freed place (16 November 2026) shows "Place held until <time>" (`heldUntil`); removing them passes it on. The calendar
shows each hold too (`heldPlaces` / `placeHolds` in `bookingsView.ts`, op `waitlist`'s `heldStart`): inside its class card
as a dashed person (counted against Add a person), any other as a dashed row of its own; both open the waiting list.
Hours & rules › **Hold a freed place for** sets `waitHoldMinutes`.
**Figures tab:** the last six months (`FiguresPanel`): one read of the bookings (`readBookingsBetween`, admin read of
the shop's own folder, no server call) into `bookingFigures` (`bookingsView.ts`): a confirmed booking counts (no-shows
too), a held one doesn't, money is what was paid less refunds (a kept deposit counts), each booking sits on its own
day in the shop's zone. Bars are plain CSS with the numbers beside them. Fixture: 64 older sample bookings.
**Deposits (15 November 2026):** the service dialog's *When they pay* (When they book / A deposit now / At the visit;
a deposit is an amount or a share of the price, `depositHint` says both parts). A booking's drawer says "deposit paid by
card, … to pay at the shop" (`paymentText`) with the switch **Rest paid at the shop**; cancel offers to refund or keep
only what the card took. Week and Figures money use `moneyTaken` / `moneyKept`; services Home counts a deposit booking
with a balance as one to mark paid. Fixture: service "Half-day workshop", booking "Flo Example".
**Card on file (16 November 2026):** the service dialog's *Missed bookings* (hidden when paid in full; a note on
Square shops) switches on **Keep a card on file** and sets the fee. The drawer shows "Card on file: Visa ending 4242",
and once `feeChargeable` a `.bkg-fee` panel with **Charge fee** opens `FeeDialog` (any amount up to the fee). Fixture:
service "review" holds a card with a $20 fee; booking "Fay Example" is a no-show with a card.
**Pay the rest (16 November 2026):** a booking with `restPayable` shows `PayRestPanel` in the drawer ("$90.00 left to pay"):
**Copy pay link**, **Email it** and **Show QR code** all call op `payLink` (the same link each time); the code is a dialog
with `qrPicture` (`stockroom/qrCodesStore`). `paymentText` says "Paid … by card (deposit, then the rest online)" once `rest`
is in. Fixture: "Flo Example" (deposit) and "Eve Example" (at the shop) show the panel; op `payLink` answers a sample link.
**Tips (16 November 2026):** Hours & rules has a **Tips** tile (`TipsTile`: Ask clients for a tip, and the choices as
"15, 18, 20", saved on blur through `cleanTipPercents`, then with the rest of the form). The drawer shows "Tip: $8.00 by
card" (`tipTaken`). Fixture: tips on; "Ben Example" has an $8 tip.

**Take a payment (16 November 2026, Services plan phase 3):** page `takePayment` (`#take-payment`, `TakePayment.tsx`,
pure `deskPayment.ts`), its own menu item in the services menus and beside Bookings elsewhere, hidden with Bookings.
*Someone at the desk* (service, name, optional email, amount) calls op `walkIn`; *Still to pay today* lists today's
`restPayable` bookings and calls `payLink`. Both open one QR dialog that follows the booking live (`deskState`): Paid
with the tip once `rest` lands, or **Paid another way** (`paidAtShop`). Fixture: `admin-fixture.html?page=takePayment`.
**Card readers (17 November 2026):** a *Card readers* tile (op `readers`: Online/Offline, **Add a reader** with the pairing
code and a name → `readerAdd`, **Remove** behind a confirm). With readers, the QR dialog leads with **Send to card reader**
(a picker when there are several) → `readerCharge`; while `readerOpen` it shows the amount and *Waiting for the card…*,
asks `readerCheck` every 2 s, and offers **Cancel payment** and, in test mode, **Pay with a test card**. A decline shows
the reader's words and **Try again**. Fixture: `&readers=none` (no card payments), `&readers=empty`, `&readers=square`,
`&reader=decline`. **Square Terminals (17 November 2026):** when `readers.pairsWithCode`, Add a reader opens
`PairTerminal` (name → **Get a code** → the code in a mint box, **New code** / **Done**, which re-reads `readers`). Add
and Remove re-read the list (the server answers them with `ok`, not the list). `online: null` shows no badge.

**Discount codes on bookings (16 November 2026):** Discounts › edit › **Works on bookings too** (`forBookings`, only while
`useBookingsOn` and for a manual percentage or amount code on the whole order; saved false otherwise). The booking drawer
shows the code and what it took off ("use given back" once cancelled). Server rules: functions/CLAUDE.md › Bookings.

**Gift cards on bookings (16 November 2026):** the drawer has a Gift card row (last four, amount, "put back on the card"),
`paymentText` says "by gift card" or "by card and gift card", and Cancel opens `CancelDialog` for a gift-paid booking too,
with **Put $x back on their gift card** (on by default; off sends `giftBack: false`). Gift cards › a card › History names
booking lines (`historyLabelOf`) and links to Bookings.

**Packs of visits (16 November 2026):** the service dialog's **Pack of visits** (paid services only): Sell a pack of visits,
then visits, pack price and Use within (`packHint` says the saving). A **Packs** tab shows once any service has
`packVisits` (`PacksPanel`, op `packs`, rules `packList` / `packState` / `packLeftText` in `bookingsView.ts`): open packs
first, the ones running out at the top, a dot per visit, Book by, and **Close** (`ClosePackDialog`: refund the unused
visits, an amount, or nothing; op `packClose`). A booking made with a pack says "With their pack ending K7QD, visit 2 of 5"
(`paymentText`), and Cancel asks **Put the visit back on their pack** (off = `packBack: false`, a late cancel). Fixture:
"Risograph printing session" sells a pack, "Kai Example" booked with one, six sample packs. Tests: `bookingsPacks.test.ts`.

**Service sales in the money pages (17 November 2026, Bookings plan phase 4).** The Tax centre, Bookkeeping and Reports
load through `stockroom/moneyRecords.ts` `loadMoneyRecords`: the stockroom's records plus `serviceSales` (pure rules in
`stockroom/serviceSales.ts`), read with `readBookingsBetween` (a failed read leaves bookings out, never fails the page).
A booking counts on its visit day in the shop's zone once that day has come, with `moneyKept` (card, gift card, at the
shop, fee, less refunds); a tip is its own `Tip` row (money in, not a sale, not taxed); held bookings and ones that kept
nothing are left out. `taxCenterModel` adds the rows (`sourceType` `booking` / `bookingTip`, `sourceId` `bookings`) to the
ledger and its totals (`MoneySources`); `taxPeriodModel` gives them a **Bookings** channel and rate line ("No tax
charged"); `yearFigures` adds them to revenue (`services`, P&L shows Product sales and Bookings) and the tax report CSV.
Never saved anywhere: the stockroom knows nothing of them. The accountant's desk doesn't read bookings yet.
Fixture: `admin-fixture.html?page=stockroom/taxcenter` (and `stockroom/books`). Tests: `stockroom/serviceSales.test.ts`.
**Tax on a service (17 November 2026):** the service dialog's **Charge sales tax** (`chargeTax`, priced services only;
the card shows "Plus tax") and the drawer's Tax row ("$5.85 included (HST ON)"). `serviceSales` keeps `taxMinor` and
`taxLines` (scaled to what was kept); the ledger's Sale row is net of tax with `taxAmount` and `taxes { name: cents }`;
`taxPeriodModel` puts booking tax on its own rate lines (note "Bookings"), untaxed visits on "No tax charged", and adds
it to `taxCents`. `yearFigures` revenue is net of tax. Fixture: the riso session charges HST ("Ben Example").
**Packs of visits in the money pages (17 November 2026):** `readServiceSales` also reads op `packs` (`loadPacks`; a
failed read, e.g. the accountant, leaves packs out) into `packSales`: a sale on the shop day it was paid, the price
less any refund, with its tax share (`taxIn`), id `pack-<id>`, `kind: "pack"`. Pack visits book at no price, so nothing
counts twice. Tests: `serviceSales.test.ts`, `moneyRecords.test.ts`.

## Services shops (14 November 2026, phase 1)
A shop whose sign-up answer is a service one (`sellsServices` in `shared/shopSells.ts`: hair, wellness, lessons, fitness,
studio, services) gets `MenuKind` "services" (`riso/nav.ts` `adminMenu` / `sideMenu`: Calendar, Clients, Messages, Sales,
Marketing, Analytics, Online store, Settings; second side "Money" = invoices, tax, bookkeeping), client words
(`servicesWords`), no Shipping settings and no fair mode. `firstWeek/start.sellsProducts` (Settings › General › What you
do › **Sell products too**, event `SELLS_PRODUCTS_CHANGED_EVENT`) gives it the normal shop menu back. Setup turns Bookings
on for it. The rules let a shop save a service answer only when it is a services one already or the control room has turned
Bookings on for it (`platform/features.bookings`); the kind is picked at sign-up while the control room's "Services
shops can sign up" is on. **Switching kind (16 November 2026):** in such a shop, What you sell / What you do offers both
groups (`sellsGroupsFor`), and a change of kind asks first (`kindSwitchQuestion`) and fires `SELLS_CHANGED_EVENT`, so the
menu and Home follow at once. Nothing is moved or removed either way. Fixture: `admin-fixture.html?sells=hair` (`&products=1`).
Tests: `servicesShop.test.ts`.

**Setting up (`servicesSetup.ts`, `servicesOnly(doc)` = services answer without Sell products too).** Get started walks
details → **services** (`overview/ServicesStage.tsx`, recorded in `bring` as `skipped` so Your move so far stays away) →
look → Get paid → open: no products step, no shipping step (`startRun.ts`). The setup guide uses `SERVICES_ORDER`
(`firstWeek.ts`: add-services, hours, logo, look, taxes, payments, policies, booking-page, address, open, google). Ready
to sell (`launchReadiness` input `bookings`, read by `launchCheck.readBookingsFacts`; undefined for every other shop)
swaps the books, shipping, catalogue and practice-order rows for `services`, `booking-hours` and `booking-page`, and asks
for privacy and terms only. `servicesWords` keeps the verb "book" ("ready to book", "Book a time") in all three twins.
Fixture: `?sells=hair&bookings=new` (nothing set up), `&start=1` (the services step). **Home** (`overview/HomeServices.tsx`, rules in
`overview/servicesHome.ts`; `HomePage` prop `services` from Dashboard's menu kind): To do is appointments to mark paid,
messages, privacy requests and the Money side's payments; Today is the day's appointments, who is next, the next seven
days as bars and Coming up, followed live from Bookings.
**Services Home, phase 6 (17 November 2026):** six tiles. Next client (mint) shows "in 25 min" (`startsIn`), the
person and room, a money line (`moneyLine`: free, paid, deposit, at the visit, pack visit, saved card) and Open client
(`#customers?q=<email>`, read by Customers on mount). Needs you (`data-tone="ink"`) lists `ServicesDay.fees`
(`feeChargeable`, newest first) and the waitlist count for the next 7 days (op `waitlist`, a failed read shows 0).
Taken today is `moneyKept` + `tipTaken` over today's confirmed and cancelled bookings (a cancel with no refund counts
as kept). Open times this week is left out: it would need a server times call per day.

## Bookings: who's coming and adding to a class (16 November 2026)

- Each calendar day with bookings has a clipboard button (`DayListDialog` in `Bookings.tsx`): the day by start
  (`dayList` / `dayListRows` in `bookingsView.ts`), names open the booking. **Print** uses `bookingsDaySheet.ts` (plain
  black on white, a box to tick per person, everything escaped); **Spreadsheet** saves a CSV with one column per question.
- A class card with places left and a start still to come shows **Add a person** (`AddToClassDialog`): the server's
  existing `create` op, so places are still enforced there. Tests: `bookingsDayList.test.ts`.
- The Calendar has a **Week | List** switch (remembered per computer, `colophon.bookings.view`). `ListView` follows its own
  range (`listRange`: Coming up 90 days ahead, Past 60 days back, Cancelled both) and filters with `bookingList` (search
  over name, email, phone, service, accents ignored; one service), grouped by the shop's day; rows open the booking.
  Tests: `bookingsList.test.ts`. The fixture's `follow` includes its older bookings so Past has rows.
- **Customers** (`Customers.tsx`) reads bookings once when `useBookingsOn` (a year back, six months ahead,
  `readBookingsBetween`) and merges them with `withBookings` (`customerInsights.ts`): each row gets `bookings` by email,
  people who only booked are segment `booked` (no money figure counts them). `CustomerDetail` takes `showBookings` for
  its Bookings tab. Dialog page tabs scroll sideways on phones and phone dialogs have `min-width: 0` (`riso.css`).
- Hours & rules › **Second reminder** (`secondReminderHours`, only choices under the first) and **Your morning list**
  (`dailySummary`). **Your calendar** › **Put bookings straight into Google Calendar** (`googleCalendar`, saved with the
  form; the save toast says whether Google is linked and how many bookings went in). The service dialog's **Video call with
  Google Meet** (`meet`, one-customer services only; a "Video call" tag on the card); the drawer links `meetUrl`. Fixture:
  "Portfolio review" is a video call and "Ada Example" has a link.

## Bookings: team and rooms (17 November 2026)
Bookings › **Team & rooms** (`TeamPanel` in `Bookings.tsx`, CSS `.bkg-team*` / `.bkg-person*` in `bookings.css`): add people
(`PersonDialog`: name, Taking bookings, Every service or a list, Your opening hours or their own (`WeekHoursEditor`), days
off) and rooms; saves go through op `saveSettings` with the whole settings (`MAX_STAFF` 20, `MAX_ROOMS` 10). Removing
asks first. The service dialog picks a room. The booking drawer shows who takes it and the room, and the new-booking and
move dialogs let the owner pick a person or anyone free (`staffId`). Server rules: functions/CLAUDE.md › Bookings › Staff
and rooms. Fixture: `admin-fixture.html?page=bookings&team=1` (Ana does all, Ben riso and workshops on his own hours, Cy
not taking bookings; the riso service uses the print room).

**Team day (17 November 2026, phase 4 part 2):** Calendar › Team day (shown once the shop lists people; the saved view
falls back to Week otherwise) is `TeamDayView`: pure `teamDay(rows, settings, day, zone)` / `hourLabel` in
`bookingsView.ts` (tested) give the columns, the grid's whole hours and each card's minutes, lanes for overlaps. Classes
`bkg-tday-*` (not `bkg-team-*`, which is the Team & rooms tab); `--bkg-min` is one minute's height; short cards
(`data-short`) are one line. Moving the day to another week moves the shared week (`showDay`). The person dialog has
Their own day: an email (morning list) and `PersonCalendar` (op `calendarFeed` with `staffId`). Fixture:
`admin-fixture.html?team=1&page=bookings`.

**Team pay (Beta, 17 November 2026, Services plan 2 extras; `tasks/todo/2026-11-17-team-pay.md`):** Bookings › Team pay
(shown once the shop lists people) is `PayPanel`: pure `teamPay(rows, staff, zone, month)` / `teamPayRows` in
`bookingsView.ts` (tested). Takings before tax are `moneyKept` less `taxIn`; commission is each person's
`commissionPercent` (`commissionOf` in `shared/bookingTimes.ts`: 0.5 to 100 in half steps, else none) of that; tips are
`tipTaken`, never part of takings. Visits are confirmed and not no-shows; held bookings never count; the month is the
shop's own day. Bookings with no person sit on a last line with no commission. The person dialog's Their pay field sets
the share; the public booking page's staff list never includes it. Shown only, never paid. Classes `.bkg-pay*`.

**Their Google Calendar (Beta, 17 November 2026, B6, `tasks/todo/2026-11-17-team-google-calendars.md`):** a saved
person's dialog has `PersonGoogle`: op `teamCalendar` steps `status` (Linked / Needs linking again, the account),
`link` (`send: true` emails it to the person's address; else Copy a link) and `unlink` (asks first). "Coming soon" while
the platform's calendar permission is off. Busy times arrive as day items (functions/CLAUDE.md › Bookings). Fixture:
`?team=1&page=bookings` (Ana linked; `&teamcal=soon`).

**Share your booking page (Beta, 17 November 2026):** the hero card's Share opens `ShareDialog`: what it opens (the page,
a service, a person for it), the link (`bookingShareLink`: `?service=` and `?with=`, as `wantedFromSearch` reads them),
a QR code (`qrPicture`, downloadable) and a Book now button (`bookButtonHtml`: a plain new-tab link with its look written
in, words escaped; tested). No frame embed on purpose: the shop's pages send `X-Frame-Options: SAMEORIGIN`.

## Client records (17 November 2026, services plan phase 5)

Plan: `tasks/todo/2026-11-17-client-records.md`. Customers (Clients in a services shop) › a client › Summary leads with
the **client card** whenever they have bookings (or always in a services shop with Bookings on): `clientCard(bookings,
packs, email, now)` in `customerInsights.ts` (visits = confirmed, ended, not missed; spent = `moneyKept`, tips never;
no-shows; next visit; the newest saved card; the client's open packs with visits left, from op `packs`, read once per
page visit; the newest booking answers; phone; `again` = the last visit's (else the next booking's) service and person).
`ClientCardView` in `Customers.tsx`, styles `clientCard.css` (`.cc-*`, tokens only). **Book again** closes the client
window (asking first about an unsaved note) and opens `BookAgainDialog` (lazy from `Bookings.tsx`): the New booking
window filled in (`BookAgain`: service, the same person if they still take it, name, email, phone); a booking re-reads
the page's bookings. Notes: a services shop calls the tab **Private notes** (for the team; clients never see it), and
the tab has a **Phone** field: `customerNotes.phone` (≤ 40, rules + emulator incl. another-shop check). Bring customers
over (`ShopMoveDialogs.tsx`, `services` prop) says clients and "your old booking tool"; `readCustomerExport` also reads
booking-tool columns (Client Name, Mobile/Phone, Total Visits, No Shows, Last Visit, Client Notes) into `phone`,
`visits`, `noShows`, `lastVisit`, and `planCustomerNotes` writes the phone (one typed here wins) and "12 visits there ·
1 missed · last visit …". Segments in a services shop read Booked / Brought over. Fixture
`admin-fixture.html?page=customers&sells=hair` › Ben Example (ben@example.com): visits, a missed visit with a card and
fee, answers, a pack and a note with his phone.

## Shipping zones as a page (16 November 2026)
Settings › Shipping › a profile › **Add a zone** / a zone's name opens `shipping/ZonePage.tsx` (v4 form kit, `zonePage.css`,
tokens only) in place of the old dialog; the pure picks live in `shipping/zonePlaces.ts` (tested). Quick picks (home
country, its far-off part, the neighbour, Europe, Everywhere else), one search over countries and US/Canadian states,
picked chips in a mint tray, then every continent › country › state with tri-state boxes. A place another zone of the
profile holds shows "In <zone>"; a held country's states can still be picked (a state wins over its country at
checkout). The name follows `suggestName` until the owner types one; a new zone can take a first flat price
("Standard shipping"). Zones save ISO codes only (`zoneFromPicks`, `continents: []`). The profile lists each zone by
`zoneSummary` and, when no zone catches everywhere else (`lacksEverywhereElse`), offers **Add Everywhere else**.
Fixture: `admin-fixture.html?shipping=1&page=settings/shipping` › Fix profile › Add a zone.

## Shipping profiles workspace (17 November 2026)
Settings › Shipping › Profiles is one workspace (`shipping/ShippingProfilesWorkspace.tsx`, Julian's "Shipping Profiles v2" mockup; since 17 November the profiles are a row of cards across the top, his option A, and the workspace fills the width with zones side by side): profile cards, books, zones with an in-card place picker (quick picks, continents, countries, CA/US provinces and states; no search), Try it (`tryIt` uses `matchShippingZone`/`computeShippingCost` on the draft) and a fixed Save bar. Every edit is a draft; `savePlan` (`shipping/profilesWorkspace.ts`) turns it into creates, deletes, updates and book moves. New profiles come from the 3-step wizard (books first). The old list, profile editor and NewShippingProfileDialog are gone from this tab; the zone/rate editor code below the workspace is still reached by nothing else and can be removed next.

**Text reminders (17 November 2026, Services plan phase 7):** Calendar › Hours & rules › **Text reminders** (`TextsTile`
in `Bookings.tsx`, before Tips) asks op `textStatus`: "Opening soon" badge while the platform has no text keys, else the
switch **Send reminders by text too** (`textReminders`, saved with the form) and the price per text, billed at cost.
Fixture: `admin-fixture.html?page=bookings` (`&texts=soon`).

**Events and tickets (beta, 17 November 2026, `tasks/todo/2026-11-17-events-tickets-e1.md`):** Admin › Events
(`Events.tsx`, `events.css`, the bento tiles from `bookings.css`). Shown only while Events is on for the shop:
`useWaysOn` (`waysApi.ts`: the platform's `platform/features.ways` and the owner's `firstWeek/start.ways`) in
`Dashboard.tsx` hides the page otherwise. Events, places and ticket orders are server-only, so every read and change is
`eventsAdmin(op, body)` (`eventsApi.ts`, action `eventsAdmin`; ops `list`, `saveEvent`, `deleteEvent`, `orders`,
`resendTickets`); never read them from Firestore. Pure rules in `eventsView.ts` (the form and what it sends, badges,
tiles, the guest list CSV; times typed and shown in the shop's zone). The event's picture is `PhotoField` in the form (made smaller in the
browser, uploaded to `assets/events/`, saved as the event's `photo` link). Switching the Events way in Ways to sell asks
op `hint`, which keeps the website's Events link (`settings/website.eventsLive`) in step. Menu: `events` is under Orders in the five-item menu and its own item
in the combined and services menus; `BETA_PAGES` in `riso/nav.ts` puts a small "Beta" (`.rp-nav-tag`) beside a page
still in beta, so add the next way's page id there. Fixture: `admin-fixture.html?ways=events&page=events`
(`&events=new`: none yet).

**The door (E2):** the guest list drawer is also the door (`GuestList` in `Events.tsx`, opened by **At the door** on an
on-sale event with tickets sold): code box, `ScanBarcodeButton` (QR, `cleanTicketCode`), the answer tile (`evt-arrival`),
an arrived count, per-ticket Check in / Undo and a find box (`findGuests`, `arrivedCount`, `withTicketUsed` in
`eventsView.ts`). The server decides (`eventsAdmin` op `checkIn`); the list only follows its answer. Fixture:
`admin-fixture.html?ways=events&page=events` (codes `KRTW-2345`, `MPQZ-2345`).

**Refunds (E3a):** each paid order in the guest list has **Refund** (`RefundDialog` in `Events.tsx`): tick the tickets
(checked-in ones are locked), choose whether money goes back, and the button names the amount from the shared
`refundMinorFor`, the same rule the server decides with. The list follows the server's answer (`withOrderChanged`:
refunded orders drop to the end with a badge). Fixture op `refund` in `adminFixture/main.ts`.

**Cancel event (E3b):** the guest list's footer has **Cancel event** (or **Refund everyone** on an event already
cancelled) while any order still holds tickets: `CancelEventDialog` loops op `cancelEvent`, shows "N of M orders given
back", then the total and any orders that failed by name. Fixture op `cancelEvent` gives back two orders a call.

**Move (E3c):** each paid order has **Move** when another coming, uncancelled event exists (`others` passed into
`GuestList`). `MoveDialog` picks the event (starting on the first with room), asks which ticket each old kind becomes
when the new event has several, shows a shortage before the server does, and on success drops the order from this
list. Fixture op `moveOrder` moves the order and both events' counts.

**Discount codes on tickets (E3d):** the discount form has **Works on event tickets too** (`forTickets`, kept by
`discountRecord.ts`) when the shop offers Events (`useWaysOn`) and the code is a plain one; it is cleared when the code
stops being plain. Who's coming shows "Code EARLY, $9.00 off" on an order that used one (`TicketOrder.discount`). The
fixture gives one guest a code.

**Ticket extras (E3e):** the event editor has an **Extras** box under Tickets (`ExtraForm`, `blankExtra`; an empty row
is dropped on save, a price under 0.50 is refused in plain words). Who's coming shows an order's extras (`extrasText`),
the guest list CSV has an Extras column, and the refund dialog says whether the extras are refunded (only with the last
ticket). The fixture's launch party has two extras and one order with them.

**Booking fee (E3f):** the event editor has **Booking fee per paid ticket (optional)** (`EventForm.fee`, empty = none,
refused above `MAX_FEE_MINOR`). Who's coming says "Includes $2.00 booking fee" on an order that paid one.

**Classes (beta, 17 November 2026, `tasks/todo/2026-11-17-classes-timetable-admin.md`):** Admin › Classes (`Classes.tsx`,
`classes.css`, pure rules in `classesView.ts`) is a timetable over the Bookings data: `classWeek` lists every weekly
time of every class (a service with `places` > 1) plus any start people are booked into, `classFigures` the bento
numbers. A session opens the class list (check in on the day, Add a person); New class and Edit reuse Bookings'
`ServiceDialog`. `useBookingsOn` is also true when the Classes way is on, so the Bookings page (hours, team, rooms,
reminders) comes with it. Fixture: `admin-fixture.html?ways=classes&page=classes`.
**Classes on the website (C1b):** Settings › General › Ways to sell sends `bookingsData.admin("hint")` when the owner
flips Classes, so the website's Classes links follow; `classesLive` is the server's and `adminApi.updateSettings` never
writes it. The customer page is `features/site/ClassesPage.tsx`.

**Courses (17 November 2026):** the class editor's "When it runs" offers "A course with set dates" (`courseDates`,
`nextCourseDate`). A course booking starts on its first date, so `Classes.tsx` also follows `followCourseRows(days)` live (a stand-in on a later date is `course.staff[n]`)
(`course.days` array-contains-any the week's days) and `classWeek` puts each person on every date of theirs.

**Add-ons and options (17 November 2026, Services plan 2 B2).** Bookings › Services › a one-to-one service's dialog has
"Add-ons and options" (Beta): rows of name, adds minutes and, on a paid service, adds to the price (`MAX_EXTRAS` rows).
New booking ticks them (`bkg-extras-pick`, total length and price from the shared `withExtras`) and sends their ids to
the times, run check and create ops; the drawer shows "Add-ons: …". The server works it all out again.

**Prices and lengths by person (17 November 2026, Services plan 2 B3).** Bookings › Team › a person's dialog has "Their
prices and lengths" (Beta) for each one-to-one service they do: minutes and (paid services) price, blank = the service's
own, saved as `rates`. New booking shows "Their own: … minutes, …" when the picked person has one.

**Earlier times (17 November 2026, Services plan 2 B5).** A booking whose client ticked "Tell me if an earlier time
opens" (`earlierWanted`) shows a line in the drawer. Nothing to set: offers are held 30 minutes.

**Form before the first visit (17 November 2026, Services plan 2 B4).** Bookings › Hours & rules › `FormTile` (Beta)
edits `settings.intakeForm`. `clientForm.tsx` (`ClientFormFacts`, op `clientForm`) adds a Form row to the booking drawer
and the client card (Customers).

**Visit notes and photos (17 November 2026, Services plan 2 extras, `tasks/todo/2026-11-17-client-visit-photos.md`).** A
services shop's client card (Customers › a client › Summary) has `ClientVisits.tsx` (Beta): one entry per visit with a
note and before/after photos. Records `clientVisits` (`client` = `emailHash`, `email`, `day`, `note` ≤ 4000, `photos` ≤ 8
`{ path, kind }`), rules `isAdmin()` only (no look-only support, no accountant). Photos live in `client-photos/<client>/`
(storage.rules: admin only, images under 12 MB), are shrunk by `prepareProductImage`, read with `getBlob` into an object
URL and never get a download link; `imageCopies.js` skips the folder. Pure rules `clientVisits.ts` (`cleanVisit` keeps only
the client's own folder), calls `clientVisitsApi.ts` (`clientVisitsData`, swapped by the fixture). `emailHash` moved to
`emailHash.ts` (Customers re-exports it). Privacy: functions/CLAUDE.md › Privacy and newsletter. Fixture:
`admin-fixture.html?page=customers&sells=hair` › ben@example.com.

**Client files (23 November 2026, Bookings plan 4 step 3.2, `tasks/todo/2026-11-18-bookings-client-files.md`).** Under
Visit notes and photos, `ClientFiles.tsx` (Beta) keeps up to `MAX_CLIENT_FILES` 30 files a client: PDFs, documents,
spreadsheets and pictures (`CLIENT_FILE_TYPES`), up to 20 MB, kept as they are. Records `clientFiles` (`client`,
`email`, `name` ≤ 120, `path`, `size`, `type`, `addedAt`; rules: admin only, the path inside `client-files/<client>/`,
only `name` changes later) and files in `client-files/<client>/` (storage.rules: admin only, the same kinds; a test
reads the rule against `CLIENT_FILE_TYPES`). Opened through `getBlob` in a tab opened at the click, never a download
link. Pure rules `clientFiles.ts`, calls `clientFilesApi.ts` (`clientFilesData`, swapped by the fixture: Ben has three).
Privacy: export lists them without the path, erase deletes records and files (functions/privacyRequests.js).

## Donations (beta, 18 November 2026)

`Giving.tsx` (menu "Donations", page id `giving`, Beta) shows when Donations & tips is on (`useWaysOn`). Totals (this month,
all time, givers; test gifts left out), the card-testing guard's blocked tries for 30 days, every paid or refunded gift
with resend and refund, and the Amounts & choices drawer (suggested amounts, other amount, cover the fee, honour,
thank-you words). Everything goes through `givingApi.ts` (`givingAdmin`); small rules in `givingView.ts`. Flipping the
switch in Ways to sell sends `hint` so the website's Support link follows. Fixture: `admin-fixture.html?ways=giving&page=giving`
(`&giving=new` for the empty page).
Amounts & choices also has **Tip at checkout** (switch and percents, `percentsFromText`); an order's Tip shows on its page.
Gifts reach the money pages through `stockroom/moneyRecords.ts` (`giftSales` in `serviceSales.ts`, op `list`): a Gift row (`sourceType` `gift`) on the paid day with what the giver paid, kept out of gross sales, tax periods and year figures; refunded and test gifts and the giver's name are left out.
Membership payments reach them the same way (`membershipSales`, op `payments` of `membersAdmin`): a Membership row (`sourceType` `membership`) per paid invoice on its paid day, counted in gross sales, the year figures (a Memberships line) and the tax period (its own channel, no tax charged, with an open check); test payments are left out and no member's name goes in. Refunds of a membership payment are not taken off yet.
The plan drawer's **Member price** (`percentFromText`, `memberPercent`) shows on the plan card; the server applies it at checkout (functions/CLAUDE.md › Memberships).
**Fundraiser (G2a):** a Fundraiser section above the gifts (`Fundraisers`, `FundraiserCard`, `FundraiserDrawer` in
`Giving.tsx`; `goalFromText` and `fundraiserLines` in `givingView.ts`), ops `saveFundraiser` / `endFundraiser`. Home shows
`overview/HomeFundraiser.tsx` after To do while one runs (passed as `extra` to HomeToday and HomeServices). The fixture
has a running and a past fundraiser.
**Rewards (G2b):** the drawer's Thank-you rewards (`RewardRow`, `rewardRowsOf`, `rewardsFromRows` in `givingView.ts`; a
taken one can't be removed), the card lists each with `rewardLine`, and a gift with one shows it (mint until sent) with
the posting address and **Mark sent** / Not sent yet (op `rewardSent`). The fixture's f1 has three rewards.
**Updates (G2c):** **Write an update** on the running card (and on a past one with supporters) opens `UpdateDrawer`:
subject, message, Send me a test, Send to N people (confirmed), and Your updates with Stop sending / Carry on
(`updateState`, `updateBusy` in `givingView.ts`). The card shows the last update. The fixture has one sent on f1 and f0.
**Tax receipts (G3a):** Amounts & choices › Tax receipts (`CharityForm`, `charityFormOf`, `charityToSave`,
`charityKindText`; a server refusal shows under its field by `code`). A gift row shows `receiptText` and, while issued,
**Correct** → `ReceiptDrawer` (op `reissueReceipt`, confirmed). The fixture's settings have a charity; g2 has an issued
receipt and g4 a cancelled one.

## Email sender redesign (18 November 2026, Julian's mockups)
Settings › Email sender (`NotificationEditor.tsx`, styles `emailSender.css`, `.es-*`, tokens only, laid out by its own width
through the `es` container) has three tabs. **Emails:** a list (Orders, Cart, More ▾) beside the editor (Send automatically
switch, English/French, insert tokens, Test to) and the live preview (Desktop/Phone, sample order); chips count waiting,
problems, emails to check and emails off. **Sending setup** (`EmailSendingSetup.tsx`): status banner (`senderHealth`), Send from
(platform shops: Colophon's address, Your Gmail → `#settings/google`, Your own web address → `#settings/general/details`; own
accounts: Gmail and the backup mail service, whose panels pass in as `gmailCard` / `backup`), Name and replies, Email look, What
shoppers see, Send a test. **Deliveries** (`EmailDeliveries.tsx`): tiles, the retry queue, filter pills, search and the table
(cards on phones); Fix opens `#customers?q=<address>`. Pure rules in `emailSenderView.ts` (tested); Firestore and server calls go
through `emailSenderApi.ts` (`emailSenderData`), which the fixture swaps: `admin-fixture.html?page=settings/notifications`
(`&emails=empty|error|gmail`). Not built: Resume for a shopper who marked an email as spam (no server step exists).

## Rentals (beta, R1, 18 November 2026)

Admin › Rentals (`Rentals.tsx`, `rentals.css`, pure `rentalsView.ts`, calls `rentalsApi.ts` action `rentalsAdmin`).
Shown while the Rentals way is on (`useWaysOn`). Bento tiles (out now, late back, next 7 days, this month), each item
with a seven-day timeline per unit (`timelineRows`: a late rental runs on to now, a repair unit is striped), the rentals
coming up with Picked up / Returned / Cancel and refund, and the item drawer. Fixture:
`admin-fixture.html?ways=rentals&page=rentals` (`&rentals=new`). The switch stays unbuilt (`shared/ways/ways.js`) until
the customer page exists.

## Close shop (18 November 2026, Julian: "where do i even close the shop? … make it easy with a button")
Settings › **Close shop** (`#settings/close`; `#settings/plan/close` and `#settings/billing/close` open it too) is its own
page, in the Safety group: `CloseShopSettings` (PlanParts.tsx) → `CloseShopCard.tsx` (`closeShop.css`, rules in
`closeShop.ts`). Two tiles (Take everything with you, mint; Close your shop) and a three-stop timeline with real dates.
One **Close shop** button with a plain yes/no dialog calls the platform's `close` (`accounts/billingRoutes.js`): a paid
month runs to its end (a cancel, then Keep my shop open), a trial or failed payment closes today through the closing
sweep's `closeNow`. A closed shop gets **Open my shop again** (`reopen`: a new plan, no second trial, the card page).
Plan & billing only links here. Fixture: `admin-fixture.html?plan=open|trial|cancelled|closed&page=settings/close`.
Control room: Shops › filter "Closing or closed" (`leavingOf`).

**Confirm requests (23 November 2026, Bookings plan 4 step 3.3, `tasks/todo/2026-11-23-bookings-confirm-requests.md`).**
Hours & rules › **Ask clients to confirm** (Beta) saves `askToConfirm` (needs the reminder email on). The reminder adds a
"Yes, I'll be there" button (`&confirm=1` on the booking link); public action `bookingConfirm` stamps `clientConfirmedAt`
once (confirmed and still ahead), and a move clears it. `confirmState` (shared `bookingTimes.ts`) gives the calendar tag
(`ConfirmTag`: Confirmed / Not confirmed, only after the reminder went) and the drawer line (`ConfirmLine`).

**Reply by text (23 November 2026, Bookings plan 4 step 3.4, `tasks/todo/2026-11-23-bookings-text-replies.md`).**
Hours & rules › Text reminders › **Let clients answer by text** (Beta) saves `textReplies`; it works only when the platform's
`texts.status` says `replies` (TEXTS on, Twilio's number posting to the platform's `/api/texts/inbound`). The reminder text
then says "Reply Y to confirm, C to cancel, M to move." in place of the link and sends `replyRef: <booking id>`. The
platform keeps per number (a keyed hash, never the number) the shop and booking that texted it last, and keeps a Y, C or M
answered within 7 days for that shop (LMB-PLATFORM `services/texts`). `bookingSweep` calls `sweepTextReplies`: it takes
the answers (`texts.replies`), Y stamps `clientConfirmedAt`, C runs `cancelByCustomer` (the same refund and emails as the
booking page) inside the cancel rule, M texts a fresh link (`textKeyHash`, accepted by `keyFits`), each answered by text
(`booking-reply`), then hands them back (`texts.repliesTaken`), so each is handled once. "CANCEL" spelled out is Twilio's
opt-out word, which is why cancelling is the letter C.

**Emails and texts to clients (23 November 2026, Bookings plan 4 step 3.5, `tasks/todo/2026-11-23-bookings-edit-messages.md`).**
Hours & rules › **Emails and texts to clients** (Beta, `BookingMessagesTile.tsx`) saves `messages` (`{ en, fr }` → kind →
`subject`/`heading`/`lead`, or `text` for the two reminder texts). The list, standard words, limits and placeholders are in the
shared `bookingMessages.ts` (`MESSAGE_LIST`, `DEFAULT_MESSAGES`, `cleanMessages`, `fillMessage`). The server picks the client's
language with `messageLanguage(booking.locale, shopLanguage())` (the booking page sends `document.documentElement.lang`), and
fills `{client}` (first name), `{service}`, `{when}`, `{shop}`, `{amount}`, `{with}`. The details, buttons and refund or fee
lines are added after the owner's words, so editing can never remove a link. A new booking email kind needs an entry in both.

**Book from a message (23 November 2026, Bookings plan 4 step 3.6, `tasks/todo/2026-11-23-bookings-book-from-message.md`).**
An open message in Messages has **Make a booking** while Bookings is on (`useBookingsOn`) and the message has a real address
(`canBookFrom`). It opens `BookAgainDialog` (lazy) with `BookAgain`'s optional `note` (`noteFromMessage`), `title` and
`serviceHint` (subject and message); the dialog picks `serviceFromText`'s match once the services are read. A booking marks
the message read. Messages' Firestore calls live in `messagesApi.ts` (`messagesData`), which the fixture swaps for three
sample messages (`admin-fixture.html?page=messages`: Mia asks for a studio consultation).

**Away reply (23 November 2026, Bookings plan 4 step 3.7, `tasks/todo/2026-11-23-bookings-away-reply.md`).**
Hours & rules › **Away reply** (`AwayReplyTile.tsx`, Beta) saves `awayReply` and `awayWords` (≤ `MAX_AWAY_WORDS`). The shared
`awayNow(settings, now, zone)` says whether the shop is closed (hours, days off, holiday hours) and when it next opens
(three weeks ahead at most). `functions/awayReply.js` answers a contact-form message with it in place of "Message received"
(`shopEmails.js` `onContactMessage`, same `visitorReply` budget, sent even when Message received is off) while the booking
engine is on (`bookings.engineOn`). Owner words and the time are template values, so they are escaped; the visitor's text
is never echoed. Tests: `functions/awayReply.test.js`, `src/shared/bookingAway.test.ts`.

**Past visits spreadsheet (23 November 2026, Bookings plan 4 step 3.8, `tasks/todo/2026-11-23-bookings-past-visits.md`).**
Calendar › List › Past › **Spreadsheet** opens `PastVisitsDialog.tsx` (Beta): it reads `readBookingsBetween` for the shop
days picked (`pastRange`, ≤ `MAX_PAST_DAYS`) and downloads `pastVisitRows` as CSV. `visitOutcome` (`pastVisits.ts`) names
what happened; a hold that ran out, a waiting request and the future are never visits. Read only.

**Front desk and service provider roles (23 November 2026, Bookings plan 4 step 4.1, `tasks/todo/2026-11-23-bookings-team-roles.md`).**
Team roles `frontDesk` and `provider` (Beta, offered by `roleChoices` in `TeamSettings.tsx` only while Bookings is on).
`teamDeskSignIn` (`api.ts`, via `deskRoleOf`) sends such a person to `TeamDesk.tsx` instead of the admin, like the
accountant's desk. The page reads nothing itself: every call is `teamDeskData` (`teamDeskApi.ts`) → action
`bookingsDesk`. Front desk: day, New booking, Check in, Didn't turn up, Cancel. Provider: only their own visits, Check in
and Didn't turn up. Fixture: `admin-fixture.html?desk=frontDesk` or `?desk=provider`.

**Clock in and out (23 November 2026, Bookings plan 4 step 4.2, `tasks/todo/2026-11-23-bookings-clock-in.md`).**
The team desk shows a time clock card (`TeamDesk.tsx` `ClockCard`, steps through `teamDeskData.act("clock")`). Team pay
reads the month's shifts (`bookingsAdmin("shifts")`) into `teamPay(…, shifts)`: hours and `wagesMinor` at the person's
`hourlyMinor` (Team & rooms › Their pay), a person with no entry on a `CLOCK_ONLY` line, a `forgotten` shift skipped.
`ShiftsPanel.tsx` (Hours worked) lists, adds, fixes and removes shifts; times typed go through `shifts.ts` `momentOn`
(a finish before the start is the next morning) and `cleanShift` before saving.

**Shifts and time off (23 November 2026, Bookings plan 4 step 4.3, `tasks/todo/2026-11-23-bookings-shifts-time-off.md`).**
Tab **Shifts & time off** (id `rota`, with Team pay while there is a team): `RotaPanel.tsx` answers time off asks
(`answerTimeOff`, then reloads the setup because days off or blocks changed), plans the week (`rotaGrid`, `saveRota`,
`removeRota`, `copyRota`). On the team desk, `DeskPlans.tsx` shows the person's shifts and asks (`askTimeOff`,
`withdrawTimeOff`). Planned shifts never change booking times; approved time off does (days off or a block).

**Steps up (Beta, 23 November 2026, plan 4 step 4.4):** a person can have `commissionSteps` (up to 4 `{ overMinor, percent }`, kept only with `commissionPercent`); `commissionFor` (shared `bookingTimes.ts`) pays each share only on the month's takings above its amount. The person dialog edits them (`.bkg-steps`) with `commissionStepsText` as a summary; Team pay and its spreadsheet show them. Never on the public staff list. Fixture: Ana, 40% then 50% over $3,000.

**Product used (Beta, 23 November 2026, plan 4 step 4.5):** a priced service may have `costMinor` (≤ its price, `cleanService`), set in the service dialog. `teamPay(…, services)` adds each service's cost to whoever did that part of a visit that happened (`costMinor` on the line, today's cost, not stored on the booking) and works commission out on takings less it; Team pay shows a Product used column and tile line, and the sheet a column, only once a cost exists. Never sent to clients (`bookingInfo` lists fields). Fixture: the riso session uses $6.

**My day (Beta, 23 November 2026, plan 4 step 4.6):** `TeamDesk` shows a mint Next client card on today (`nextUp`: first
confirmed booking not checked in, not a no-show, not over; `startsIn` words), each row's `lastVisit`/`visitNote` and what
is left to pay (`payAtVisit`: QR code or emailed pay link when `restPayable`, Paid at the shop when paid there).
`DeskPayDialog` and `DeskNoteDialog` call `payLink`, `paidAtShop` and `visitNote` through `teamDeskData.act`. On a phone a
row's badge and actions wrap under the name. Fixture: `admin-fixture.html?desk=provider` (sets the admin look like
Dashboard; notes kept in memory, the first booking has a note from last time).

**Coming up (Beta, 23 November 2026, plan 4 step 5.1):** Figures opens with `ComingUp` (then the old panel, now
`PastFigures`). It reads bookings from a day back to 92 days ahead and `futureFigures` (bookingsView) gives 30/60/90-day
windows: confirmed bookings whose start hasn't passed (requests counted apart as `waiting`, never as money), worth
(`priceMinor`), paid (worth less `balanceDue`), still to take, the fullest day and 13 weeks from this Monday.
`futureRows` makes the spreadsheet (`coming-up-<days>-days-<day>.csv`).

**How your team did (Beta, 23 November 2026, plan 4 step 5.2):** Figures shows `TeamPerformancePanel` when Team & rooms
has an active person. One read from three months back to six months ahead; `teamPerformance` (bookingsView) per person
over `spanDays` (this month / last month / last 3 months): visits that happened, takings before tax shared as Team pay
does, per visit, minutes of their own part, clients, booked again (the client has a later booking that isn't cancelled,
with anyone) and no-shows. `performanceRows` is the spreadsheet.

**No-shows (Beta, 24 November 2026, plan 4 step 5.3):** Figures › `NoShowsPanel` (always shown). One read from three
months back to tomorrow; `noShowReport` over a `spanDays` stretch: confirmed bookings whose time passed (`due`), the
no-shows among them, `lostMinor` (price less `moneyKept`), `keptMinor`, clients grouped by lower-case email (repeat = 2+),
weekdays Monday first. `noShowRows` is the spreadsheet.

**Keep in touch (Beta, 24 November 2026, plan 4 step 5.4):** Hours & rules › `KeepInTouchTile` (after the thank-you tile):
Welcome new clients, Wish clients a happy birthday (adds a month/day picker, region `bookingsBirthday`, to the booking form),
Send "we miss you" (Never or `MISS_YOU_WEEKS`). Words are in Messages (welcome, birthday, missYou); sending is
`functions/CLAUDE.md` › Keep in touch.

**Loyalty points (Beta, 24 November 2026, plan 4 step 5.5):** Hours & rules › `LoyaltyTile` (its own file, after Keep in
touch) edits `settings.loyalty` (shared `loyalty.ts`; kept while off so the numbers survive): points per dollar, extra per
visit, reward level, reward money, code life, orders earn too, up to `MAX_BONUS_WEEKS` double/triple stretches (rows show as
typed; saving cleans them). Customers › client card › `ClientPoints` (above visit notes) reads op `points` (front desk may)
and writes op `pointsAdjust` (owner only) with `AdjustDialog`. The admin fixture answers both and turns points on in the full
sample. The reward email's words are Messages › Points reward (`loyaltyReward`, placeholder `{code}`).

**Promo texts (Beta, 24 November 2026, plan 4 step 5.6):** Hours & rules › `PromoTextsTile` (its own file, after Text
reminders): the `promoTexts` switch ("Opening soon" while op `textStatus` says texts aren't open), **Send a promo text**
(`SendDialog`: group from `PROMO_GROUPS`, a service for the service group, the message up to `MAX_PROMO`, a preview through
the shared `promoBody`, count and cost from op `promoAudience`, sent with op `promoSend`) and the last ten (op
`promoHistory`). HoursPanel now takes `shopName` for the preview. Fixture: `?page=bookings` (the full sample has it on).

**Other calendars (Beta, 24 November 2026, plan 4 step 5.7):** Hours & rules › `OtherCalendarsTile` (its own file, after
Your calendar): the owner pastes an Outlook, Apple, Google or other calendar's private link (`cleanFeedUrl` from
`shared/calendarFeeds.ts` checks it as they type and names the kind), picks the whole shop or one active person and an
optional name; a "Where to find the link" fold has the steps for each. The list shows each calendar's busy times in the
next 60 days, when it was last checked, or its problem in red, with Remove (asks first) and Check now. All through op
`otherCalendars` (steps list, add, remove, refresh); the links never come back to the page. Fixture: `?page=bookings`
(one Outlook calendar and one that stopped answering).

**Send bookings to other apps (Beta, 24 November 2026, plan 4 step 5.8):** Hours & rules › `BookingHooksTile` (its own
file, after Other calendars): up to 5 web addresses from other apps, each with what to send (new, moved, cancelled), an
on/off switch, its last answer or problem (paused after many failures), Send a test, the check code, a signing key (shown on demand,
with copy) and Remove (asks first). All through op `bookingHooks` (steps list, add, switch, test, remove). Fixture:
`?page=bookings` (one working address).

## Adding products, round 3 (24 November 2026, plan https://claude.ai/artifact/MEmMDYot4WY3S1c8cRDRaL)

- **Order of a new product's page:** type → photos (`media`) → name and maker → Price (one box; cost, wholesale and
  reference USD/EUR fold under `.be-other-prices`) → Sale row → Stock (`data-be-section="stock-level"`) → Description →
  About the maker row → type facts → the rest. The price must stay inside the first desktop screen (1440×900); check
  with a script that reads the "Price (CAD)" label's top in `.rp-workspace`.
- **Words that follow the type** live in `productPageWords.ts` (description hint per type group, photo hint, the
  Other prices summary, the save bar's words). Its test fails if a non-book group mentions books.
- **Save bar:** a draft (new, or saved as `draft`) gets `StatusBar` with `secondary` = Save draft (needs a name) and
  Publish (needs every Ready to publish item; when blocked it calls `goTo` on the first missing one). A live or archived
  product gets one Save. `handleSave(e, reviewed, close, status)` saves with that status; `pendingStatus` carries it
  through the publish review. Status chips sit in the folded Visibility row. `FormStatus.short` is the phone wording.
- **Autosave:** only for a product made in this editor (`!bookProp`) while it's a draft with a name: 4 seconds after a
  change, `autosaveDraft` saves it as a draft without toasts. The first autosave creates it and holds `loading`, so
  Publish can't create a second copy meanwhile. `lastDraft.ts` remembers it on this device for "Continue where you left
  off" in `TypePicker` (14 days; forgotten once published, deleted or no longer a draft).

## Guided start (24 November 2026, next starters plan phase 3)
- Choose your look opens on three questions (`overview/GuidedStart.tsx`): what you sell (the press's own products or a
  sample set), the feel (calm, bold, classic) and an optional logo. The shortlist below (`guidedStart.ts` `shortlist`)
  is every starter the control room offers, each in the style whose `feels` match (studio/starterStyles.ts), drawn with
  Choose your look's own cards. See every look opens the gallery; Back to your shortlist returns.
- The logo is read in the browser (`studio/logoColours.ts`); its main colour becomes the style's accent
  (`withLogoColours`: readable 3:1 on the style's page, swapped only where the style used its accent), so the style's
  page and bands stay. `baseSig` keeps the unbranded fingerprint, so a starter update is never confused with the logo.
- Using a shortlisted starter in the shop's admin uploads the logo (`uploadStudioImage`) and puts it in the header
  (`logoUrl`), best effort. Setup mode (no shop yet) keeps colours only.
- Only on a first welcome: not when a look was chosen in setup (`chosen`) or one is already in place (`keep`).
  `guidedStart={false}` opens straight on the gallery (the older tests use it).
- The readability checks run every starter in a light and a dark style with four sample logos (`themeReadability.test.tsx`).

## Live demo shops (24 November 2026, next starters plan phase 3)
- Every starter is a sample shop at the platform site's `/demo/?starter=<id>&style=<style>&sells=<clothing|home|books|studio>`
  (`demo.html`, `src/demoShop/`, built by `vite.demo.config.ts` inside `pnpm run build:setup`, copied by `site/build.js`
  with a `/demo/**` rewrite). The Websites page links to each starter ("Look around", `site/pages/websites.js`).
- `demoDesign` applies the starter exactly as Choose your look does (`applyStarter` in the style, sample photos, the
  starter's sample products) and maps each demo kind to a sign-up answer (`DEMO_SELLS`), so the shop's words and menu
  follow it. Starter pictures are moved under the demo's folder (`underBase`).
- The page runs the real storefront through the preview snapshot with `__studioPreviewOnly`: `useSiteData` then reads no
  database and no catalog file (the snapshot is the whole shop). No draft status is set, so no "live shop" banner. The
  choice is kept for the tab (`DEMO_KEY`), so links and reloads stay in the same starter. A black pill ("A sample shop
  in Aurel Sand", Start yours → /join/) is drawn outside the shop.
- Found while building it: a logo drawn from the storefront's own settings fell back to "Your Press" because
  `resolveLogoDesign` dropped `copy`; it now carries the site name (`features/site/selectors.ts`).

- 25 November 2026: `?name=` puts a shop name on the demo (`demoShopName`: one plain line, 60 characters, else "Your
  shop") and `?embed=1` leaves out the sample bar and doesn't keep the choice for the tab. Sign-up's "Your new store"
  tile (`join/`) shows the demo this way, scaled down, with the brand name being typed.
## Use this starter (25 November 2026, round three plan phase 1, https://claude.ai/artifact/RAGCAzCvap1KAaXtWr1Jnj)

- A demo shop's bar links to `/join/?starter=<id>&style=<style>&name=<shown name>` (`demoShop/main.ts`). The front door
  (`join/app.js` `STARTER_PICK`) keeps the pick for the tab (sessionStorage `colophon-starter`), shows it under the lede and
  on the new-store card, and sends it with the answers as `look` + `lookStyle` (both id-shaped, `signup/pressRecord.js`).
  A design made in the designer hides the starter line (the design wins).
- Setup step 20 hands `lookStyle` over in `firstWeek/handover`; `chosenLook` returns `{ theme, style }` and
  ChooseLookWelcome shows and applies `withStyle(look, style)`.
- Phone fixes in the same change: huge headlines (`.fm-po-title`, `.fm-bi-title`) shrink until their longest word fits
  (`--fit-chars` from SectionComponents `fitChars`); the compact header row has 16px on both sides; starter sample names
  read by photo ("Example stoneware mug"); Guided start's unpicked pills have a fill and an outline.

## Shop types: Product shop, Services or Both (26 November 2026, plan https://claude.ai/artifact/7nZNMBxFoF3bYzNMga37DJ)

- Sign-up (LMB-PLATFORM `join/`, `signup/form.js` SHOP_TYPES) asks Product shop / Services / Both. Both is a services
  answer plus `sellsProducts: true`, carried sign-up record → `signups` row → `firstWeek/start` (setup/later-steps.js
  `sellsProductsToo`). No "Bookshop" card: the book tools turn on only from a books answer.
- `servicesSetup.ts` `shopKindOf(doc)` ("products" | "services" | "both") and `leadSideOf(doc)` (`firstWeek/start` ›
  `leadSide`, Both only, default "services"). The starters' three versions read these (starterForShop).
- Get started's first step is What you offer (`startRun.ts` "offer", `overview/OfferStage.tsx`, pure logic in
  `offerStage.ts`): a product shop's groups and a "Books, zines or comics" tick (the only thing that sets a book
  `sells`), what people book, and Both's lead side, saved in one `updateFirstWeek` with `offer: { at }`. A shop that
  already has `welcome` skips it. Rules allow `leadSide` (products/services) and `offer` (a small map).

**Part 2 (26 November 2026): menus, Settings and Help follow the type.** `adminMenu(combined, kind, lead)` / `sideMenu`
take MenuKind "both" plus the lead side (`BOTH_BY_BOOKINGS_*` / `BOTH_BY_PRODUCTS_*` in `riso/nav.ts`); Dashboard reads
`shopKindOf` and listens for `LEAD_SIDE_CHANGED_EVENT`. Settings › Your shop › What you offer (`WhatYouSellCard.tsx`,
anchor `gs-offer`) shows the type card, what people book, the lead side and the kinds of things sold; the Book tools
switch shows only to a product shop that has books, and turning it off asks first. Help: articles carry `side`
("products" | "services") and `articlesFor(plan, sells, kind)` drops the other side's answers for a one-sided shop.
Orders search and Studio categories no longer say "ISBN" to a shop without books.
**Something else, always (Julian, 26 November 2026: "always have the other option if it's not in the list").** The
first step and Settings end every kinds-of-things list in Something else with a box (`otherSells`), and Other services
asks what people book (`otherService`); both at most 80 characters (`offerStage.ts` `otherWords`, rules, emulator).
New choice lists the owner answers about their business need the same: an other option and a box for their words.

**Part 3 (26 November 2026): Change type and Switch back.** The type card's Change type opens `ChangeShopTypeDialog.tsx`:
pick (three `rp-choices` rows, the current one marked Now, plus what the new type needs: what people book, the kinds of
things, Both's lead side), what changes (`whatChanges` with real counts from `shopTypeApi.ts`), the website (follow /
pick / later, stored in the record; part 4 applies "follow"), confirm. One `updateFirstWeek` writes `sells`,
`sellsProducts`, `leadSide` and `typeChange { at, from, to, before, website, undoneAt? }` (`shopTypeChange.ts`
`typeChangeWrite`; rules + emulator checks). Switch back (`switchBackOf`, 30 days, only while the type is still the new
one) writes `before` back and marks the record undone. A product shop taking bookings first asks the platform's
`open-bookings` call (shop billing door → `control-room/bookingsBeta.js` `ownerOpen`: only while "Services shops can
sign up" is on, or for a test shop; never turns Bookings off). Leaving services: upcoming bookings stay (they show under
Ways to sell › Bookings) or, behind a tick box, are cancelled with a full refund / declined one by one through
`bookingsAdmin`. The old "Sell products too" box and the kind switch are gone. Fixture: `?offer=…&offerDone=1`
(`&changed=1` adds a change three days old); `__adminFixture.calls` records the writes, opens and cancels.

**Part 4 (26 November 2026): the website follows.** After the change is saved, "follow" calls `shopTypeData.followWebsite`:
the working website's starter (`websiteChoice.ts` `currentWebsite` on the draft, else the live design) goes through
`chooseLook.ts` `applyChosenLook(starterTheme(id, style), settings, sells, { kind, lead, keepBefore: true })` into Studio's
draft; the owner's own design (`id: null`) is never touched, and the dialog then defaults to "later" and hides follow.
Leaving services closes the Book a time page (`bookingsAdmin("setLive")`) and records `before.bookingPage` so Switch back
reopens it; Switch back also follows the website back when the change had followed. `functions/sellsSync.js` copies
`shopKind` (products / services / both) into `settings/website` (`updateSettings` strips it); the storefront reads it:
`servicesStorefront.ts` (Services hides bag, wishlist, currency, shipping and returns; Products never does), `useSiteData`
lists no products for a Services shop (a product address reads not found), and `scripts/sitemapData.mjs`
`listedProducts` keeps those products and the two policies out of the site map, page drawings, feeds and llms.txt. The
Salon starter's Bag and "See the collection" were fixed by the starters thread's `servicesVersion` (#1052).

## One website picker (26 November 2026, plan https://claude.ai/artifact/Rfj5WFBC58QyUsgMyXbU9J, step 2)

Online store (`DesignHome.tsx`) is the one place a shop chooses its website. `WebsitePicker.tsx` draws it; the rules live
in `websiteChoice.ts` (tests in `websiteChoice.test.ts`).
- **Your website**: the draft's starter when it differs from the live one (badge "In your draft, not live yet"), else the
  live one; an older look (`themeBase.id` not in `STARTER_SITES`) shows its name with no picture. Colour chips call
  `applyColours` (chooseLook.ts: `applyLook` into the draft, layouts and words stay).
- **Change your website**: `startersForKind(kind, choice)` (made-for kinds first, `MADE_FOR`), kind from
  `shopKindOf(firstWeek)` and the Both lead from `leadSideOf`. Use this = `applyChosenLook(..., { kind, lead, keepBefore: true })`.
- **Pictures** are real screenshots, `public/starters/thumbs/<id>-<style>.jpg` (720×450). After a starter's look or a
  colour version changes, run `node scripts/starter-thumbs.mjs` with `pnpm dev` running; the test fails on a missing one.
- **Preview** (`StarterPreview.tsx`, lazy): the shop's own storefront in an iframe (`/?preview=true`), handed the starter
  through `buildPreviewState`/`deliverPreviewState` like Studio's draft; nothing is saved. Show as products/services/both.
- **Switch back**: `applyChosenLook` with `keepBefore` stores the design it replaces as saved design id `switch-back`
  (one only, 30 days, `switchBackOffer`); `switchBackWebsite` swaps it back and keeps the replaced one the same way.
  `ownSavedDesigns` leaves it out of "You have N saved designs".
- Fixture: `admin-fixture.html?page=design&site=starter-gallery&style=stone&back=1` (all starters offered, two New).

## Choose your website (26 November 2026, one website picker plan step 4)

- The setup guide's look step (Home, `overview/ChooseLookWelcome.tsx`, the name kept) and setup mode's Design page are
  **Choose your website**: the starter cards shared with Online store (`StarterCards.tsx`: `StarterCard`, `Shot`,
  `Colours`), every starter in one list ("All websites") in `startersForKind(kind, starters)` order. Julian, 26
  November 2026: no "Picked for you" shortlist, everybody gets the full list. No
  categories, no See every look, no try-on drawing (`LookStage.tsx` and `GuidedStart.tsx` were deleted; the guided
  start's rules in `guidedStart.ts` stay for Make it yours).
- The kind comes from `shopKindOf`/`leadSideOf` on the setup document (SetupStart passes them; setup mode works it out
  from `sells`). Preview is the real storefront (`StarterPreview`), only in the shop's admin: setup mode has no shop, so
  its cards have no Preview. `StarterPreview` turns the under construction wall off, so a private shop sees its website.
- A website chosen before the shop was made shows first ("The website you chose"); an older look chosen then shows as a
  line with Use <name>. Skip uses the chosen starter, else the first of the list. The open list row reads
  "Choose your website" (`openList.ts`).

- Step 5 (wording): help article `look` and the tour's Online store stop point to Online store (`helpAnswers.ts` maps
  "Online store" to the `design` page; `help/help.test.js` accepts menu item labels). Studio's ⋯ menu is named
  "Studio actions" (was "Theme actions"; "More actions" clashed with Version history's "More actions for …").
  Studio labels say "website" for "theme". The older looks stay in the code for shops on them, but no owner list shows them.

## Marketing › Search (3 December 2026, search helpers plan, approved without the AI visibility report)

- `SearchPage.tsx` (tab `searchCheck`, `#search-check`) shows how many live products and published pages are ready for
  Google, what's missing with a way to fix each, and the AI tools switch. Rules are pure in `searchCheck.ts` (tested).
- "Fill in the missing text" uses only the shop's own words (`autoBookSeo`, `missingSeo`, `startingAlt`): no AI, no
  running cost. A description is filled only from 50+ characters of the shop's text; otherwise the row says "Needs a few
  words from you". Never replaces words the owner wrote. Asks first, writes changed fields only, one audit entry, Undo
  puts the earlier values back.
- AI tools switch: `settings/website.aiCrawlers` (missing = on), written only by `adminApi.setAiCrawlers` (mergeFields;
  `updateSettings` drops it so old forms never overwrite it). The list of AI readers and the robots.txt block live in
  `src/shared/aiCrawlers.ts`. The publish run (`generate-sitemap.mjs`) and the front door (`functions/frontDoor.js`, via
  the 5-minute cached `routeCheck.aiCrawlersAllowed`) both follow it: off adds the block to robots.txt and answers
  llms.txt with 404. Google Search and Shopping are never blocked.
- The monthly check-up email counts photos with no description (`services/checkup`), and the control room shows the
  switch per shop and across shops (`control-room/shopFeatures.js`).

## Admin loading screen (3 December 2026)

Julian: "redesign the loading page in colophon bento style". `/admin` used to open behind the website's splash
(`BootSplash`, the shop's own riso look) and then a plain "Opening your admin…" screen.
- `admin/AdminBootScreen.tsx` is the one loading screen: the Colophon shell in outline (dark rail, search pill, bento
  tiles; phone: top bar, stacked tiles, bottom pills) with the words in the mint tile. States: opening (dots), slow
  (after 8 s: "Reload"), failed (alert tile, "Try again"); offline changes the line. Night look follows `adminThemeReso`.
- It paints before the admin's stylesheet, so it carries its own `<style>`; `BOOT_COLOURS` copies the Colophon tokens
  and `AdminBootScreen.test.tsx` fails when they drift from `riso/adminThemes.css`.
- `admin/AdminOpening.tsx` (lazy from App.tsx, so the shop's pages carry none of it) shows it while `Dashboard`
  downloads; a failed download renders the failed state. App's `PageLoading` returns nothing on `/admin`, and
  `index.html` paints the page Colophon paper (day/night) from the first frame on `/admin` paths.
- `Dashboard.tsx` shows the same screen while the sign-in is checked, so there is no jump between the two.
## Top bar tools (3 December 2026, sidebar options artifact https://claude.ai/artifact/Dr8GK1tApz7Swpfb5bAjT6, Julian picked B)
- The rail's foot holds only `DrawerAccount`. Fair mode (`.rp-topbar-fair`, combined admin, not services), the What's new
  bell (`WhatsNew`, `.rp-news-bell` + `.rp-news-dot`) and Help (`.rp-topbar-help`, `data-tour="help"`) sit first in
  `.rp-topbar-actions`. Night look lives in the account menu (`accountActions` key `theme`, labelled Night look / Day look).
- Phones (≤767px) hide all three; `PhoneNav`'s More page lists fair mode, What's new (`onNews`), Help and Night look.
  `WhatsNew` takes optional `open`/`onOpenChange` so More can open the same window; opening marks the latest note seen.
- The walkthrough's fair and help stops point at the top bar (`AdminTour.tsx` `TARGETS`).
## Fields you can always see (4 December 2026, UX polish plan step 1)
- A field or chip that uses `--rp-surface` must sit on `--rp-canvas` or carry a hairline border: the dialog body is surface too. New profile's zone cards (`.spw-wizcard`) are canvas, `.spw-field input` has a `--rp-border-strong` hairline, and unchosen `.spw-step` / `.spw-filter` take canvas inside `.spw-wiz`.
- The fixture serves one General shipping profile (`getShippingProfiles`), so `?page=settings/shipping` › Profiles › + New profile opens.

## Polish pass (4 December 2026)
- Settings' page pills (`PageTabs column`) are one sideways-scrolling row below 1024px, headings hidden, groups split by a hairline; the open page's pill is scrolled into view by the row only.
- The path line (breadcrumbs) shows whenever the trail has two or more steps, so an item's first page (Books, Orders) matches its other pages.
- `--rp-radius-md`, `--rp-ink`, `--rp-on-ink`, `--rp-bg`, `--rp-surface-muted` were used but never defined; they are aliases in `adminThemes.css` (`:is(.rp, .admin-reso)`). Use the real tokens in new code.
- Connections tiles (`connections.css`): auto-fill grid (a grid can't container-query itself), white buttons via the nested-button rule in `riso.css`.

## Money years run from today (5 December 2026)
- `moneyYears` (`stockroom/YearSwitch.tsx`) offers the earliest record year (at least last year) through **next year**, plus any later year a record falls in; never a fixed list. `useMoneyYear(years, now)` still opens on this year (`defaultMoneyYear`).
- `yearPeriods` gives a future year its own quarters (Q1 first) and the whole year; only this year gets the open quarter and year to date. Tests: `bookkeeping.test.ts` › "the money year across New Year".

## Ways to sell: one switch from the control room (8 December 2026)

Julian turned all six ways on for the test shops in the control room and saw nothing in the shops. Cause: two switches
(`platform/features.ways`, the platform's, and `firstWeek/start.ways`, the owner's in Settings › General › Ways to sell);
the control room only offered a way and nobody had flipped the owner's. Now `control-room/waysBeta.js` `set` with `on`
also switches the owner's on (update mask `ways` only; off leaves it alone), and pressing Turn on again on a way that is
on but off in the shop finishes the job ("Show it in the shop" button). The website `*Live` hints now run from
`waysWebsite.ts` (`useWebsiteLinksFollowWays`, mounted in Dashboard) whenever a way's on/off differs from what this
browser last told the servers, so a control-room change reaches the header and footer links the next time the admin
opens; `WaysToSellCard` no longer calls `hint` itself.

## Choose your website refused in Get started (8 December 2026)
- Get started's look step (`overview/SetupStart.tsx`) records `firstWeek/start.welcome` with `firstRun: true`
  (`startRun.ts` reads it), but the rules' `welcome.keys().hasOnly(...)` never listed `firstRun`, so every pick in the
  run was refused after the website was already in the draft. The rules now allow `firstRun` (a bool), with two checks in
  `scripts/firestore-rules-emulator.mjs`. Any new key written into a `firstWeek` marker needs its rule and a check in the
  same PR.
- The picker's failure line is now a notice with Try again (`pickFailedWords` in `ChooseLookWelcome.tsx`): it never
  says "sign in again" (the owner is signed in), and says when the website is already in the draft.

## Bring back from a backup (legal protection plan part 6, 8 December 2026)

Backups › Nightly backups › a night's ⋯ menu › Bring back… opens `BackupRestoreDialog.tsx`: Products, Customers or Orders,
then Only ones that are gone (default) or Also put changed ones back (not for orders), a preview, then Bring them back.
The server (`functions/backupRestore.js`, action `backups` op `restore`) reads that night's per-collection files, never
deletes, keeps today's stock counts on products and sizes, never touches an order that still exists, saves replaced
copies to `restores/<stamp>-<part>/before.ndjson.gz`, and writes one audit-log line. Applying is owner-only
(`requireOwner`); a preview is any admin. Over 5,000 documents asks the shop to write to us.

### 12 December 2026 — Catalogue actions and shortcuts

Products › More prints a wholesale line sheet of the filtered list. The selection menu prints only selected products. A row needs both prices. Changing kind uses the same format rule as the single editor. Undo restores only kind and format, keeping newer unrelated fields. The dashboard listens for two-key navigation only for available menu destinations, outside Studio, product editing, fields and dialogs. The search component still handles Cmd/Ctrl+K.

## Shop helper (22 December 2026)
- Switch and limit: Settings › Plan & billing, `ShopHelperCard.tsx`; shown only when the platform offers it. Sample: `admin-fixture.html?page=settings/billing&plan=open&helper=on` (off, full, trial, unpaid).
- Every AI call in a Colophon shop goes through `functions/shopHelper.js` to `services/helper`, which enforces the switch, limit and ceiling. Never call an AI another way from a shop on Colophon.
## 22 December 2026: till tips, split payment, cash float
The Till (`stockroom/TillPage.tsx`) takes tips and split payments for one-currency carts. Tips and tenders ride on the
queued sale but never on an item's history row, so they are not sales or royalty income. The float and the day's tips are
per device (`lm-admin-till-day`). A split sale's note starts "Split (…)", which `fair-mode.js` `saleMethod` reads as Split
without adding Split to `FAIR_METHODS` (that list is also the fair helper's payment buttons).

## Writing help on Colophon shops (22 December 2026)

The Write / Describe / Rewrite / Draft with AI buttons now show on a Colophon shop, only while its shop helper is available, on and
not stopped. `admin/shopHelper.ts` keeps one shared answer: `useAiWriter()` (replaces `aiWriterAvailable()`) reads the status
once and again after five minutes, `noteShopHelper` (called by `ShopHelperCard`) changes every button at once, and a failed read
shows none. A shop on its own keys always has the buttons and never asks. `aiWriterPlace()` names the right settings page.
Studio gives `StudioAiContext` null while it is off, so Rewrite, Draft and the Find anything entry all go. A month's limit that
is used up keeps the buttons and shows the platform's own words (429); 412 (off, paused, unpaid) and 429 both stop Describe all.
**Every kind of shop:** `functions/aiWriter.js` takes `readSells` (index.js `shopSellsAnswer`) for who the shop is, and a product
that isn't a book comes from `bookAiInput` as `kind: "product"` with its type, choices and Details tab rows (`shownDetailRows`):
its own prompts and `PRODUCT_HONESTY`, no book words. Books are asked for exactly as before. New tasks: `newsletterDraft`
(`NewsletterAiDraft.tsx`, sends only the owner's notes; the shop's name is written as `{{shop_name}}`) and `postDraft` (Studio ›
Journal, which used to lose its instruction in `rewrite`; hidden for a post with pictures, which a draft would drop).
Reading a receipt photo hides while the helper is off too. Tests: `shopHelper.test.tsx`, `aiWriter.test.js`.

## 22 December 2026: Search checks the home page
Marketing › Search lists the home page first when Google would show words the shop started with (`checkHome`, `homeWords`,
`STARTING_HOME_WORDS` in `src/shared/searchCheck.ts`; add a new starter's default words to that list). "Change the title" opens
Studio at `#designer?words=site`; "Change the description" opens Settings › General.

## Marketing › Search: What people searched (22 December 2026)

The Search page has two views on one joined switch (`rp-search-views`): **What to fix** (as before) and **What people searched**
(`SearchedWordsView.tsx`, rules in `searchedWords.ts`, address `#search-check/searched`). It reads Google Search Console through
`googleAnalyticsApi.searchConsoleReport` (`functions/searchConsole.js` op `report`), only when the view is open, and keeps a connected answer
for the visit. Nothing is stored and it costs nothing.
- A period ends three days ago, because Google is still counting the days after that; otherwise every comparison would look like a fall.
- **Seen often, rarely opened** = seen 30 times or more, opened under 2 in 100, and on Google's first two pages (further down, the place is
  the reason, not the words). A page's several addresses are added up. Google lists the most opened first, so the server asks for 500 pages.
- **Improve** opens the product at its search title (`BookEditor` `openAt="seo"`), a page in Studio, the home page's words, or Bookings.
- Not connected, busy, new shop and "nothing in this time" each have their own words. Fixture: `?page=search-check[&searched=off|new]#search-check/searched`.
