# Tax centre and Bookkeeping redesign (5 December 2026)

Julian's mockups ("Tax Centre and Bookkeeping UI", project files) rebuilt in the stockroom pages. Every old feature kept.

- **Tax centre** (`stockroom/TaxTop.tsx`): three tiles (tax to remit with the due date, sales, fees), Before you file,
  tax by rate, Past filings (mint Filed tag + ⋯ Mark as not filed, apricot Mark as filed) with `TaxSeasonCard` beside it
  (`seasonCard` prop). The old Next filing tile was dropped: the due date sits in the first tile. The in-person tax form
  now opens in a dialog from "Change".
- **Bookkeeping** (`stockroom/TaxCenterPage.tsx`, BOOK_PARTS): one More menu (export, Log several at once, Note a cost to
  come). Overview: a board (Net profit, Revenue, Expenses; see `admin/2026-12-23-boards.md`), P&L, top 7 categories, Cash flow, reports as rows. Transactions: `.rp-bk-pair` of
  `BankFeed variant="review"` and `ReconcileView variant="list"`, then the ledger (search + Everything/Money in/Money out).
  Expenses: `GapsCard tone="apricot"` beside "Waiting for you" (`PendingExpensesCard`/`EmailReceipts variant="waiting"`),
  then `ExpenseTabs` (Recurring / Sorting rules / Trips and mileage). Receipts: `ReceiptsGrid` filters All/Missing/Kept/
  Not needed (Over $50 dropped). Artist payouts: Owed now, Paid in year (from settlements), Net after payouts.
- **Tab counts** (`admin/pageCounts.ts`): a page part calls `setPageCount(page, part, n)`; Dashboard adds the sum to the
  page's tab, never on the open tab (its tiles show it).
- Bills to pay and Reports tabs stay after the mockup's five; tab and More styles stay app-wide (pills, "More").
- Styles: end of `stockroom/money.css` and `taxTop.css`. Hooks in BOOK_PARTS sit before the early return for adding.
- Not done yet: the Accountant desk (`BookkeeperDesk.tsx`) mockup, next change.

## Tax & Bookkeeping, one page (5 December 2026, plan https://claude.ai/artifact/SqzUAhBikAfSx8jfsgeLJi, PRs #1223, #1225)

- One menu item, Tax & Bookkeeping (`riso/nav.ts` `TAX_AND_BOOKS`), six tabs: Overview (`books`), Money in and out
  (`reconcile`), Expenses and receipts (`expenses`), Tax centre (`taxcenter`), Shares and royalties (`artists`, bookshops
  only) and Reports (`bkreports`). Old `bills` and `receipts` addresses open Expenses and receipts (`MOVED`).
- Overview opens with Needs you (`NeedsYou.tsx`, rows from pure `needsYouList.ts`): bills, bank lines, missing receipts,
  noted and possibly missing costs, category checks; one button per row, the rest in ⋯ (set aside, remind me, Ask my
  bookkeeper, Always file like this = a sorting rule from `taxRules.ts`). Tags filter, See all opens a Drawer with tick
  boxes (ask the bookkeeper or set aside several at once). Emailed receipts are rows too (Log cost opens Log expense filled in), and
  the board's buttons (See the sales, Add receipts, See artists) open their lists. The tabs carry no counts any more (never show a number twice).
- Every download lives in Reports (tax pack first, then Your records, stock value, card fees). The Tax centre's own
  Download summary is gone on this page; its figures are in the tax pack.
- One picker on every tab: `2026 · Whole year`, narrowed to Q1-Q4 (`MoneyPeriodMenu`, `useMoneyQuarter` in
  `YearSwitch.tsx`; pure `moneyPeriod.ts`). A period is `2026` or `2026-Q2`; `yearFigures`, `serviceLedgerRows`,
  `artistEarningsInYear` and `receiptsModel` take either. Picking another year opens it whole.
- Accountant desk = the same tabs read only. Overview shows "Questions for you" (the owner's Ask my bookkeeper rows),
  carried in the key-free copy as `questions` (`bookkeeper-copy.js`) and read back as `bookkeeperQuestions`.

## Sales tax setup in one place (5 December 2026, Sales tax + Tax centre plan step 1, https://claude.ai/artifact/DC5kwG4FpUaUnHiTg9yTPw)

- Settings › Sales tax (`taxes`, label renamed from Taxes) opens with `SalesTaxSummary.tsx`: the owner's answers, Set up
  sales tax / Change answers, and "Use the new rates" when `RATES_CHECKED` moved on. The questions are `SalesTaxSetup.tsx`
  (a Drawer; `SalesTaxInline` puts the same questions in the Get started tax step, `overview/SetupStepDrawer.tsx`).
- Answers live in `settings.taxes.setup` (`shared/salesTaxSetup.ts`): Canada asks registered, business number, filing
  frequency + period start, Regular/Quick Method, provincial registrations (BC/SK/MB/QC); the US asks collect, home state,
  permit states, each state's frequency + permit number. `applySalesTaxSetup` writes `rates` (`auto: true`) in the old
  shape, so checkout and `authoritativeTax` are unchanged; hand-made rates (no `auto`) stay and win, except that one
  saying the same as a made rate is replaced, and "Use the correct rates" (`replace`) replaces differing ones too.
  `gstRegistered` and `collect` follow `registered`. Running it twice changes nothing (tested).
- Canada makes a general rate per province plus group rates only where they differ (books 5, digital 5 in BC/SK/MB,
  kids clothing 5 in ON/NS/PE and BC/SK/MB, groceries 0). US: statewide rate per permit state only (Tax Foundation,
  1 July 2026, with mandatory local parts in CA/UT/VA); local rates are plan step 7.
- The old presets (`taxPresets.ts`) and registration question (`taxRegistration.ts`) were removed; their sources moved to
  the comment at the top of `salesTaxSetup.ts`.

## Shipping tax, "Why this tax?" and changed rates (5 December 2026, Sales tax plan step 2)

- `shared/taxShipping.ts`: `shippingTaxParts` taxes the shipping charge only for a shop with `settings.taxes.setup`
  registered: Canada always (shared over the item parts by their taxed `base`, so it follows the items' rates), the US
  only in `US_SHIPPING_TAXED`. `taxPartsByKind` parts now carry `base`. Server `authoritativeTax(…, shipping)` and the
  checkout (`shippingTax`, `taxShown`) use the same rule; pickup orders have no shipping tax.
- Orders keep `taxWhy` ([{ name, rate, place, covers, cents }]); Order detail › Payment summary shows "Why this tax?".
- Settings › Sales tax › rate ⋯ › Change rate: new rate plus a reason; the row loses `auto`, gets `reason`, and shows
  "Set by you" with the reason. `applySalesTaxSetup` never touches it.

## One switch everywhere (5 December 2026, Sales tax plan step 3)

- Invoices: `admin/stockroom/invoiceTax.ts` `invoiceTaxFor(settings, country, region)` gives the general rate for the
  person's place (shop's country when blank); `InvoiceEditor` fills the Tax box from it until the owner types, without
  marking the form changed. No setup, or not registered: the box hint says "You don't collect sales tax."
- Till and fairs: `inPersonTaxFrom(settings, own)` — the owner's own saved in-person tax wins; otherwise the home rate
  (`settings.location`) with tax included in the price (choice D). On returns since 1 January 2027: admin/2027-01-01-till-tax-on-returns.md. `TaxSeasonCard` shows "(from your Sales tax answers)".
- Memberships: `membershipActions({ shopTax })` (index.js passes `serviceTax`). Join and gift pages charge
  price + tax in ONE line (Square's subscription page reads only the first line), name ending "(includes sales tax)";
  the record keeps `plan.taxMinor` / `taxLines` (gifts: `taxMinor` / `taxLines`, and the gift's payment row counts it).
  `membershipInfo` answers `plusTax: true`, and the page shows Text & labels `membershipPlusTax` after "a month".
  Existing subscriptions are never repriced. Bookings, events and rentals already used `serviceTax` (and `chargeTax`).

## Returns, tax on costs, Quick Method, US states and the watches (5 December 2026, Sales tax plan steps 4 to 9)

- `admin/stockroom/salesTaxReturns.ts` (pure, tested): `returnPeriods` (monthly/quarterly/yearly from the setup's
  `periodStart` month; CRA due a month after, three for yearly; US states the 20th), `salesTaxReturns(input)` one return per
  office (`taxOffices`) and period since `periodStart || doneAt`. Tax is split by book name: `splitRateLine` ("GST + QST"
  → CRA 5/14.975, the rest Revenu Québec; "PST BC" all BC), `stateOfLine` ("Sales tax Texas" → TX).
- CRA Regular: 101 sales (all, before tax), 103 GST/HST charged, 106 tax paid on costs (`businessExpenses[].taxPaid` ×
  fxRate; Quebec keeps the GST part), 109. Quick Method (RC4058 tables `QUICK_RATES`, column by `homeProvince(settings)`,
  goods unless the shop sells services): 101 sales with tax in, 103 the remittance, 106 the 0% credit, 107 the 1% credit
  on the first $30,000 of the fiscal year.
- Saved in the Tax centre at `salesTaxReturns["<office>:<start>~<end>"]` (`withFiled` with confirmation and `carried`,
  `withPayment`, `withCorrected`, `withUnfiled`). A filed CRA return whose figures change later is carried into the next
  unfiled one (line 104 or 107) once; a province or state return asks for a correction instead.
- Watches: `smallSupplierWatch` (four quarters vs $30,000) for a CA shop not registered; `permitWatch` (US, states without
  a permit at 75% of `US_NEXUS_CENTS` or $100,000, this or last calendar year, from `customer.address`).
- UI: `TaxReturnsCard.tsx` card under the tiles on the Tax centre (replaces Past filings and Mark filed when shown);
  a shop that answered "not yet" sees only that card (watch + Set up sales tax) and its tax-season file (choice F).
  Log an expense shows "Sales tax on it" for registered Canadian shops. Fixture: `?page=stockroom/taxcenter&tax=ca|quick|us|notyet|none`.

## Tax pack, help and the control room (5 December 2026, Sales tax plan step 10)
- Reports › Your records › Sales tax returns (`TaxCenterPage.tsx` `exportReturns`, `salesTaxReturns.ts` `returnsCsv`): the
  last 24 periods of every office's returns that are due or past (upcoming ones left out), one row per return line with
  the return's due date, state, filing and payments on each row. Shown only for a registered shop once orders load.
- Help: article `file-sales-tax` (help/articles.js) with `where: "Tax & Bookkeeping › Tax centre"`. `helpAnswers.ts`
  `wherePage` maps `Tax & Bookkeeping › <tab>` to the stockroom page of that tab in the combined admin; the help tests read
  the `TAX_AND_BOOKS` menu item (a `const … = { label:` line) as a real menu name.
- Accountant: `BookkeeperDesk` draws `TaxCenterView` without `onTaxCenter`, so the Returns card is read only there (no
  I filed it / I paid it).
- Control room: a shop's Ready to sell part says the Sales tax answers in one line (`control-room/sellReady.js`
  `salesTaxWords`). Saved returns live in the stockroom's `taxCenter` and are not read by the control room.

## US local rates by address (5 December 2026, Sales tax plan step 2, finished)

- `services/tax-rates/build.mjs` (platform root) turns the 24 Streamlined states' rate and boundary files into
  `us/<ST>/rates.json` + one `us/<ST>/z/<zip>.json` per ZIP code, published at `lmb-platform-prod.web.app/tax-rates/` by
  the deploy (monthly schedule too). Compact rows: `z` [set, first?, last?], `p` [lo, hi, set, first?, last?], `a`
  street -> [lo, hi, parity, set, first?, last?]; 0/missing dates = in force / no end.
- `src/shared/usLocalTax.ts`: matching (street + house number, ZIP+4, ZIP, Census place, else highest), `localTaxPlace`
  (origin states inside the state use the shop's address), `ratesWithLocal` (raises only `auto` general US rates, keeps
  `bookName` so returns by state still work; `place` names the city for Why this tax?), `US_LOCAL_COVERED`, `US_NO_LOCAL`.
- `functions/usLocalRates.js`: fetches and caches the files, Census geocoder for split ZIP codes, California's CDTFA
  lookup; never throws (statewide rate on failure). `withLocalTax` in index.js feeds `authoritativeTax` from `priceOrder`;
  `serviceTax` uses the shop's address. Checkout asks `localTaxRate` (validateDiscountCode action, `LIMITS.localTax`) so the
  shown tax matches the charge. Tests run with `US_LOCAL_TAX=off` (vite.config.ts) unless they pass their own fetch.
- Not covered yet (statewide only, marked "state only" in Tax rates): states outside SST with local tax (TX, CO, AL, AZ,
  LA, NY, IL, MO, NM, SC, VA, ID, AK and others). Tennessee's single-article cap on local tax is not applied.

## Return payments, instalments and permit alerts (6 December 2026, Sales tax plan steps 4, 6 and 8, finished)

- Bank feed: `bankMatch.ts` `taxReturnFor` offers a filed return as the match for a bank line from 2 days before filing to
  120 after (money out equal to what's left, a smaller amount when the words name a tax office, money in equal to a
  refund). Kind `taxReturn` (also in `functions/bankFeed.js` `KINDS`); confirming calls `withPayment` then `decide`.
  Never in `sureMatches`.
- Instalments: `instalmentsFor` (yearly CRA filer whose last return was $3,000 or more: four quarters, each due the last
  day of the month after the quarter); the card's "I paid an instalment" records it as a payment on the open return.
- Quick Method: `capital: true` on an expense ("Big purchase I'll keep for years") is the only tax that comes back
  (`taxPaidOnCosts(..., bigOnly)`). `costsMissingTax` counts home-currency costs over $5 with no tax entered;
  `receiptPatch` fills `taxPaid` from a scanned receipt.
- Permit watch moved to `src/shared/usNexus.ts` (`permitWatch`, `nexusAmount`, `US_NEXUS_ORDERS`: order counts, "and"
  for NY and CT) so the server shares it. Needs you: `salesTaxNeeds` (returns due, late or filed-not-paid; states past
  their line), rows of kind `tax` with `ref.salesTax`, Open goes to the Tax centre, never set aside.
- Email: `functions/permitAlert.js` in the 8am digest, Mondays only (reads paid orders since 1 January last year with
  `select`), once a year per state (`systemStatus/permitAlerts.states`, saved after the send). Switch
  `shopAlerts.salesTaxPermit` (US shops, Settings › Notifications).
- Resale certificates (choice E): stockist fields `resaleNumber`, `resaleExpires` (`STORE_FIELDS`), shown for a US tax
  setup (or when one is already filled in). `invoiceTax.ts` `resaleCertificate` (none / valid / soon within 30 days /
  expired); the invoice editor leaves the rate empty for a stockist with a good one (`invoiceMake.ts` `stockistRecord`
  reads the raw store records, since the consignment summary drops these fields). Expired or soon ones are Needs you rows.
- Filing periods moved to `src/shared/returnPeriods.ts` (`returnPeriods`, `unfiledReturns`). The control room's copy is
  `control-room/taxReturns.js` (the server image has no shop code; its test checks both agree): a shop's record lists
  returns past due and not marked filed, and for US shops when the rate files were built (stale after 40 days).
- Help: `sales-tax-states` (US lines, permits, local rates, resale certificates) and `gst-hst-payments` (bank matching,
  instalments, Quick Method big purchases).
