# Admin dashboard

The admin (route `/admin`): Colophon look (shared pieces in `riso/`, the folder name is historical), Orders/fulfilment, Overview analytics, the stockroom link, settings. Studio (the theme editor) has its own guide in `studio/CLAUDE.md`.

## Standing rules

- Nothing `api.ts` imports may import `api.ts` back: one of the two then runs half set up. A helper it uses takes an admin call from a small file of its own, as `auditLog.ts` does (`adminApiImports.test.ts`).

### Look and components
- One admin look (Colophon). Every admin colour is a `--rp-*` token with a day and a night value in `riso/adminThemes.css`; no other admin stylesheet names a colour (`riso/adminThemes.test.ts` also checks contrast). No look switch, nothing in `localStorage`.
- Text sizes, gaps and padding read `--rp-type-*` and `--rp-gap-*` (`riso/adminThemes.css`; root `sizes.test.js` fails on a typed one; `docs/agent-notes/admin/2026-12-30-text-sizes.md`).
- Compose `riso/components.tsx` and `riso/FormKit.tsx` (form pages, `CardsAsSections`); don't add a second kit or new `.admin-reso` compat rules, and never wrap `rp-*` chrome in `.admin-light`. Studio keeps its own look (`.rp:not(.studio-editor)`).
- **A redesign is finished only when the screen compare is clean** (`screens/README.md` at the repo root): every screen before and after, and the owner gets each unchanged one with its reason. Never work from a hand-typed list of screens.
- **The page budget: a page stays calm as it grows** (Julian). Adding to a page re-checks the whole page at desktop and phone with realistic data (all counts non-zero, every note showing), and crowding is fixed in the same pull request. Above the first list or form:
  - one title row with one primary button (more actions go in a More menu), at most one row of tabs, one row of tiles or the board, one toolbar row (search, one Filter menu, view switch), one line of notes;
  - never the same number twice (a tile and a pill, a pill and a note): a tile that counts something is the filter for it;
  - new filters go in the Filter menu, rare actions in More, new nudges in an existing tile or the notes line, never a new row.
  - If it can't fit, design the page again and show Julian the options before building.
- **List pages open with a board** (Julian's pick; `riso/board.tsx`): one wide coloured tile with the page's most useful thing, two small ones, then one white `ListCard` whose top row holds the filters with their counts (`FilterTabs`), search and menus. Rows show the product's photo (`usePhotoFinder`, `Photo`) or initials.
  - Tile colours mean one thing: apricot needs you, mint money or working, sky stock, lilac people. When the wide tile holds the page's black button, the title row's button is secondary.
  - Judge a page with `admin-fixture.html?page=…&busy=1`. Older pages build tops from `riso/calm.tsx`. `scripts/page-budget-check.mjs` checks every page in CI; dialogs, side panels and menus follow the same rules.
- **Charts use `--rp-chart` (the tile's deep colour), never ink or grey; drawings come only from `riso/tileArt.tsx`
  and `riso/goodsArt.tsx`** (products, for empty pages): flat bento blocks, no clip art, shading or generated pictures (Julian; `docs/agent-notes/admin/2026-12-23-colour-and-illustrations.md`).
- **Judge speed with years of records** (`?busy=years`, `pnpm run test:admin-speed`), never the small samples. Dates per row
  use `dateFormat` (`src/shared/dateFormats.ts`); a table's last row drops its line with `--rp-row-line: 0` on the row,
  never `tr:last-child td` (`adminSpeed.test.ts`; why: `docs/agent-notes/admin/2026-12-23-admin-speed.md`).
- Never show raw `err.message` (`plainError.ts`, `friendlyError`, `loginError.ts`). Settings card descriptions stay one line of 70 characters at most (`settingsWording.test.ts`). Keep words lean: one short line per card.
- Partner logos come only from `shared/brand-logos`; never redraw or recolour one, never show a rival shop builder's. Words a press sees never name another shop system (`shopMove.test.ts`, `SHAPE_WORDS`); only files inside a download may.
- Every list of choices about the owner's business (what they sell, what people book, reasons) ends in Something else
  with a box for their own words (Julian; `offerStage.ts` `otherWords`).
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
- Setup mode (`src/setupMode/`) never imports `../main`, `lib/firebase` or `adminApi`; every answer goes through its `door.ts`.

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
- Orders sit on the shop's own days (`lib/shopDay.ts`, its time zone), traffic on UTC `analytics/<date>` keys pinned by the rules. New counters change only the maps a write touches (emulator "busy day" checks).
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

Before changing a feature, read its notes. `grep -n '^## ' docs/agent-notes/admin.md` lists the older ones (it is long: read only your section); the newer ones are one file each in `docs/agent-notes/admin/`. Some features have a file of their own (`ls docs/agent-notes/*.md`): `calmer-admin`, `products-round2`, `adding-products-round3`, `sizes-and-colours`, `shipping-redesign`, `tax-bookkeeping`, `setup-guide`. A new note is a new file there.
