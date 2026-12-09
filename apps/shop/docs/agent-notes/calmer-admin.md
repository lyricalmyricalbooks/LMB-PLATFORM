# Calmer admin (plan approved 4 December 2026)

Plan: https://claude.ai/artifact/UWAKtN7bz43zBg96qUinrk (Julian picked every recommended choice, A to G). It folds in the
Easier Admin plan and the calmer Customers/Bookings/Stock mockups. Julian also asked (4 December) that every pop-up,
dialog, side panel and menu gets the same review as the pages.

## Part 1: shared pieces

- `riso/calm.tsx` (+ `calm.css`): `FilterTiles` (counting tiles that are the filters; one swipe row on a phone),
  `Toolbar` (search, one Filter menu, a sort or view switch), `NotesLine` (every short notice folded into one line),
  `MoreMenu` (rarer page actions beside the one main button) and `BetaTag` (replaces "This is in beta, tell us…").
  Products (#1205) was built this way first; its `bk-filter-tiles` stay until that page moves to `FilterTiles`.
- Reviews is the first page on them: the tiles Waiting, Published, Hidden and All are the filters (the tab row that
  repeated their counts is gone), the bulk Approve/Reject buttons appear only once something is ticked, and the list's
  line says how many match only while a search or star filter is on.
- The admin preview (`admin-fixture.html`) has six sample reviews (`reviewQueueData`, `reviewsApi` swapped in
  `src/adminFixture/main.ts`), so the Reviews page shows its busiest top.

- One bell: `WhatsNew` takes `alerts` and `onOpenAlerts`. On a laptop the bell shows the alert count (red when one is
  urgent) and its window starts with up to three alerts and a "Sort them out" button to Home; `alerts.css` hides the
  separate `AlertsPill` from 768 pixels up. Phones, where the bell is hidden, keep the short pill.

## The page budget check

`scripts/page-budget-check.mjs` (`pnpm run test:page-budget`, CI job `shop-admin-phone`) opens every admin page in the
preview with every way to sell on and alerts showing, at 1440 and 390 wide, and measures what sits above the first list
or form: main buttons in the title row (a More menu is free; budget 1), lines of tabs, tiles, pills and fields (budget 3),
notes (budget 1) and a count shown twice in a tile and a pill of the same name (budget 0). It reads each page until three
readings agree, so slow pages don't flake.

Pages over budget today are in `scripts/page-budget-baseline.json` with how far over they are. A page may only get calmer;
a new page must fit. After calming pages run `node scripts/page-budget-check.mjs --update` (it only lowers numbers) and
commit the file. `ADMIN_PAGES=a,b` checks a few pages, `BUDGET_SHOTS=dir` saves whole-page shots of each.

## Part 2: Orders (4 December 2026)

- `OrdersDesk.tsx` list: `FilterTiles` (To ship, Unpaid, On the way, Shipped, All, each with a short note) replace the
  metric cards and the "only" pills; one `Toolbar` holds the search and a Filter menu (Refunded, Pre-orders waiting,
  test orders, Show every order). Export CSV, Print pick list and Bring past orders over live in `MoreMenu`; the footer
  links went. `listed` now applies the search and the picked filter (the old desktop pills were ignored). A search with
  no matches shows "No orders match" with Clear search.
- Phone: the tabs and the metric cards became one swipe row of `FilterTiles` (Ship, Open, Completed, All) counted by
  `gridCounts`.
- `Dashboard.tsx`: the open page's own tab in a page-tab row never shows a badge (the page's tiles already show it).
- Order page (`OrderDetail.tsx`): Print packing slip is no longer a title-row button (it was also on the Books to pack
  step); the title row keeps the pager and one ⋯ menu, which always has Print packing slip. The Customer card comes first
  in the side column with Email customer and one Copy menu (email, address, tracking link); Store credit moved to the
  bottom. `ActionMenu` takes `size="sm"` for a small named pill. On a phone the pager sits left and ⋯ right.

## Part 2: Customers (4 December 2026)

- `Customers.tsx`: `FilterTiles` (All, New, Returning, VIP, At risk; At risk also counts and shows lapsed VIPs) replace
  the four metric cards and the eight segment tabs (choice D). One `Toolbar`: search, one Filter menu (lapsed VIPs,
  brought over, booked, newsletter consent, tags, countries, saved groups, save/delete group, clear) and the sort.
  Export CSV and Bring customers over sit in `MoreMenu`.
- `ActionMenu` now imports `calm.css`, which took the menu styles that lived in `books.css` (pill, hint, picked dot), and
  a menu whose button is near the left edge opens rightwards (`data-align="start"`), so it never leaves a phone screen.
- On a phone a toolbar with three parts puts the search on its own line.
- The page budget check allows one extra row before failing (`SLACK`): a pill row that only just fits wrapped on the CI
  computers (Sales, Bookings) and not locally.

## Part 2: Home (4 December 2026)

- Choice G: `HomeQuickActions` is one primary `ActionMenu` ("+ New": Add book, Create order, New discount, Record a sale;
  a services shop: New booking, Take a payment, New discount) passed to `HomeToday`/`HomeServices` as `actions` beside the
  greeting. `ActionMenu` takes `primary`. Copy shop link is in `ShopStatusMenu` (`onCopyLink`; `overview/publicAddress.ts`
  holds `publicAddress` so the shell doesn't load Home's card styles).
- One to-do per job: `buildAdminAlerts` merges failed and queued emails into one `email-problems` alert when both exist.
  Store health is the "Tidy up" `RunRow` (both product and services Home); its Review opens `StoreHealthDialog`.
- The Both sides at a glance tiles and `stockroomGlance` are gone (their numbers are in the to-dos and Today).
- `.rp-todo-row` is one grid shared by the alert tiles and the to-do tiles (`display: contents` on the inner lists).
  The budget check counts `.rp-todo-row` as Home's list.

## Part 2: Online store and Collections (4 December 2026)

- `DesignHome.tsx`: `MoreMenu` (View site) + Open Studio; the Unpublished changes tile holds Publish now and a See what
  changed toggle (`.rp-tile-acts`, `data-testid="whats-changing"`) that opens the change list below the tiles.
  `WebsitePicker.tsx` draws the Your website card only for a starter shop (colours, Preview) or a switch-back/update
  notice; its Edit in Studio button went (Open Studio is by the title).
- `CollectionsPage.tsx`: the list's card no longer folds away (`collapsible={false}`).

## Part 2: Marketing, Analytics, Messages, the order's Paid (4 December 2026)

- Discounts and Gift cards: Bring codes over / Bring gift cards over moved into `MoreMenu` when the list has rows (the
  empty state still offers the button). `move-check.mjs` opens More first when it's there.
- Search (`SearchPage.tsx`): two tiles (Ready for Google, We can fill in); the problem pills became one `NotesLine`; the
  AI tools tile and section became one row at the end (`.rp-search-ai`: words left, `Toggle` right).
- Analytics: the period is an `ActionMenu` (checked item = current) in `.rp-an-bar`; source, live count, Google
  fallback/error/off notes are one `NotesLine`; Refresh is in `MoreMenu`.
- Messages: a row has Read & reply plus an `ActionMenu` (Mark unread, Archive or Move back to inbox, Delete).
- `PageHead`/`PageHeader` take `badge: { label, tone }` (data, not a node, so the shell's effect doesn't loop); the order
  page passes its payment status, drawn beside the number.
- Named menu pills (`.rp-menu-pill`, Filter/Period/More) are white pills everywhere (calm.css), not only in the page top.

## Part 3: Bookings (4 December 2026)

- Page top: `MoreMenu` (Block time, Waitlist, Figures, Share, View booking page) + "Set up" `ActionMenu` (Services, Packs,
  Team & rooms, Hours & rules, Shifts, Team pay) + New booking. The tab row is gone: a setup tab shows a "← Calendar"
  `BackLink` and its name (`.bkg-setup-head`) in place of the tiles.
- Tiles: Next up, This week, Taken by card, Requests to answer (a button; apricot while any wait, opens `RequestsPanel`).
  The ink on/off tile became one line: `BetaTag` + `NotesLine` (Taking bookings · Copy link · Turn off/on).
- `.rp-notes-line button` is link-styled in calm.css for every page.
- Phone: `.bkg-bento` and `.rp-ftiles` are one swipe row bleeding to the screen edges; `.rp-page-tabs` (not the
  settings column) is one swipe row too (calm.css).

## Part 3: Take a payment, Events, Classes, Donations, Members, Rentals (4 December 2026)

- `<PageBadge beta />` (components.tsx, `PageBadgeSlot` in the shell) puts a Beta tag beside the shell's title and keeps
  the path line; it replaced every "X is new. Tell us…" line (and Bookings' notes-line tag). `TitleBadge.kind: "beta"`.
- Donations: View Support page and Blocked tries (a `Dialog` with the card-safety words) in `MoreMenu`; three tiles
  (`.gvg-bento`). Members: the payment paragraph moved to page help. Rentals/Members: View … page in More.
- Rows: event = Edit + ⋯ (At the door, Who's coming); fundraiser = Edit + ⋯ (Write an update, End now); rental item =
  Edit + ⋯ (Units, Delete). `CheckInButton primary` on Take a payment.
- Page help: at most 5 parts, 110 characters each (`pageHelp.test.ts`).

## Part 3: Stockroom, Till and Invoices (4 December 2026)

- Till (`TillPage.tsx`): `MoreMenu` (Check in a booking when bookings are on, Till-only items, Event settings) + End of day.
  Check in opens `CheckInDialog` (also opened by an arrival code in the link).
- Invoices (`InvoiceDialogs.tsx` `InvoicesCard`): `FilterTiles<InvoiceFilter>` replaced the three count tiles and the
  filter pills; Invoice details, Reminders, Letterhead in `MoreMenu`.
- Inventory: tabs Stock and sales · Count · Reorder (`nav.ts` labels); the shop's Inventory page is titled Count in the
  combined admin (`COMBINED_RENAMED` in combined.ts). Count: Count stock + More (Receive stock, Export CSV); the
  "couldn't load" card is a notes line. Reorder: one Download `ActionMenu`. Stock and sales: `WebsiteOrdersCard` is a
  notes line while nothing needs the owner (the full card returns for review, errors, blocked, pre-orders); Revenue
  folded into the Sold tile; tiles swipe on a phone (stock.css).
- Stockroom Sales: the `sections` side menu is gone from `nav.ts` (plain tabs). All sales (`SalesPage.tsx`): `Toolbar`
  with search, a Channel `ActionMenu` and a When menu (`PERIODS`/`periodRange`: All time, 7, 30 days, this year, writes
  `filter.from`); Download CSV in More. `.rp-sr > .rp-tiles` swipe on a phone (sales.css).
- Stockists: Recent movements removed; each shop's drawer already has its whole ledger.
- Still to do from the plan for Sales: Buyers in person into Customers (choice C) and one All sales page (choice B).
- Tax centre (`TaxTop.tsx`, part "page"): one Period `ActionMenu` (the year's periods, then "Go to <year>" from
  `yearChoice`) + Download; no period pills; Mark filed is a row of Before you file (`.rp-tax-file`); the rate and
  channel cards don't fold. Bookkeeping (`TaxCenterPage.tsx`): Year `ActionMenu` (`yearMenu`), More (Export for
  accountant), Log expense primary. `GapsCard`: short rows (Add opens Log expense, Not missing, ⋯ Remind me in 30 days).
  Receipts: `FilterTiles` (need, filed, over $50, all), `DropZone` is the grid's first card; EmailReceipts' address
  moved into its ⋯ menu (Copy my receipts address). Reports still uses `YearSwitch`.

## Choice C: Buyers in person folded into Customers (4 December 2026)

- `customerInsights.ts` `withInPerson(rows, buyers)`: stockroom buyers (`stockroom/customers` `buildCustomers`) join the
  Customers list by email; website-channel lines are dropped (they are already website orders). A known customer gets
  `inPerson`; an unknown one becomes a row with segment `in-person` and no website money. Customers loads the stockroom
  only in the combined admin (dynamic import, a failure leaves the list as it was).
- Filter menu: Bought in person (n). The detail summary says "Also bought in person: …".
- Stockroom › Sales no longer lists Buyers in person (`nav.ts`); `#stockroom/customers` opens `customers` (`adminRoute.ts`).

## Choice B: one All sales page (4 December 2026)

- `SALES_TAB` (AllSales.tsx) moved from Website › Orders to the first tab of Stockroom › Sales (`nav.ts`; the both-kinds
  menus too). Services shops keep it under their website-side Sales, so `sideOf(page, kind, lead)` now takes the menu kind.
- The stockroom's own list (`stockroom/history`, now titled Sales history) left the menu; All sales opens it for a
  stockroom sale (change, void), and Fair mode's Today's sales still uses it.
- AllSales: `Toolbar` (search, Where `ActionMenu` with counts, When `ActionMenu`), Download spreadsheet in More, notes in
  `NotesLine`, and the stockroom Sales tiles' look (`rp-sr` in sales.css: currencies on their own lines, phone swipe row,
  Best channel at heading size).

## Settings (4 December 2026)

- Shipping's sections (`SHIPPING_SECTIONS` in nav.ts) are sub-links under Shipping in the settings column on a laptop
  (`PageTabs` page `sub`, `.rp-page-subtabs` in calm.css); the page's own tab row (`.rp-settings-own-tabs`) shows only
  below 1024px. Shipping figures swipe on a phone (`.rp-kpi-grid[data-swipe]`); Checkout readiness doesn't fold.
- A settings page hidden from the menu that still opens (Google, Apps) keeps the column: Dashboard looks its item up in
  the full menu (`hiddenPages.has(activePageId)`).
- Team: Invite person opens a `Dialog` with the form (Cancel, Send invite); Invite your accountant is in More while the
  team has none. People doesn't fold.
- Settings that can't load: "Your settings couldn't be loaded" with Try again (`onRetrySettings`). Emails' load failure
  shows only its card (the duplicate toast is gone).
- `page-budget-check.mjs` skips the Settings column while it stands as a column (laptop); on a phone it is a tab row.

## Part 4: page tops on a phone (4 December 2026)

- calm.css, ≤767px: a header whose actions hold a menu and no primary button becomes a two-column grid (More beside the
  title, offset below the path line); header actions never wrap (buttons slimmer), so a menu and a main button share a line.

## Pop-up review, round 1 (4 December 2026)

- Scan of every `Dialog`/`Drawer` footer (189 dialogs, 26 drawers): the ones with 4+ buttons now have a More
  `ActionMenu` + one status-dependent main button: invoice (draft Mark sent, sent Remind, else Print), quote (Accepted:
  make invoice / Open it again / Go to invoices), gift card (Adjust balance; Disable stays in footerStart), booking
  (Check out until paid, then Move; Cancel booking stays in footerStart).
- calm.css: a menu in `.rp-dialog-foot` opens upwards; as the footer's first item it sits left and opens rightwards.
- Footers with Cancel + two saves (Reply publicly, Start fundraiser) or wizard Back/Next were left as they are.

## Setup steps inside the guide (choice F, 4 December 2026)
- `overview/SetupStepDrawer.tsx`: `INLINE_STEPS` (logo, shipping, taxes, policies, address) open a Drawer from Set up your shop
  instead of their page. Logo goes to the draft through `draftFieldUpdate({ logoUrl })` (Publish in Studio puts it live);
  shipping reuses Get started's `ShippingStage`; taxes adds one Canadian preset (`applyTaxPreset`, US shops only get the
  "I don't collect tax yet" tick and the page link); policies prefill with `withStarter` and save the whole `policies`
  object (updateSettings merges top-level keys only); address embeds `CustomDomainCard bare` and Keep the free address.
- The guide re-reads the launch facts when a panel that saved closes (`onChanged` → HomePage `loadLaunch`), so the step ticks.
- Steps that still open a page fire `SETUP_LEAVE_EVENT` (`overview/setupLeave.ts`, tiny on purpose: Dashboard imports
  it). Dashboard then shows "Back to setup" in the path line on that first page only; any further page change drops it.
- The full page stays one tap away at the foot of each panel, never in the footer (keeps the footer one row on a phone).

## Design critique fixes (9 December 2026)
- Home's To do: at most three tiles (`TODO_CAP`, alerts first, then jobs; `TodoCap` context in `overview/OverviewParts.tsx`), the rest under "N more to do"; alerts past the cap link to the Alerts page. Colour is urgency only (`TODO_TONE`: Orders, Sales, Payments apricot, everything else white). A tile has one button; Mark done and Hide for now live in its corner ⋯ (`TileMenu`).
- `FormField`: an empty required field turns amber only once it was left (`data-touched`) or a blocked main button was pressed (`rp-fk-attempted` on `main`).
- Books list hides Format, Online and Stockroom columns that are empty on every row; the price column stays on phones.
- Breadcrumbs only on pages two levels deep; the title "?" is phone-only (the top bar's Help opens this page's answers).
