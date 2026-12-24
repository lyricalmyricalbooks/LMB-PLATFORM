// Stockroom › Tax centre and Bookkeeping (mockup "Tax Centre + Bookkeeping", 12 November 2026), drawn by the admin itself.
// Tax centre is one page: sales tax for a period from the shop's orders (TaxTop.tsx), filings and the tax-season file.
// Bookkeeping has five tabs: Overview (figures, profit and loss, where the money goes, cash flow, reports), Transactions
// (payouts matched to sales, the ledger), Expenses (costs that may be missing, logging, pending, recurring, rules, trips),
// Receipts and Artist payouts (book shops). Both share one year (YearSwitch.tsx). Figures come from the stockroom's own
// rules (moneyReports.ts); the cards that save write the Tax centre record as before.
import { ArrowDownLeft, ArrowRightLeft, BadgeCheck, BookOpenText, CalendarDays, Car, Coins, HeartHandshake, Percent, Tags, TrendingUp, Truck, type LucideIcon } from "lucide-react";
import { useHandOver } from "../helper/handOver";
import type { ExpenseForm } from "./taxExpense";
import { useEffect, useMemo, useState } from "react";
import { fmt, fmtD } from "@stockroom/money.js";
import { downloadCsv } from "@stockroom/download.js";
import type { Delta } from "@stockroom/tax-ledger.js";

import { CardsAsSections, DataTable, Dialog, EmptyState, GhostButton, MetricCard, PageActions, PageHead, Pagination, PrimaryButton, SearchField, SecondaryButton, SectionCard, StatusBadge, TabPanel, Tabs } from "../riso/components";
import { dialogMark } from "../riso/dialogMark";
import { useShopSells, useShopWords } from "../shopWords";
import { hasPublisherTools, sellsBooks } from "../../../shared/shopSells";
import { getOrdersCached } from "../ordersCache";
import { TaxTop } from "./TaxTop";
import { SalesTaxReturnsCard } from "./TaxReturnsCard";
import { stockistRecord } from "./invoiceMake";
import { resaleCertificate } from "./invoiceTax";
import { homeProvince, permitWatch, returnsCsv, salesTaxNeeds, salesTaxReturns } from "./salesTaxReturns";
import { US_STATE_RATES, salesTaxSetupOf } from "../../../shared/salesTaxSetup";
import { usePublicSettings } from "./shopSettingsHook";
import { pickedTaxPeriod, taxPeriods, yearPeriods } from "./taxPeriods";
import { MoneyPeriodMenu, moneyYears, useMoneyQuarter, useMoneyYear } from "./YearSwitch";
import { narrowModel, periodKey } from "./moneyPeriod";
import { categorySummary } from "@stockroom/tax-ledger.js";
import { MoreMenu } from "../riso/calm";
import { Bars, Board, BoardTile, PartBar, Photo, PicName, RowPic } from "../riso/board";
import { usePhotoFinder, type PhotoFinder } from "../productPhotos";
import { costIcon } from "./costIcon";
import { InOutBars, MoneyKey } from "./MoneyBars";
import { BillsBoard } from "./BillsPage";
import { ReceiptsGrid, receiptsModel } from "./ReceiptsGrid";
import { EmailReceipts } from "./EmailReceipts";
import type { WaitingReceipt } from "./receiptInboxApi";
import { ArtistPayouts, artistRows } from "./ArtistPayouts";
import { setPageCount } from "../pageCounts";
import { sortedPending } from "./taxPending";
import { openMismatches } from "./taxGaps";
import { ReconcileView } from "./ReconcilePage";
import { BankFeed } from "./BankFeed";
import { yearFigures, yearReportCsv } from "./yearReport";
import type { NativePageProps } from "./nativePages";
import { RecordsGate } from "./RecordsGate";
import { loadMoneyRecords } from "./moneyRecords";
import { useRatedRecords } from "./taxRates";
import { LogExpenseCard, type Prefill } from "./LogExpense";
import { LogSeveralCard } from "./LogSeveral";
import { PendingExpensesCard } from "./PendingExpenses";
import { RecurringSubscriptionsCard } from "./RecurringSubscriptions";
import { SortingRulesCard } from "./SortingRules";
import { LedgerLineActions } from "./LedgerLineActions";
import { ReceiptsVaultCard } from "./ReceiptsVault";
import { TaxSeasonCard } from "./TaxSeasonCard";
import { StockValueCard } from "./StockValueCard";
import { ReportsView } from "./ReportsPage";
import { TripsCard, type TripRow } from "./TripsCard";
import { MileageCard } from "./MileageCard";
import { drivesCsv, mileageYear } from "./mileage";
import { buildStockists } from "./stockists";
import { isEditableLine } from "./taxLedger";
import type { SaveNote } from "./saveTaxCenter";
import { GapsCard } from "./GapsCard";
import { gapTitle } from "./needsYouList";
import { BookkeeperQuestions, NeedsYou } from "./NeedsYou";
import { openBills } from "./moneyDue";
import { confirmPrefill } from "./taxPending";
import { YearReportCard } from "./YearReportCard";
import { CardFeesCard } from "./CardFeesCard";
import { categoriesCsv, expensesModel, filterLedger, ledgerCsvFile, ledgerTotals, LEDGER_PAGE_SIZE, sourcesOf, taxCenterModel, type LedgerFilter } from "./moneyReports";
import { stockroomApi, type StockroomRecords } from "./stockroomData";
import "./stockroom.css";
import "./money.css";

const deltaText = (d: Delta, prev: string | null) => {
  if (!d || !prev) return null;
  if (d.kind === "new") return `New: nothing in ${prev}`;
  const pct = Math.abs(d.pct);
  // A huge jump from a tiny start ("▲ 26530%") says nothing; name it plainly instead.
  if (pct >= 1000) return d.dir === "up" ? `Up from very little in ${prev}` : `Down from much more in ${prev}`;
  const arrow = d.dir === "flat" ? "→" : d.dir === "up" ? "▲" : "▼";
  return `${arrow} ${pct >= 100 ? Math.round(pct) : pct.toFixed(pct < 10 ? 1 : 0)}% vs ${prev}`;
};

const STATUS_TONE = { active: "success", scheduled: "info", paused: "neutral", ended: "neutral", invalid: "danger" } as const;
const STATUS_WORD = { active: "Active", scheduled: "Scheduled", paused: "Paused", ended: "Ended", invalid: "Needs a date" } as const;

/**
 * The money pages (mockup, 12 November 2026): "tax" is the Tax centre, one page; "overview", "transactions",
 * "expenses", "receipts" and "artists" are Bookkeeping's tabs (riso/nav.ts). The older v4 parts stay for "all", which
 * draws everything on one page (the tests).
 */
export type TaxPart = "all" | "money" | "ledger" | "costs" | "salestax" | "rates" | "filings" | "yearend"
  | "tax" | "overview" | "transactions" | "expenses" | "receipts" | "artists" | "reports";
const BOOK_PARTS: TaxPart[] = ["overview", "transactions", "expenses", "receipts", "artists", "reports"];
const YEAR_PARTS: TaxPart[] = ["money", "ledger", "yearend"];

export function TaxCenterView({ records, now, onTaxCenter, onState, orders: givenOrders, part = "all", onOpen }: {
  records: StockroomRecords; part?: TaxPart; now?: Date; onOpen?: NativePageProps["onOpen"]; onTaxCenter?: (taxCenter: Record<string, unknown>) => void; onState?: (bookId: string, state: Record<string, unknown>) => void;
  /** The shop's orders (tests and the fixture pass them; otherwise read through the shared copy). */
  orders?: Record<string, any>[];
}) {
  const w = useShopWords();
  const sells = useShopSells();
  // Services shops file on the Quick Method's services rates.
  const servicesShop = ["hair", "wellness", "lessons", "fitness", "studio", "services"].includes(String(sells));
  const shopSettings = usePublicSettings();
  const sources = useMemo(() => sourcesOf(records), [records]);
  const nowMs = (now || new Date()).getTime();
  const periods = useMemo(() => taxPeriods(nowMs), [nowMs]);
  const [periodId, setPeriodId] = useState(periods[0].id);
  // The cards below follow the period's year; the pages without period pills pick a year of their own.
  const on = (p: TaxPart) => part === "all" || part === p;
  const thisYear = String((now || new Date()).getFullYear());
  const [yearPick, setYearPick] = useState(thisYear);
  // The Tax centre and Bookkeeping share one year, picked in the header (YearSwitch.tsx).
  const allRows = useMemo(() => taxCenterModel(sources, "all", now).rows, [sources, now]);
  const years = useMemo(() => moneyYears(allRows.map((r) => r.date), now), [allRows, now]);
  const [moneyYear, setMoneyYear] = useMoneyYear(years, now);
  const [quarter, setQuarter] = useMoneyQuarter();
  const onePage = part === "tax" || BOOK_PARTS.includes(part);
  const taxPeriodsShown = useMemo(() => (part === "tax" ? yearPeriods(moneyYear, nowMs) : periods), [part, moneyYear, nowMs, periods]);
  const period = taxPeriodsShown.find((p) => p.id === periodId) || taxPeriodsShown[0];
  const year = onePage ? moneyYear : YEAR_PARTS.includes(part) ? yearPick : period.start.slice(0, 4);
  const [loaded, setLoaded] = useState<Record<string, any>[] | "loading" | "failed">(givenOrders || "loading");
  useEffect(() => {
    if (givenOrders) { setLoaded(givenOrders); return; }
    let alive = true;
    getOrdersCached().then((o) => { if (alive) setLoaded(o); }).catch(() => { if (alive) setLoaded("failed"); });
    return () => { alive = false; };
  }, [givenOrders]);
  const [filter, setFilter] = useState<LedgerFilter>({ type: "all", query: "" });
  const [ledgerNote, setLedgerNote] = useState<SaveNote | null>(null);
  const [page, setPage] = useState(1);
  const [confirming, setConfirming] = useState<Prefill | null>(null);
  // v4 Costs to log: "Log an expense" in the header opens the New expense page (so does Confirm on a waiting cost).
  const [adding, setAdding] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  // An expense the helper filled in: the owner checks it and logs it.
  const [filled, setFilled] = useState<Partial<ExpenseForm> | null>(null);
  useHandOver<Partial<ExpenseForm>>("expense", (form) => { setFilled(form); setConfirming(null); setPhotoFile(null); setEmailReceipt(null); setAdding(true); });
  const [billOpen, setBillOpen] = useState(false);
  // Receipts by email (beta): the emailed receipt being checked on the Log expense page.
  const [emailReceipt, setEmailReceipt] = useState<WaitingReceipt | null>(null);
  const ownPage = (part === "costs" || BOOK_PARTS.includes(part)) && !!onTaxCenter;
  // Tax & Bookkeeping (plan v3): the whole year, or one quarter of it when the owner narrows the picker.
  const span = onePage ? periodKey(year, quarter) : year;
  const model = useMemo(() => narrowModel(taxCenterModel(sources, year, now), span, categorySummary), [sources, year, span, now]);
  const cur = model.baseCurrency;
  const money = (n: number) => fmt(n, cur);
  const stockistNames = useMemo(() => { try { return buildStockists(records).stockists.map((k) => k.name).filter(Boolean); } catch { return []; } }, [records]);
  const tcRec = records.taxCenter as Record<string, any> | null;
  const drivesYear = useMemo(() => mileageYear(tcRec, year, cur), [tcRec, year, cur]);
  const shown = useMemo(() => filterLedger(model.rows, filter), [model.rows, filter]);
  const totals = ledgerTotals(shown);
  const pageCount = Math.max(1, Math.ceil(shown.length / LEDGER_PAGE_SIZE));
  const at = Math.min(page, pageCount);
  const slice = shown.slice((at - 1) * LEDGER_PAGE_SIZE, at * LEDGER_PAGE_SIZE);
  const s = model.summary;
  const [categoryName, setCategory] = useState<string | null>(null);
  const openCategory = categoryName ? model.categories.list.find((c) => c.name === categoryName) : undefined;
  const download = () => { const file = ledgerCsvFile(shown, cur, now); downloadCsv(file.text, file.name); };

  const receiptCounts = receiptsModel(expensesModel(records).lines, span);
  const [several, setSeveral] = useState(false);
  const [noteAsk, setNoteAsk] = useState(0);
  const [showNeed, setShowNeed] = useState<{ kind: "receipt"; n: number } | undefined>(undefined);
  const pendingCount = sortedPending(tcRec, new Date(nowMs).toLocaleDateString("en-CA")).length;
  const owing = useMemo(() => artistRows(records).filter((r) => r.direction === "to-artist"), [records]);
  const owedWords = owing.length ? `${[...new Set(owing.map((r) => r.currency))].map((c) => fmt(owing.filter((r) => r.currency === c).reduce((t, r) => t + r.owed, 0), c)).join(" + ")} still owed` : "Everyone is paid";
  // The tabs' counts (mockup, 5 December 2026): costs to check and notes waiting, receipts missing. Not on the desk.
  useEffect(() => {
    if (!onTaxCenter) return;
    // Needs you on the Overview counts these now, so the tabs carry no second count of the same things.
    setPageCount("stockroom/expenses", "gaps", 0); setPageCount("stockroom/expenses", "pending", 0);
    setPageCount("stockroom/receipts", "missing", 0);
  }, [onTaxCenter]);

  if (ownPage && (adding || confirming)) {
    const done = () => { setAdding(false); setConfirming(null); setPhotoFile(null); setEmailReceipt(null); setFilled(null); };
    return (
      <div className="rp-money">
        <PageHead title={emailReceipt ? "Check this receipt" : "Log an expense"} description={emailReceipt ? "Read from your email. Nothing is added until you say so." : "Money that went out of the business"} back={{ label: part === "costs" ? "Costs to log" : part === "receipts" ? "Receipts" : "Bookkeeping", onClick: done }} />
        <LogExpenseCard page taxCenter={records.taxCenter} prefill={confirming} filled={filled} onCancel={done} photoFile={photoFile} emailReceipt={emailReceipt}
          onSaved={(taxCenter) => { onTaxCenter!(taxCenter); done(); }} />
      </div>
    );
  }

  const categoryDialog = openCategory ? (
        <Dialog open onClose={() => setCategory(null)} title={openCategory.name} mark={dialogMark("expense")}>
          <p className="rp-money-note">{openCategory.count} {openCategory.count === 1 ? "entry" : "entries"}, {money(openCategory.spent)} spent, {money(openCategory.total)} you can deduct.</p>
          <DataTable stackOnPhone caption={`Entries in ${openCategory.name}`} rowKey={(r) => `${r.sourceType}:${r.sourceId || ""}:${r.itemId}:${r.date}:${r.desc}`}
            rows={[...openCategory.items].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))}
            columns={[
              { key: "d", header: "Date", render: (r) => <span style={{ whiteSpace: "nowrap" }}>{fmtD(r.date)}</span> },
              { key: "e", header: "Description", lead: true, render: (r) => r.desc },
              { key: "b", header: cur, numeric: true, render: (r) => fmt(Number(r.baseAmount || 0), cur) },
            ]} />
        </Dialog>
  ) : null;
  // Calmer admin: the year is one small menu beside the page's buttons, as on the Tax centre's Period menu.
  const yearMenu = <MoneyPeriodMenu years={years} year={moneyYear} quarter={quarter}
    onYear={(y) => { setMoneyYear(y); setPage(1); }} onQuarter={(q) => { setQuarter(q); setPage(1); }} />;
  const taxInput = { books: records.books as Record<string, any>[], states: records.states as Record<string, Record<string, any>>, taxCenter: records.taxCenter as Record<string, any> | null, fxRateCache: sources.fxRateCache, serviceSales: records.serviceSales };
  const rateNote = model.notes.missing > 0
    ? <p className="rp-money-note" role="status">{model.notes.missing} {model.notes.missing === 1 ? "line has" : "lines have"} no exchange rate yet and {model.notes.missing === 1 ? "is" : "are"} counted at 1 to 1, so these totals may be off. Rates fill in by themselves while you're online.</p>
    : null;

  if (part === "tax") {
    const picked = pickedTaxPeriod(moneyYear, quarter, nowMs);
    const returnsCard = <SalesTaxReturnsCard settings={shopSettings} orders={shopSettings ? loaded : "loading"} ledgerRows={allRows} states={records.states as Record<string, Record<string, any>>}
      taxCenter={records.taxCenter as Record<string, any> | null} currency={cur} now={nowMs} services={servicesShop} onTaxCenter={onTaxCenter} />;
    const seasonCard = <TaxSeasonCard input={taxInput} year={year} onSaved={onTaxCenter} receipts={{ counted: receiptCounts.countedCount, missing: receiptCounts.needsCount }}
      onFixReceipts={onOpen ? () => onOpen("receipts") : undefined} />;
    // Choice F of the Sales tax plan: a shop that answered "not yet" sees only the watch, the button and its tax-season file.
    if (shopSettings?.taxes?.setup && shopSettings.taxes.setup.registered === false) {
      return <div className="rp-money"><PageActions>{yearMenu}</PageActions>{returnsCard}{seasonCard}</div>;
    }
    return (
      <div className="rp-money">
        <TaxTop part="page" periodMenu={yearMenu} periods={[picked]} period={picked} onPeriod={() => {}} orders={loaded}
          ledgerRows={allRows} states={records.states as Record<string, Record<string, any>>} taxCenter={records.taxCenter as Record<string, any> | null}
          currency={cur} now={nowMs} onTaxCenter={onTaxCenter}
          returnsCard={returnsCard}
          seasonCard={seasonCard} />
      </div>
    );
  }

  if (BOOK_PARTS.includes(part)) {
    const exportAll = () => { const file = ledgerCsvFile(model.rows, cur, now); downloadCsv(file.text, file.name); };
    // Reports › Sales tax returns (plan step 10): the last two years of returns, for a registered shop once orders load.
    const taxSetup = shopSettings?.taxes?.setup;
    const exportReturns = taxSetup?.registered && Array.isArray(loaded) ? () => {
      const all = salesTaxReturns({ setup: taxSetup, home: homeProvince(shopSettings), services: servicesShop,
        orders: loaded as Record<string, any>[], ledgerRows: allRows, states: records.states as Record<string, Record<string, any>>,
        taxCenter: records.taxCenter as Record<string, any> | null, currency: cur, now: nowMs }, 24).filter((r) => r.state !== "upcoming");
      downloadCsv(returnsCsv(all), `Sales_tax_returns_${new Date(nowMs).toISOString().slice(0, 10)}.csv`);
    } : null;
    const ledgerCard = (
      <LedgerCard books={records.books as Record<string, any>[]} rows={slice} shown={shown} filter={filter} onFilter={(f) => { setFilter(f); setPage(1); }} onDownload={download}
        note={ledgerNote} onNote={setLedgerNote} taxCenter={records.taxCenter} onTaxCenter={onTaxCenter} cur={cur} money={money}
        totals={totals} page={at} pageCount={pageCount} onPage={setPage} />
    );
    const publisher = hasPublisherTools(sells) || s.artistPayouts !== 0;
    const today = new Date(nowMs).toLocaleDateString("en-CA");
    // Sales tax returns due or unpaid, and states past their limit (plan step 8), once orders have loaded.
    function salesTaxRows() {
      const setup = salesTaxSetupOf(shopSettings);
      if (!Array.isArray(loaded) || !shopSettings) return [];
      const orders = loaded as Record<string, any>[];
      const cents = (c: number) => money(c / 100);
      const returns = setup?.registered ? salesTaxReturns({ setup, home: homeProvince(shopSettings), services: servicesShop, orders, ledgerRows: allRows,
        states: records.states as Record<string, Record<string, any>>, taxCenter: records.taxCenter as Record<string, any> | null, currency: cur, now: nowMs }) : [];
      const watch = setup?.country === "US" || (!setup && cur === "USD") ? permitWatch(orders, setup, nowMs, (code) => US_STATE_RATES[code] === 0) : [];
      // Stockists' resale certificates that expired or expire within a month (choice E).
      const resale = stockistNames.flatMap((name: string) => {
        const c = resaleCertificate(stockistRecord(records, name), today);
        if (c.state !== "expired" && c.state !== "soon") return [];
        const when = new Date(`${c.expires}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
        return [{ id: `resale:${name}`, title: `${name}: resale certificate ${c.state === "expired" ? "expired" : "expires soon"}`,
          detail: `${c.state === "expired" ? "Expired" : "Expires"} ${when} · ask them for a new one`, amount: null }];
      });
      return [...salesTaxNeeds(returns, watch, cents), ...resale];
    }
    const needsInput = {
      receipts: receiptCounts.inYear.filter((l) => l.receipt === "missing"), gaps: model.gaps.gaps.map((g) => ({ ...g, title: gapTitle(g.title, sellsBooks(sells)) })),
      checks: openMismatches({ books: sources.books, states: sources.states, taxCenter: tcRec }, today).open,
      noted: sortedPending(tcRec, today), bills: openBills(records, today), currency: cur,
      salesTax: salesTaxRows(),
    };
    const salesCount = model.rows.filter((r) => r.isIncome && !r.voided).length;
    return (
      <div className="rp-money" data-one-job={billOpen ? "" : undefined}>
        {!billOpen && <PageActions>
          {yearMenu}
          {onTaxCenter ? <>
            <MoreMenu actions={[
              model.rows.length > 0 && { label: "Export for accountant", onSelect: exportAll },
              { label: "Log several at once", onSelect: () => setSeveral(true) },
              { label: "Note a cost to come", onSelect: () => { setNoteAsk((n) => n + 1); if (part !== "expenses") onOpen?.("expenses"); } },
            ]} />
            <PrimaryButton onClick={() => setAdding(true)}>Log expense</PrimaryButton>
          </> : <PrimaryButton onClick={exportAll} disabled={!model.rows.length}>Download the ledger</PrimaryButton>}
        </PageActions>}
        {part === "overview" && <>
          {/* Tax & Bookkeeping (plan v3): everything that waits for the owner, then how the year is going. */}
          {!onTaxCenter ? <BookkeeperQuestions taxCenter={tcRec} /> : <NeedsYou show={showNeed} onEmailed={(r) => { setEmailReceipt(r); setAdding(true); }} input={needsInput} taxCenter={tcRec} today={today} onSaved={onTaxCenter}
            onOpen={onOpen ? (pg) => onOpen(pg) : undefined} onLogCost={() => setAdding(true)}
            onConfirmNoted={(item) => setConfirming({ noteId: item.id, form: confirmPrefill(item, today) })} />}
          {rateNote}
          <BookOverview model={model} year={quarter ? `${quarter} ${year}` : year} money={money} figures={yearFigures(taxInput, span)} publisher={publisher}
            owed={owedWords} onCategory={setCategory} w={w}
            onFigure={onOpen ? (which) => {
              if (which === "expenses" && onTaxCenter && receiptCounts.needsCount) setShowNeed((v) => ({ kind: "receipt", n: (v?.n || 0) + 1 }));
              else onOpen(which === "revenue" ? "reconcile" : which === "artists" ? "artists" : "expenses");
            } : undefined} />
          <SectionCard title="Cash flow" collapsible={false}
            actions={<MoneyKey parts={[{ look: "in", text: `Money in ${money(s.sales)}` }, { look: "out", text: `Money out ${money(s.expenses)}` }]} />}>
            <InOutBars buckets={model.buckets} cur={cur} />
            <p className="rp-money-note">{model.rows.length} {model.rows.length === 1 ? "entry" : "entries"} · average sale {salesCount ? money(s.sales / salesCount) : "-"}{publisher ? ` · ${w("net after artist payouts")} ${money(s.netAfterPayouts)}` : ""}</p>
          </SectionCard>
        </>}
        {part === "transactions" && <>
          {/* Mockup (5 December 2026): the bank's lines to review beside the payouts matched to sales, then the ledger. */}
          <div className="rp-bk-pair" data-wide-first="bank">
            <BankFeed variant="review" orders={Array.isArray(loaded) ? loaded : []} taxCenter={records.taxCenter as Record<string, any> | null} onTaxCenter={onTaxCenter} />
            <ReconcileView variant="list" orders={loaded} />
          </div>
          {rateNote}
          {ledgerCard}
        </>}
        {part === "expenses" && <>
          {/* Tax & Bookkeeping (5 December 2026): receipts live here too, so the drop zone and every receipt come first. */}
          <ReceiptsGrid records={records} year={span} onSaved={onTaxCenter}
            onPhoto={onTaxCenter ? (file) => { setPhotoFile(file); setAdding(true); } : undefined} />
          {/* Mockup (5 December 2026): what may be missing beside what waits for you, then one card with three tabs. */}
          <div className="rp-bk-pair" data-wide-first="">
            <GapsCard gaps={model.gaps.gaps} hidden={model.gaps.hidden} books={sources.books} states={sources.states} tone="apricot"
              taxCenter={records.taxCenter as Record<string, any> | null} today={new Date(nowMs).toLocaleDateString("en-CA")} money={money} onSaved={onTaxCenter}
              onAdd={onTaxCenter ? () => setAdding(true) : undefined} />
            <SectionCard title="Waiting for you" collapsible={false}>
              <div className="rp-wait-list" role="list">
                {onTaxCenter && <PendingExpensesCard variant="waiting" noteRequest={noteAsk} taxCenter={records.taxCenter} onSaved={onTaxCenter} onConfirm={setConfirming} />}
                <EmailReceipts variant="waiting" baseCurrency={cur} onReview={onTaxCenter ? (r) => { setEmailReceipt(r); setAdding(true); } : undefined} />
              </div>
              {pendingCount === 0 && <p className="rp-wait-empty">Costs you note for later and receipts you email in wait here.</p>}
            </SectionCard>
          </div>
          <ExpenseTabs model={model} records={records} tcRec={tcRec} year={year} cur={cur} money={money} now={now} stockistNames={stockistNames} onTaxCenter={onTaxCenter} onBillOpen={setBillOpen} />
        </>}
        {part === "receipts" && <ReceiptsGrid records={records} year={span} onSaved={onTaxCenter}
          onPhoto={onTaxCenter ? (file) => { setPhotoFile(file); setAdding(true); } : undefined} />}
        {part === "reports" && <>
          {/* Tax & Bookkeeping (5 December 2026): every download lives here. */}
          <ReportsView records={records} orders={loaded} embedded>
          <SectionCard title="Your records" description={`Spreadsheets for ${year}.`} collapsible={false}>
            <ul className="rp-bk-reports">
              <li><RowPic icon={TrendingUp} tone="mint" /><div><strong>Profit and loss</strong><span>Sales, cost of goods, expenses and profit for {year}.</span></div>
                <SecondaryButton size="sm" onClick={() => { const f = yearReportCsv(taxInput, year); downloadCsv(f.text, f.name); }}>Spreadsheet</SecondaryButton></li>
              <li><RowPic icon={BookOpenText} tone="sky" /><div><strong>General ledger</strong><span>Every sale and cost in {year}.</span></div>
                <SecondaryButton size="sm" onClick={exportAll} disabled={!model.rows.length}>Spreadsheet</SecondaryButton></li>
              {exportReturns && <li><RowPic icon={Percent} tone="apricot" /><div><strong>Sales tax returns</strong><span>Every return with its lines, due dates, filings and payments.</span></div>
                <SecondaryButton size="sm" onClick={exportReturns}>Spreadsheet</SecondaryButton></li>}
              <li><RowPic icon={Tags} tone="lilac" /><div><strong>Expense by category</strong><span>Spent and deductible, by category.</span></div>
                <SecondaryButton size="sm" disabled={!model.categories.list.length} onClick={() => downloadCsv(categoriesCsv(model.categories.list), `Expenses_by_category_${year}.csv`)}>Spreadsheet</SecondaryButton></li>
              <li><RowPic icon={Car} tone="apricot" /><div><strong>Drive log</strong><span>Every business drive in {year}, with the mileage deduction ({money(drivesYear.deduction)}).</span></div>
                <SecondaryButton size="sm" disabled={!drivesYear.drives.length} onClick={() => { const f = drivesCsv(drivesYear.drives, year, cur); downloadCsv(f.text, f.name); }}>Spreadsheet</SecondaryButton></li>
            </ul>
          </SectionCard>
          </ReportsView>
          {/* Year-end: the stock's worth and the card fees to log (kept from before the mockup, below its cards). */}
          <StockValueCard books={records.books as Record<string, any>[]} states={records.states as Record<string, Record<string, any>>} taxCenter={records.taxCenter as Record<string, any> | null}
            fxRateCache={sources.fxRateCache} onTaxCenter={onTaxCenter} onState={onState} />
          {Array.isArray(loaded) && <CardFeesCard orders={loaded} year={year} taxCenter={records.taxCenter as Record<string, any> | null} onSaved={onTaxCenter} />}
        </>}
        {part === "artists" && <ArtistPayouts records={records} year={year} profit={s.netAfterPayouts} onOpenBook={onOpen ? (bookId) => onOpen("dashboard", { bookId }) : undefined} />}
        {onTaxCenter && <Dialog open={several} onClose={() => setSeveral(false)} title="Log several at once" description="One expense per line: date, what it was, amount. Paste from a spreadsheet works too." size="lg">
          <LogSeveralCard bare taxCenter={records.taxCenter} onSaved={onTaxCenter} />
        </Dialog>}
        {categoryDialog}
      </div>
    );
  }

  return (
    <div className="rp-money">
      {ownPage && <PageActions><PrimaryButton onClick={() => setAdding(true)}>Log an expense</PrimaryButton></PageActions>}
      {(part === "all" || part === "salestax" || part === "rates" || part === "filings") && <TaxTop part={part === "all" ? "all" : part}
        periods={periods} period={period} onPeriod={(id) => { setPeriodId(id); setPage(1); }} orders={loaded}
        ledgerRows={allRows} states={records.states as Record<string, Record<string, any>>} taxCenter={records.taxCenter as Record<string, any> | null}
        currency={cur} now={nowMs} onTaxCenter={onTaxCenter} />}
      {YEAR_PARTS.includes(part) && <div className="rp-tax-period">
        <span className="rp-tax-period-label">Year</span>
        <Tabs label="Year" idPrefix="tax-year-" value={yearPick} onChange={(y) => { setYearPick(y); setPage(1); }}
          tabs={[thisYear, String(Number(thisYear) - 1)].map((y) => ({ id: y, label: y }))} />
      </div>}
      {(on("money") || on("ledger")) && model.notes.missing > 0 && <p className="rp-money-note" role="status">{model.notes.missing} {model.notes.missing === 1 ? "line has" : "lines have"} no exchange rate yet and {model.notes.missing === 1 ? "is" : "are"} counted at 1 to 1, so these totals may be off. Rates fill in by themselves while you're online.</p>}
      {(on("money") || on("ledger")) && !model.notes.missing && model.notes.estimated > 0 && <p className="rp-money-note" role="status">{model.notes.estimated} foreign-currency {model.notes.estimated === 1 ? "line is" : "lines are"} shown at the last saved exchange rate, not the rate of its own day. Day rates fill in by themselves while you're online.</p>}

      {on("money") && <>
      <SectionCard title={`Money in and out, ${year}`} description="From your stockroom records: every sale, cost and payout." flush>
        <div className="rp-grid-metrics rp-money-pad">
          <MetricCard label="Money in" value={money(s.sales)} footer={deltaText(s.deltas?.sales ?? null, s.prevYear)} />
          <MetricCard label="Money out" value={money(s.expenses)} footer={deltaText(s.deltas?.expenses ?? null, s.prevYear)} />
          <MetricCard label="Net" value={money(s.net)} footer={deltaText(s.deltas?.net ?? null, s.prevYear)} tone={s.net < 0 ? "danger" : undefined} />
          {(hasPublisherTools(sells) || s.artistPayouts !== 0) && <MetricCard label={w("Artist payouts")} value={money(s.artistPayouts)} footer={`Net after: ${money(s.netAfterPayouts)}`} />}
        </div>
      </SectionCard>

      <SectionCard title="Cash flow" description={`Money in and out, month by month in ${year}.`}>
        <MoneyKey parts={[{ look: "in", text: "Money in" }, { look: "out", text: "Money out" }]} />
        <InOutBars buckets={model.buckets} cur={cur} />
      </SectionCard>

      </>}

      {on("costs") && <>
      {onTaxCenter && !ownPage && <LogExpenseCard taxCenter={records.taxCenter} onSaved={onTaxCenter} prefill={confirming} onPrefillDone={() => setConfirming(null)} />}
      {onTaxCenter && <LogSeveralCard taxCenter={records.taxCenter} onSaved={onTaxCenter} />}
      {onTaxCenter && <PendingExpensesCard taxCenter={records.taxCenter} onSaved={onTaxCenter} onConfirm={setConfirming} />}
      {onTaxCenter && <RecurringSubscriptionsCard taxCenter={records.taxCenter} onSaved={onTaxCenter} now={now} />}
      {onTaxCenter && <SortingRulesCard taxCenter={records.taxCenter} onSaved={onTaxCenter} />}
      </>}

      {on("money") && <>
      <SectionCard title={`By month in ${year}`} flush>
        <DataTable stackOnPhone caption="Money in and out by period" rowKey={(b) => b.key}
          rows={model.buckets}
          empty={<EmptyState inline title="Nothing recorded yet" />}
          columns={[
            { key: "p", header: "Period", lead: true, render: (b) => b.label },
            { key: "i", header: "In", numeric: true, render: (b) => money(b.income) },
            { key: "o", header: "Out", numeric: true, render: (b) => money(b.expense) },
            { key: "n", header: "Net", numeric: true, render: (b) => money(b.income - b.expense) },
          ]} />
      </SectionCard>

      <SectionCard title="Where the money went" description="What you can deduct, by category." flush>
        <DataTable stackOnPhone caption="Spending by category" rowKey={(c) => c.name} rows={model.categories.list}
          empty={<EmptyState inline title="No expenses in this period" />}
          columns={[
            { key: "c", header: "Category", lead: true, render: (c) => <GhostButton size="sm" onClick={() => setCategory(c.name)}>{c.name}</GhostButton> },
            { key: "n", header: "Entries", numeric: true, render: (c) => c.count },
            { key: "s", header: "Spent", phone: "end", numeric: true, render: (c) => money(c.spent) },
            { key: "d", header: "Deductible", numeric: true, render: (c) => <>{money(c.total)}{c.rate < 1 && <span className="rp-money-sub"> {Math.round(c.rate * 100)}% allowed</span>}</> },
          ]} />
      </SectionCard>

      {categoryDialog}

      </>}

      {on("costs") && <>
      <TripsCard trips={model.trips as TripRow[]} taxCenter={records.taxCenter as Record<string, any> | null} money={money} baseCurrency={cur} onSaved={onTaxCenter} />
      <MileageCard taxCenter={tcRec} year={year} money={money} baseCurrency={cur} stockists={stockistNames} onSaved={onTaxCenter} />

      {!onTaxCenter && (
      <SectionCard title="Standing costs" description={model.recurring.length ? `About ${money(model.recurringSummary.monthlyBase)} a month, ${money(model.recurringSummary.annualBase)} a year.` : undefined} flush>
        <DataTable stackOnPhone caption="Standing costs" rowKey={(r) => r.id} rows={model.recurring}
          empty={<EmptyState inline title="No standing costs tracked" description="Hosting, software or rent that repeats shows up here." />}
          columns={[
            { key: "d", header: "Cost", lead: true, render: (r) => <>{r.desc}{(r.vendor || r.cat) && <span className="rp-money-sub"> {[r.vendor, r.cat].filter(Boolean).join(" · ")}</span>}</> },
            { key: "a", header: "Amount", numeric: true, render: (r) => `${fmt(r.amount, r.currency)} ${r.every.toLowerCase()}` },
            { key: "s", header: "Status", render: (r) => <StatusBadge tone={STATUS_TONE[r.status as keyof typeof STATUS_TONE]}>{STATUS_WORD[r.status as keyof typeof STATUS_WORD]}</StatusBadge> },
            { key: "x", header: "Next charge", phone: "label", render: (r) => r.next || "-" },
          ]} />
      </SectionCard>
      )}

      <GapsCard gaps={model.gaps.gaps} hidden={model.gaps.hidden} books={sources.books} states={sources.states}
        taxCenter={records.taxCenter as Record<string, any> | null} today={new Date(nowMs).toLocaleDateString("en-CA")} money={money} onSaved={onTaxCenter} />

      </>}

      {on("ledger") && <LedgerCard books={records.books as Record<string, any>[]} rows={slice} shown={shown} filter={filter} onFilter={(f) => { setFilter(f); setPage(1); }} onDownload={download}
        note={ledgerNote} onNote={setLedgerNote} taxCenter={records.taxCenter} onTaxCenter={onTaxCenter} cur={cur} money={money}
        totals={totals} page={at} pageCount={pageCount} onPage={setPage} />}

      {on("yearend") && <>
      <StockValueCard books={records.books as Record<string, any>[]} states={records.states as Record<string, Record<string, any>>} taxCenter={records.taxCenter as Record<string, any> | null}
        fxRateCache={sources.fxRateCache} onTaxCenter={onTaxCenter} onState={onState} />
      {Array.isArray(loaded) && <CardFeesCard orders={loaded} year={year} taxCenter={records.taxCenter as Record<string, any> | null} onSaved={onTaxCenter} />}
      <YearReportCard input={{ books: records.books as Record<string, any>[], states: records.states as Record<string, Record<string, any>>, taxCenter: records.taxCenter as Record<string, any> | null, fxRateCache: sources.fxRateCache }} year={year} money={money} />
      <TaxSeasonCard input={{ books: records.books as Record<string, any>[], states: records.states as Record<string, Record<string, any>>, taxCenter: records.taxCenter as Record<string, any> | null, fxRateCache: sources.fxRateCache }}
        year={year} onSaved={onTaxCenter} />
      </>}
      {on("costs") && <ReceiptsVaultCard rows={model.rows} money={money} onSaved={onTaxCenter} taxCenter={records.taxCenter as Record<string, unknown> | null} />}
    </div>
  );
}

/** Money in that isn't a product: a booking, its tip, a gift or a membership. */
const INCOME_PIC: Record<string, { icon: LucideIcon; tone: "lilac" | "mint" | "sky" }> = {
  booking: { icon: CalendarDays, tone: "lilac" }, bookingTip: { icon: Coins, tone: "mint" }, gift: { icon: HeartHandshake, tone: "mint" }, membership: { icon: BadgeCheck, tone: "sky" }, shippingIncome: { icon: Truck, tone: "sky" },
};
/** The lines that are about one product, which their `sourceId` names. */
const PRODUCT_LINES = new Set(["sale", "bookExpense"]);

/** What a ledger line is about: the product it sold, or its kind of cost as an icon. */
function LedgerPic({ row, title, photoOf }: { row: Record<string, any>; title: string; photoOf: PhotoFinder }) {
  if (row.type === "Transfer") return <RowPic icon={ArrowRightLeft} tone="sky" />;
  if (title) return <Photo src={photoOf({ id: row.sourceId, title })} name={title} size={40} />;
  return row.isIncome ? <RowPic {...(INCOME_PIC[String(row.sourceType)] || { icon: ArrowDownLeft, tone: "mint" })} /> : <RowPic icon={costIcon(`${row.cat || ""} ${row.type || ""}`)} tone="apricot" />;
}

/** Expense by category as a spreadsheet (Reports and exports). */

/** Bookkeeping › Overview's top: what the year left you, what came in and went out, the profit and loss for the year and where the money goes. */
function BookOverview({ model, year, money, figures: f, publisher, owed, onCategory, w, onFigure }: {
  model: ReturnType<typeof taxCenterModel>; year: string; money: (n: number) => string; figures: ReturnType<typeof yearFigures>;
  publisher: boolean; owed: string; onCategory: (name: string) => void; w: (s: string) => string;
  /** Tax & Bookkeeping (plan v3): each figure opens the list behind it. */ onFigure?: (which: "revenue" | "expenses" | "artists") => void;
}) {
  const s = model.summary;
  const services = f.services;
  const list = [...model.categories.list].sort((a, b) => b.spent - a.spent).slice(0, 7);
  // Money in for each month of the period, the cash flow's own figures. One month alone says nothing.
  const best = Math.max(0, ...model.buckets.map((b) => b.income));
  const cameIn = model.buckets.filter((b) => b.income > 0).length > 1
    ? model.buckets.map((b, i, all) => ({ key: b.key, value: b.income, axis: i === 0 || i === all.length - 1 ? b.label : "", tip: `${b.label}: ${money(b.income)} in`, strong: b.income === best })) : [];
  const most = Math.max(1, ...list.map((c) => c.spent));
  // The same figures as the profit and loss below, so the page never shows two answers.
  const spent = f.cogs + f.opex;
  const share = f.revenue > 0 ? Math.round((f.profit / f.revenue) * 100) : null;
  const parts = [
    { key: "kept", name: "Yours to keep", value: Math.max(0, f.profit), look: "ink" as const },
    { key: "costs", name: "Costs", value: Math.max(0, spent), look: "soft" as const },
    { key: "shares", name: w("Artist shares"), value: Math.max(0, f.shares), look: "accent" as const },
  ].filter((p) => p.value > 0);
  return (
    <>
      <Board stack label={`How ${year} is going`}>
        <BoardTile title="Net profit" aside={year} tone={f.profit < 0 ? "apricot" : "mint"}>
          <p className="rp-btile-big">{money(f.profit)}</p>
          <p className="rp-btile-line">{share === null ? "No sales yet." : share < 0 ? "Costs are higher than sales so far." : `You keep ${share}% of what you sold.`}</p>
          {f.revenue > 0 && f.profit >= 0 && parts.length > 0 && <div className="rp-bk-split">
            <PartBar tall parts={parts} />
            {parts.length > 1 && <dl className="rp-bk-parts">{parts.map((p) => <div key={p.key}><dt><i data-look={p.look} aria-hidden="true" />{p.name}</dt><dd>{money(p.value)}</dd></div>)}</dl>}
          </div>}
          {publisher && <div className="rp-btile-foot rp-bk-artists">
            <span>{w("Paid to artists")} <strong>{money(s.artistPayouts)}</strong> · {owed}</span>
            {onFigure && <SecondaryButton size="sm" onClick={() => onFigure("artists")}>{w("See artists")}</SecondaryButton>}
          </div>}
        </BoardTile>
        <BoardTile title="Revenue" art={cameIn.length ? undefined : "coins"} phone>
          <p className="rp-btile-big" data-size="money">{money(f.revenue)}</p>
          {cameIn.length > 0 && <Bars ends label="Money in, month by month" bars={cameIn} />}
          {deltaText(s.deltas?.sales ?? null, s.prevYear) && <p className="rp-btile-note">{deltaText(s.deltas?.sales ?? null, s.prevYear)}</p>}
          {onFigure && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => onFigure("revenue")}>See the sales</SecondaryButton></div>}
        </BoardTile>
        <BoardTile title="Expenses" chart="apricot" art="receipt" tone={f.missingReceiptsCount ? "apricot" : undefined} phone>
          <p className="rp-btile-big" data-size="money">{money(f.opex)}</p>
          {f.missingReceiptsCount > 0 && <p className="rp-btile-note">{f.missingReceiptsCount} without a receipt</p>}
          {onFigure && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => onFigure("expenses")}>{f.missingReceiptsCount ? "Add receipts" : "See the costs"}</SecondaryButton></div>}
        </BoardTile>
      </Board>
      <div className="rp-bk-grid">
        <SectionCard title={`Profit and loss · ${year}`} collapsible={false}>
          <table className="rp-bk-pl">
            <tbody>
              {services ? <>
                <tr><td>Product sales</td><td>{money(f.revenue - services)}</td></tr>
                <tr><td>Bookings</td><td>{money(services)}</td></tr>
              </> : <tr><td>Sales</td><td>{money(f.revenue)}</td></tr>}
              <tr><td>{publisher ? "Cost of copies sold" : "Cost of goods sold"}</td><td>-{money(f.cogs)}</td></tr>
              <tr data-total=""><td>Gross profit</td><td>{money(f.revenue - f.cogs)}</td></tr>
              <tr><td>Expenses</td><td>-{money(f.opex)}</td></tr>
              {(publisher || f.shares !== 0) && <tr><td>{w("Artist shares")}</td><td>-{money(f.shares)}</td></tr>}
              <tr data-total=""><td>Net profit</td><td>{money(f.profit)}</td></tr>
            </tbody>
          </table>
        </SectionCard>
        <SectionCard title="Where the money goes" collapsible={false}>
          {list.length ? (
            <ul className="rp-bk-bars">
              {list.map((c) => (
                <li key={c.name}>
                  <button type="button" onClick={() => onCategory(c.name)}><span>{c.name}</span><strong>{money(c.spent)}</strong></button>
                  <div className="rp-tax-bar" data-chart="apricot" aria-hidden="true"><span style={{ width: `${Math.round((c.spent / most) * 100)}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : <EmptyState inline title={`No expenses in ${year}`} />}
        </SectionCard>
      </div>
    </>
  );
}

/** The ledger: search, money in or out, every line with its category, and the spreadsheet download. */
function LedgerCard({ books, rows, shown, filter, onFilter, onDownload, note, onNote, taxCenter, onTaxCenter, cur, money, totals, page, pageCount, onPage }: {
  books: Record<string, any>[]; rows: Record<string, any>[]; shown: Record<string, any>[]; filter: LedgerFilter; onFilter: (f: LedgerFilter) => void; onDownload: () => void;
  note: SaveNote | null; onNote: (n: SaveNote) => void; taxCenter: unknown; onTaxCenter?: (taxCenter: Record<string, unknown>) => void;
  cur: string; money: (n: number) => string; totals: { income: number; expense: number; net: number }; page: number; pageCount: number; onPage: (n: number) => void;
}) {
  const photoOf = usePhotoFinder();
  const titles = useMemo(() => new Map(books.map((b) => [String(b.id), String(b.title || b.id)])), [books]);
  return (
    <SectionCard title="Ledger" collapsible={false} flush
      actions={<div className="rp-ledger-tools">
        <SearchField label="Search the ledger" placeholder="Search the ledger" value={filter.query} onChange={(e) => { onFilter({ ...filter, query: e.target.value }); }} />
        <Tabs label="Show" idPrefix="ledger-" value={filter.type} onChange={(t) => onFilter({ ...filter, type: t })}
          tabs={[{ id: "all", label: "Everything" }, { id: "sales", label: "Money in" }, { id: "expenses", label: "Money out" }]} />
        <SecondaryButton onClick={onDownload} disabled={!shown.length}>Download</SecondaryButton>
      </div>}>
        {note && <div className="rp-money-pad"><p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p></div>}
        <DataTable stackOnPhone caption="Ledger" rowKey={(r) => `${r.sourceType}:${r.sourceId || ""}:${r.itemId}:${r.date}:${r.desc}`} rows={rows}
          empty={<EmptyState inline title={filter.query || filter.type !== "all" ? "No entries match" : "Nothing in the ledger yet"} description={filter.query || filter.type !== "all" ? "Try another word, or show everything." : "Sales and costs show here as they're recorded."} />}
          columns={[
            { key: "d", header: "Date", render: (r) => <span style={{ whiteSpace: "nowrap" }}>{fmtD(r.date)}</span> },
            { key: "e", header: "What", lead: true, render: (r) => <PicName pic={<LedgerPic row={r} title={PRODUCT_LINES.has(String(r.sourceType)) ? titles.get(String(r.sourceId)) || "" : ""} photoOf={photoOf} />}>{r.desc}<small className="rp-row-wide">{r.type === "Business Exp." ? "Business cost" : r.type}</small>{r.voided && <StatusBadge glyph={false}>Voided</StatusBadge>}</PicName> },
            { key: "c", header: "Category", render: (r) => (onTaxCenter && isEditableLine(r)
              ? <LedgerLineActions line={r} taxCenter={taxCenter as Record<string, unknown> | null} onSaved={onTaxCenter} onNote={onNote} />
              : r.cat || "") },
            { key: "b", header: cur, numeric: true, render: (r) => <span className={r.isIncome ? "rp-money-in" : "rp-money-out"}>{r.isIncome ? "+" : "-"}{fmt(Number(r.baseAmount || 0), cur)}{r.origCurrency && r.origCurrency !== cur && <small className="rp-money-orig">{fmt(Number(r.origAmount || 0), r.origCurrency)}</small>}</span> },
          ]} />
        {shown.length > 0 && (
          <div className="rp-money-pad">
            <p className="rp-money-foot">{shown.length} {shown.length === 1 ? "entry" : "entries"}: in <strong>{money(totals.income)}</strong>, out <strong>{money(totals.expense)}</strong>, net <strong>{money(totals.net)}</strong></p>
            {pageCount > 1 && <Pagination page={page} pageCount={pageCount} onPage={onPage} />}
          </div>
        )}
      </SectionCard>
  );
}

type PageProps = { load?: () => Promise<StockroomRecords>; onOpen?: NativePageProps["onOpen"]; isPage?: unknown };
const taxPage = (part: TaxPart) => function TaxPartPage({ load = stockroomApi.load, onOpen }: PageProps) {
  const withServices = useMemo(() => () => loadMoneyRecords(load), [load]);
  return <RecordsGate load={withServices} what={part === "tax" ? "the Tax centre" : "your bookkeeping"}>{(records) => <TaxCenterLive initial={records} part={part} onOpen={onOpen} />}</RecordsGate>;
};
/** Tax centre (one page) and Bookkeeping's five tabs (mockup, 12 November 2026). */
export const TaxCenterPage = taxPage("tax");
export const BookOverviewPage = taxPage("overview");
export const TransactionsPage = taxPage("transactions");
export const ExpensesPage = taxPage("expenses");
export const ReceiptsPage = taxPage("receipts");
export const ArtistPayoutsPage = taxPage("artists");
export const MoneyReportsPage = taxPage("reports");

/** Keeps the records on screen and swaps in the Tax centre as the save returned it (other devices' rows included). */
function TaxCenterLive({ initial, part, onOpen }: { initial: StockroomRecords; part: TaxPart; onOpen?: NativePageProps["onOpen"] }) {
  const [records, setRecords] = useRatedRecords(initial);
  return <TaxCenterView part={part} records={records} onOpen={onOpen} onTaxCenter={(taxCenter) => setRecords((r) => ({ ...r, taxCenter }))}
    onState={(id, state) => setRecords((r) => ({ ...r, states: { ...r.states, [id]: state } }))} />;
}

/**
 * Bookkeeping › Expenses' lower card (mockup, 5 December 2026): Recurring, Sorting rules and Trips and mileage as tabs of
 * one card instead of four stacked cards. Each part keeps its own buttons and windows; its own title is left out where
 * the tab already says it.
 */
function ExpenseTabs({ model, records, tcRec, year, cur, money, now, stockistNames, onTaxCenter, onBillOpen }: {
  model: ReturnType<typeof taxCenterModel>; records: StockroomRecords; tcRec: Record<string, any> | null; year: string; cur: string;
  money: (n: number) => string; now?: Date; stockistNames: string[]; onTaxCenter?: (taxCenter: Record<string, unknown>) => void;
  /** A bill's own page is open: the rest of Expenses steps aside, so the form is the whole page. */
  onBillOpen?: (open: boolean) => void;
}) {
  type T = "bills" | "rec" | "rules" | "trips";
  const [tab, setTab] = useState<T>("bills");
  const tabs: Array<{ id: T; label: string }> = [
    { id: "bills", label: "Bills" },
    { id: "rec", label: "Repeating costs" },
    ...(onTaxCenter ? [{ id: "rules" as const, label: "Sorting rules" }] : []),
    { id: "trips", label: "Trips and mileage" },
  ];
  return (
    <section className="rp-card rp-bk-tabcard">
      <Tabs variant="page" label="Expenses" idPrefix="exp-" value={tab} onChange={setTab} tabs={tabs} />
      <CardsAsSections.Provider value={true}>
        <TabPanel tabId="exp-bills" active={tab === "bills"}>
          <BillsBoard embedded onFull={onBillOpen} initial={records.taxCenter as Record<string, any> | null} />
        </TabPanel>
        <TabPanel tabId="exp-rec" active={tab === "rec"}>
          <div className="rp-bk-tabpanel" data-one="">
            {onTaxCenter ? <RecurringSubscriptionsCard taxCenter={records.taxCenter} onSaved={onTaxCenter} now={now} />
              : <DataTable stackOnPhone caption="Recurring costs" rowKey={(r) => r.id} rows={model.recurring}
                  empty={<EmptyState inline title="No recurring costs" description="Hosting, software or rent that repeats shows up here." />}
                  columns={[
                    { key: "d", header: "Cost", lead: true, render: (r) => <>{r.desc}{(r.vendor || r.cat) && <span className="rp-money-sub"> {[r.vendor, r.cat].filter(Boolean).join(" · ")}</span>}</> },
                    { key: "a", header: "Amount", numeric: true, render: (r) => `${fmt(r.amount, r.currency)} ${r.every.toLowerCase()}` },
                    { key: "s", header: "Status", render: (r) => <StatusBadge tone={STATUS_TONE[r.status as keyof typeof STATUS_TONE]}>{STATUS_WORD[r.status as keyof typeof STATUS_WORD]}</StatusBadge> },
                    { key: "x", header: "Next charge", phone: "label", render: (r) => r.next || "-" },
                  ]} />}
          </div>
        </TabPanel>
        {onTaxCenter && <TabPanel tabId="exp-rules" active={tab === "rules"}>
          <div className="rp-bk-tabpanel" data-one=""><SortingRulesCard taxCenter={records.taxCenter} onSaved={onTaxCenter} /></div>
        </TabPanel>}
        <TabPanel tabId="exp-trips" active={tab === "trips"}>
          <div className="rp-bk-tabpanel">
            <TripsCard trips={model.trips as TripRow[]} taxCenter={tcRec} money={money} baseCurrency={cur} onSaved={onTaxCenter} />
            <MileageCard taxCenter={tcRec} year={year} money={money} baseCurrency={cur} stockists={stockistNames} onSaved={onTaxCenter} />
          </div>
        </TabPanel>
      </CardsAsSections.Provider>
    </section>
  );
}
