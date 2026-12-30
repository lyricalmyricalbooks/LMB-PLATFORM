# Admin dashboard

The admin (route `/admin`): Colophon look (shared pieces in `riso/`, the folder name is historical), Orders/fulfilment, Overview analytics, the stockroom link's server side, settings. Studio (the theme editor) has its own guide in `studio/CLAUDE.md`. The shop-wide rules are in `apps/shop/CLAUDE.md`.

**No import loop through `api.ts` (27 October 2026).** Most screens import `adminApi` from `api.ts`, so nothing `api.ts`
imports may import it back: a loop makes one of the two run half set up. `themeStore.ts` did, for the audit log, which
now lives in `auditLog.ts` (`adminApi.recordAuditLog` / `getAuditLog` hand on to it). A helper `api.ts` uses that needs
another admin call takes it from its own small file the same way. `adminApiImports.test.ts` fails on any new loop.

## Standing rules

### Look and components
- One admin look (Colophon). Every admin colour is a `--rp-*` token with a day and a night value in `riso/adminThemes.css`; no other admin stylesheet names a colour (`riso/adminThemes.test.ts` also checks contrast). No look switch, nothing in `localStorage`.
- Text sizes, gaps and padding read `--rp-type-*` and `--rp-gap-*` (`riso/adminThemes.css`; root `sizes.test.js` fails on a typed one; `docs/agent-notes/admin/2026-12-30-text-sizes.md`).
- Compose `riso/components.tsx` and `riso/FormKit.tsx` (form pages, `CardsAsSections`); don't add a second kit or new `.admin-reso` compat rules, and never wrap `rp-*` chrome in `.admin-light`. Studio keeps its own look (`.rp:not(.studio-editor)`).
- **A redesign is not finished until the screen compare is clean** (Julian, 28 December 2026, after redesigns that left screens out): photograph every screen before and after with `screens/README.md`, and give the owner every screen left unchanged with its reason. Never work from a hand-typed list of screens.
- **A page stays calm as it grows (Julian, 4 December 2026, after the Products page needed a full redesign).** Every
  feature that adds to an existing page re-checks the WHOLE page, not just the new part: screenshot it at desktop and phone
  with realistic data (all counts non-zero, every note showing) and fix crowding in the same PR. Budget above the first
  list or form: one title row (one primary button; any more actions go in a More menu), at most one row of tabs, one row
  of tiles (or the board), one toolbar row (search, one Filter menu, view switch) and one line of notes. Never show the same number twice
  (a tile and a pill, a pill and a note); a tile that counts something is the filter for it. New filters go into the
  Filter menu, new rarely-used actions into More, new nudges into an existing tile or the one notes line, never a new row.
  If the feature can't fit the budget, design the page again before building it and show Julian the options first.
- **List pages open with a board (Julian picked the full restyle, 23 December 2026): `riso/board.tsx`.** One wide coloured
  tile with the page's most useful thing, two small ones, then one white `ListCard` whose top row holds the filters with
  their counts (`FilterTabs`), search and menus; rows show the product's photo (`usePhotoFinder`, `Photo`) or initials.
  Tile colours mean one thing: apricot needs you, mint money or working, sky stock, lilac people. When the wide tile holds
  the page's black button, the title row's button is secondary. No number shows both in a tile and a filter. Judge a page
  with `admin-fixture.html?page=…&busy=1`. Older pages build tops from `riso/calm.tsx` (`FilterTiles`, `Toolbar`, `NotesLine`, `MoreMenu`); `scripts/page-budget-check.mjs` checks every page in CI. Dialogs, side panels and menus follow the same rules.
- **Charts use `--rp-chart` (the tile's deep colour), never ink or grey; drawings come only from `riso/tileArt.tsx`
  and `riso/goodsArt.tsx`** (products, for empty pages): flat bento blocks, no clip art, shading or generated pictures (Julian, 23 December 2026; `docs/agent-notes/admin/2026-12-23-colour-and-illustrations.md`).
- **Judge speed with years of records** (`?busy=years`, `pnpm run test:admin-speed`), never the small samples. Dates per row
  use `dateFormat` (`src/shared/dateFormats.ts`); a table's last row drops its line with `--rp-row-line: 0` on the row,
  never `tr:last-child td` (`adminSpeed.test.ts`; why: `docs/agent-notes/admin/2026-12-23-admin-speed.md`).
- Never show raw `err.message` (`plainError.ts`, `friendlyError`, `loginError.ts`). Settings card descriptions stay one line of 70 characters at most (`settingsWording.test.ts`). Keep words lean: one short line per card.
- Partner logos come only from `shared/brand-logos`; never redraw or recolour one, never show a rival shop builder's. Words a press sees never name another shop system (`shopMove.test.ts`, `SHAPE_WORDS`); only files inside a download may.
- Every list of choices about the owner's business (what they sell, what people book, reasons) ends in Something else
  with a box for their own words (Julian, 26 November 2026; `offerStage.ts` `otherWords`).
- Shop words: wrap new admin words in `w(...)` (`useShopWords`) so non-book and services shops read their own nouns. A new shopper word containing "book" needs a starter word in `sells.ts` or `BOOK_ONLY_COPY` (`sells.test.ts`).

- **The frame** (`riso/frame.css`): a page's picture and colour come from `riso/areas.ts`; an empty page uses `EmptyState sketch`.
  Check every page with few records and at 719px wide too, not only full and at 1440 (`docs/agent-notes/admin/2026-12-23-bolder-frame.md`).

### Menu and routing
- Every page sits in exactly one menu item (`riso/nav.ts` `MENU`/`COMBINED_MENU`/services menus; `nav.test.ts`). A new admin page goes in `ADMIN_TABS`, sub tabs in `SUB_TABS` via `useSubTab`; keep old ids and slugs working (aliases in `MOVED`).
- A new stockroom page in the combined admin goes in `STOCKROOM_PAGES` and `COMBINED_MENU` (`combined.test.ts`). Book figures come from the stockroom (`stockroomBridge.ts`), never a copy here.
- A beta page goes in `BETA_PAGES`. An owner's missed Help question goes into `helpQuestions.test.ts`; a question with no answer needs an article in `help/articles.js`. A job owners do often gets a guide (`guides/guides.ts`, at most five stops); renaming a button a guide points at fails `pnpm run test:guides`. Release notes use ids from `riso/nav.ts`.
- `platform/messages` is read only inside `app/admin` (`platformMessages.test.ts`); the storefront never imports it.

### Orders, payment and stock
- The admin never marks card/PayPal orders paid; labels never dispatch or email. Notes and history live in admin-only `order-operations`.
- Every stock edit goes through `inventoryApi.adjustStock`; `updateBook` keeps live and stockroom-counted stock (`keepLiveStock`, `lockLinkedStock`). Only the book editor passes `removeMissing: true`.
- Past orders (`source: "import"`) are history only: only the server writes them, and every order hook (emails, stock, stockroom push, returns) must skip them.
- Bookings, events, rentals, giving, memberships and ticket records are server-only: read and change them only through their admin action (`bookingsAdmin`, `eventsAdmin`, `rentalsAdmin`, `givingAdmin`…), never Firestore. The page follows the server's answer; money rules come from the shared helpers (`moneyKept`, `refundMinorFor`, `teamPay`), never re-derived.
- The `*Live` website hints (`bookingsLive`, `eventsLive`, `classesLive`, `rentalsLive`, `givingTips`) are the server's; `adminApi.updateSettings` never writes them. Flipping a way in Ways to sell sends op `hint`.
- Stockroom link: only `functions/inventoryLinkStore.js` touches the `stockroom` database (never `(default)`); sales counts come from `orderFootprint`; editions of one product may share a stockroom book, other products may not (`validateLinks`). The contract doc changes together with the stockroom's copy.
- Shipping zones save ISO codes only; profile edits are drafts turned into writes by `savePlan` (in shops with the `newshipping` switch, by `shipping/ShipDesk.tsx`, which reads what is saved now before it writes).
- Money pages read due items through `moneyDue.ts` and service sales through `stockroom/moneyRecords.ts`; never save bookings into the stockroom.

### Roles and access
- The bookkeeper/accountant role reads money only: `isBookkeeper()` appears only in the `orders`, `giftCards`, `analytics` read rules, `isAdmin()` never names it, `requireAdmin` refuses it (`securityRules.test.ts`, emulator). Its desk never mounts the admin shell and never writes.
- Front-desk and provider roles get `TeamDesk.tsx`, which reads nothing itself (all through `bookingsDesk`).
- Client visit notes, photos and files are admin-only (no support, no accountant), opened through `getBlob`, never a download link.
- Setup mode never imports `../main`, `lib/firebase` or `adminApi`; every answer goes through `door.ts`.

### Imports and downloads
- Every file picker uses `SPREADSHEET_ACCEPT` + `spreadsheetText()`/`readSpreadsheet`; show errors with `readProblem`. Extend `scripts/move-check.mjs` when a bring-over window changes; add real export layouts to `testdata/moves/` (`realExports.test.ts`: a second run must be all unchanged).
- Imports go through `planImport`'s safety rules; take-backs never touch stock.
- Export layouts must round-trip through `shopMove.ts` (`shopExport.test.ts`, `shopTakeout.test.ts`); move to newer headings only together with shopMove. Strip private keys from settings in downloads.
- Imported newsletter joiners are written only after the owner ticks the permission box.

### Setup guide
- Every Ready to sell `block` row has a step before Open your shop (`firstWeek.test.ts`). `SELLING_TODAY` must list the sign-up answers and `StepId` must match `help/articles.js` (root tests). `firstWeek` rule: sign-up fields never change from the admin.
- Until a shop opens, Home is its setup cards (`overview/setupCards.ts`, `docs/agent-notes/admin/2026-12-23-setup-cards-home.md`): a card is
  done when the shop really has the thing, never because a page was passed. A new thing a sale needs is a card or a line in
  `OpenShopDialog`, never a second list. The top bar's "Open · N to go" is `setupNeeds`. The emails' steps
  (`services/trial-tips/startNudges.js`) follow the cards. Only a fresh `blockersBeforeOpening()` may open the shop.
- Server mirrors (`moveDone.js` ↔ `moveProgress.ts`) stay in step.

### Analytics and data
- Sales figures come only from real paid, non-test, non-owner orders (`overviewInsights.ts`). Never draw a zero for a signal never recorded.
- Orders sit on Toronto days, traffic on UTC `analytics/<date>` keys pinned by the rules. New counters change only the maps a write touches (emulator "busy day" checks).
- Every new rule gets a two-shop check in `scripts/firestore-rules-emulator.mjs`.
- `lib/commerce.ts` must not import `admin/*` (`shopperBundle.test.ts`). Google only gets `cleanLocation()`.

### Secrets and AI
- Keys live only in admin-only `adminSecrets/*` or the platform; `updateSettings` drops `analytics`.
- AI: a new task needs a `TASKS` entry and a `needs` branch in `handleAiWrite`; send only public catalog facts; the AI path saves nothing.

### Deploy
- Rules deploy before the frontend; Functions with it.

### Product editor
- On a new product's page the price must stay inside the first desktop screen (1440×900); words that follow the product type live in `productPageWords.ts` (its test fails if a non-book group mentions books).
- Autosave only for a product made in this editor while it is a named draft; the first autosave holds `loading` so Publish can't create a second copy.

## Feature notes

Details of each feature live in [`docs/agent-notes/admin.md`](../../../docs/agent-notes/admin.md) (read the section before changing that feature; Grep its heading). Newer notes are dated files in `docs/agent-notes/admin/`: list that folder too, and add new notes there, with no line here. Older sections:
- Inventory app link (11 October 2026)
- Riso Press admin design system
- Publisher fulfillment desk (2 October 2026)
- Fulfillment workspace UX repair (2 October 2026)
- Admin improvement pass (10 October 2026)
- Reports, analytics and performance (10 October 2026)
- Overview analytics 2.0 + Google Analytics (13 October 2026)
- Overview analytics 3.0 + your own visits (18 October 2026)
- Round-2 catalog and settings (10 October 2026)
- AI writing assistant (13 October 2026)
- URL redirects (11 October 2026)
- Bring your shop with you (28 October 2026)
- Set up your shop (28 October 2026, code plan 6.3 and 6.9; was Your first week, 3.3)
- Get started: your press first (29 October 2026, code plan 17.1 to 17.4, 17.8, 17.10, 17.11 and 17.13; redesigned 11 November 2026)
- Going live on Colophon (28 October 2026, code plan 2.10)
- Bookkeeper role (28 October 2026, code plan 7.17)
- Download for another shop system (28 October 2026, code plan 7.18)
- Download your shop (10 November 2026)
- Import keeps sizes and colours (plan 10.6, 29 October 2026)
- Messages from Colophon (plan 19.14, 2 November 2026)
- Setup mode (code plan 18.6, 3 November 2026)
- One admin for shop + stockroom (3 November 2026)
- Channels and Social posts (plan 27.5-27.7, 4 November 2026)
- Partner company logos (4 November 2026)
- Design before the store (10 November 2026)
- Every combination (11 November 2026)
- Design page (redesign, 11 November 2026)
- Bank feed (beta, a paid add-on, 13 November 2026)
- Live visitors (13 November 2026, gap list 34)
- Admin walkthrough and Help page (14 November 2026)
- Running costs tracker (14 November 2026)
- Bookings (beta, 14 November 2026)
- Services shops (14 November 2026, phase 1)
- Bookings: who's coming and adding to a class (16 November 2026)
- Bookings: team and rooms (17 November 2026)
- Client records (17 November 2026, services plan phase 5)
- Shipping zones as a page (16 November 2026)
- Shipping profiles workspace (17 November 2026)
- Donations (beta, 18 November 2026)
- Email sender redesign (18 November 2026, Julian's mockups)
- Rentals (beta, R1, 18 November 2026)
- Close shop (18 November 2026, Julian: "where do i even close the shop? … make it easy with a button")
- Adding products, round 3 (24 November 2026, plan https://claude.ai/artifact/MEmMDYot4WY3S1c8cRDRaL)
- Guided start (24 November 2026, next starters plan phase 3)
- Shop types: Product shop, Services or Both (26 November 2026, plan https://claude.ai/artifact/7nZNMBxFoF3bYzNMga37DJ)
- One website picker (26 November 2026, plan https://claude.ai/artifact/Rfj5WFBC58QyUsgMyXbU9J, step 2)
- Choose your website (26 November 2026, one website picker plan step 4)
- Sizes, colours, adding products and Google (3 December 2026, plan https://claude.ai/artifact/AQxUnErQQEjgKx7nvu4Kcj): notes in [`docs/agent-notes/sizes-and-colours.md`](../../../docs/agent-notes/sizes-and-colours.md)
- Products, round two (3 December 2026, plan https://claude.ai/artifact/RY6a8Hz6V1qy5XpqrEQU8d): notes in [`docs/agent-notes/products-round2.md`](../../../docs/agent-notes/products-round2.md)
- Marketing › SEO (3 December 2026, search helpers plan)
- Admin loading screen (3 December 2026)
- Top bar tools (3 December 2026, sidebar options artifact, Julian picked B)
- Calmer admin (4 December 2026, plan https://claude.ai/artifact/UWAKtN7bz43zBg96qUinrk): notes in [`docs/agent-notes/calmer-admin.md`](../../../docs/agent-notes/calmer-admin.md)
- Shipping page redesign (5 December 2026, Julian's handoff): notes in [`docs/agent-notes/shipping-redesign.md`](../../../docs/agent-notes/shipping-redesign.md)
- Tax centre and Bookkeeping redesign (5 December 2026, Julian's mockups): notes in [`docs/agent-notes/tax-bookkeeping.md`](../../../docs/agent-notes/tax-bookkeeping.md)
- One setup guide (8 December 2026, plan https://claude.ai/artifact/XFPCWvHbGGZhDHHkfWjf2o): notes in [`docs/agent-notes/setup-guide.md`](../../../docs/agent-notes/setup-guide.md)
