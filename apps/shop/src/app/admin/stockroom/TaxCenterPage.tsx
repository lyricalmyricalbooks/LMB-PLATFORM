// Stockroom › Tax centre and Bookkeeping (mockup "Tax Centre + Bookkeeping", 12 November 2026), drawn by the admin itself.
// Tax centre is one page: tax dates, sales tax returns and the year for income tax (TaxCentreView.tsx).
// Bookkeeping has five tabs: Overview (figures, profit and loss, where the money goes, cash flow, reports), Transactions
// (payouts matched to sales, the ledger), Expenses (costs that may be missing, logging, pending, recurring, rules, trips),
// Receipts and Artist payouts (book shops). Both share one year (YearSwitch.tsx). Figures come from the stockroom's own
// rules (moneyReports.ts); the cards that save write the Tax centre record as before.
import { useHandOver } from "../helper/handOver";
import { useReplaceForm } from "../helper/replaceForm";
import type { ExpenseForm } from "./taxExpense";
import { useEffect, useMemo, useState } from "react";
import { fmt, fmtD } from "@stockroom/money.js";
import { downloadCsv } from "@stockroom/download.js";
import type { Delta } from "@stockroom/tax-ledger.js";

import { fileWaitingBills, filingOf } from "../planBilling/billsToBooks";
import { usePlatformPlan } from "../platformPlanApi";
import { DataTable, Dialog, EmptyState, GhostButton, MetricCard, PageActions, PageHead, PrimaryButton, SectionCard, StatusBadge, Tabs } from "../riso/components";
import { dialogMark } from "../riso/dialogMark";
import { useShopSells, useShopWords } from "../shopWords";
import { hasPublisherTools, sellsBooks } from "../../../shared/shopSells";
import { getOrdersCached } from "../ordersCache";
import { TaxTop } from "./TaxTop";
import { SHOP_COUNTRY } from "../moneySign";
import { shortDay } from "./taxDateWords";
import { taxDates, type TaxCountry } from "../../../shared/taxDates";
import { TaxCentreView } from "./TaxCentreView";
import { stockistRecord } from "./invoiceMake";
import { resaleCertificate } from "./invoiceTax";
import { homeProvince, permitWatch, salesTaxNeeds, salesTaxReturns } from "./salesTaxReturns";
import { US_STATE_RATES, salesTaxSetupOf } from "../../../shared/salesTaxSetup";
import { shopNameFromSettings } from "../../../shared/shopIdentity";
import { usePublicSettings } from "./shopSettingsHook";
import { taxPeriods, yearPeriods } from "./taxPeriods";
import { MoneyPeriodMenu, YearMenu, moneyYears, useMoneyQuarter, useMoneyYear } from "./YearSwitch";
import { narrowModel, periodKey } from "./moneyPeriod";
import { categorySummary } from "@stockroom/tax-ledger.js";
import { MoreMenu } from "../riso/calm";
import { InOutBars, MoneyKey } from "./MoneyBars";
import { ExpensesView } from "./ExpensesView";
import { ReceiptsGrid, receiptsModel } from "./ReceiptsGrid";
import type { WaitingReceipt } from "./receiptInboxApi";
import { makerList } from "./makers";
import { MakersView } from "./MakersView";
import { slipsComing } from "./yearSlips";
import { setPageCount } from "../pageCounts";
import { sortedPending } from "./taxPending";
import { openMismatches } from "./taxGaps";
import { MoneyInOut } from "./MoneyInOut";
import { accountViews, bankMonth } from "./bankAccounts";
import { bankFeedApi } from "./bankFeedApi";
import { yearFigures } from "./yearReport";
import type { NativePageProps } from "./nativePages";
import { RecordsGate } from "./RecordsGate";
import { loadMoneyRecords } from "./moneyRecords";
import { useRatedRecords } from "./taxRates";
import { LogExpenseCard, type Prefill } from "./LogExpense";
import { LogSeveralCard } from "./LogSeveral";
import { PendingExpensesCard } from "./PendingExpenses";
import { RecurringSubscriptionsCard } from "./RecurringSubscriptions";
import { SortingRulesCard } from "./SortingRules";
import { ReceiptsVaultCard } from "./ReceiptsVault";
import { ReportsView } from "./ReportsView";
import { TripsCard, type TripRow } from "./TripsCard";
import { MileageCard } from "./MileageCard";
import { inPersonTaxInUse } from "./inPersonTax";
import { catchUpBookkeeper } from "./bookkeeperReports";
import { buildStockists } from "./stockists";
import { GapsCard } from "./GapsCard";
import { gapTitle } from "./needsYouList";
import { BookkeeperQuestions, hasQuestions, NeedsYou } from "./NeedsYou";
import { openBills } from "./moneyDue";
import { confirmPrefill } from "./taxPending";
import { cardFeeRows } from "./cardFees";
import { MoneyOverview } from "./MoneyOverview";
import { closedMonthsOf } from "./closedMonths";
import { channelProfit, monthViews, type MonthBank } from "./overviewFigures";
import { expensesModel, ledgerCsvFile, monthFlow, sourcesOf, taxCenterModel } from "./moneyReports";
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
export type TaxPart = "all" | "money" | "costs" | "salestax" | "rates" | "filings"
  | "tax" | "overview" | "transactions" | "expenses" | "receipts" | "artists" | "reports";
const BOOK_PARTS: TaxPart[] = ["overview", "transactions", "expenses", "receipts", "artists", "reports"];
const YEAR_PARTS: TaxPart[] = ["money"];

export function TaxCenterView({ records, now, onTaxCenter, onState, onBooks, orders: givenOrders, part = "all", onOpen }: {
  records: StockroomRecords; part?: TaxPart; now?: Date; onOpen?: NativePageProps["onOpen"]; onTaxCenter?: (taxCenter: Record<string, unknown>) => void; onState?: (bookId: string, state: Record<string, unknown>) => void;
  /** Products a save changed (a maker's share), by id. */ onBooks?: (changes: Record<string, Record<string, unknown>>) => void;
  /** The shop's orders (tests and the fixture pass them; otherwise read through the shared copy). */
  orders?: Record<string, any>[];
}) {
  const w = useShopWords();
  const sells = useShopSells();
  // Services shops file on the Quick Method's services rates.
  const servicesShop = ["hair", "wellness", "lessons", "fitness", "studio", "services"].includes(String(sells));
  const shopSettings = usePublicSettings();
  const [loaded, setLoaded] = useState<Record<string, any>[] | "loading" | "failed">(givenOrders || "loading");
  // Card fees count by themselves. The page's loader adds them (moneyRecords.ts); where it didn't (the accountant's desk),
  // the orders loaded below give the same lines.
  const rec = useMemo<StockroomRecords>(() => (records.cardFees || !Array.isArray(loaded) ? records : { ...records, cardFees: cardFeeRows(loaded) }), [records, loaded]);
  const sources = useMemo(() => sourcesOf(rec), [rec]);
  const nowMs = (now || new Date()).getTime();
  // The Overview's jobs and its months both ask about the bank's lines: one read between them.
  const bankOnce = useMemo(() => { let asked: ReturnType<typeof bankFeedApi.status> | null = null; return { status: () => (asked ||= bankFeedApi.status()) }; }, []);
  const [bankSays, setBankSays] = useState<MonthBank | undefined>();
  useEffect(() => {
    if (part !== "overview") return;
    let alive = true;
    bankOnce.status().then((v) => { if (alive) setBankSays(() => bankMonth(accountViews(v))); }).catch(() => {});
    return () => { alive = false; };
  }, [bankOnce, part]);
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
  useEffect(() => {
    if (givenOrders) { setLoaded(givenOrders); return; }
    let alive = true;
    getOrdersCached().then((o) => { if (alive) setLoaded(o); }).catch(() => { if (alive) setLoaded("failed"); });
    return () => { alive = false; };
  }, [givenOrders]);
  const [confirming, setConfirming] = useState<Prefill | null>(null);
  // v4 Costs to log: "Log a cost" in the header opens the New expense page (so does Confirm on a waiting cost).
  const [adding, setAdding] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  // A cost the helper filled in for the owner to check; nothing filled in when "Log a cost" was pressed elsewhere.
  const replace = useReplaceForm("What you typed for this cost hasn't been saved. Leaving discards it.");
  // Starts the form afresh, or a receipt being checked would leave its amounts in the new cost.
  const [started, setStarted] = useState(0);
  const [filled, setFilled] = useState<Partial<ExpenseForm> | null>(null);
  useHandOver<Partial<ExpenseForm> | null>("expense", (form) => { void replace.mayReplace().then((ok) => {
    if (!ok) return;
    setFilled(form); setConfirming(null); setPhotoFile(null); setEmailReceipt(null); setAdding(true); setStarted((n) => n + 1);
  }); });
  const [billOpen, setBillOpen] = useState(false);
  // Receipts by email (beta): the emailed receipt being checked on the Log a cost page.
  const [emailReceipt, setEmailReceipt] = useState<WaitingReceipt | null>(null);
  const ownPage = (part === "costs" || BOOK_PARTS.includes(part)) && !!onTaxCenter;
  // Tax & Bookkeeping (plan v3): the whole year, or one quarter of it when the owner narrows the picker.
  // Reports are always a whole year: none of them has a quarter.
  const span = onePage && part !== "reports" ? periodKey(year, quarter) : year;
  const model = useMemo(() => narrowModel(taxCenterModel(sources, year, now), span, categorySummary), [sources, year, span, now]);
  const cur = model.baseCurrency;
  const money = (n: number) => fmt(n, cur);
  const stockistNames = useMemo(() => { try { return buildStockists(records).stockists.map((k) => k.name).filter(Boolean); } catch { return []; } }, [records]);
  const tcRec = records.taxCenter as Record<string, any> | null;
  const inPerson = useMemo(() => inPersonTaxInUse(shopSettings, tcRec, cur, records.itemTax), [shopSettings, tcRec, cur, records.itemTax]);
  useEffect(() => { if (onTaxCenter && inPerson) void catchUpBookkeeper(tcRec, records.itemTax); }, [!!onTaxCenter, inPerson]);
  const s = model.summary;
  const [categoryName, setCategory] = useState<string | null>(null);
  const openCategory = categoryName ? model.categories.list.find((c) => c.name === categoryName) : undefined;

  const receiptCounts = receiptsModel(expensesModel(rec).lines, span);
  const [several, setSeveral] = useState(false);
  const [showNeed, setShowNeed] = useState<{ kind: "receipt"; n: number } | undefined>(undefined);
  const owing = useMemo(() => makerList(records).filter((m) => m.owed > 0), [records]);
  // What a payment to a maker came to in the shop's own currency, as the ledger counts it.
  const toHome = useMemo(() => {
    const by = new Map(allRows.filter((r: Record<string, any>) => r.sourceType === "artistPayout").map((r: Record<string, any>) => [`${r.sourceId}|${r.itemId}`, Number(r.baseAmount) || 0]));
    return (p: { bookId: string; id: string }, _currency: string, amount: number) => by.get(`${p.bookId}|${p.id}`) ?? amount;
  }, [allRows]);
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
        <PageHead title={emailReceipt ? "Check this receipt" : "Log a cost"} description={emailReceipt ? "Read from your email. Nothing is added until you say so." : "Money that went out of the business"} back={{ label: part === "costs" ? "Costs to log" : part === "receipts" ? "Receipts" : "Bookkeeping", onClick: done }} />
        <LogExpenseCard key={started} unsaved={replace.unsaved} page taxCenter={records.taxCenter} prefill={confirming} filled={filled} onCancel={done} photoFile={photoFile} emailReceipt={emailReceipt}
          onSaved={(taxCenter) => { onTaxCenter!(taxCenter); done(); }} />
        {replace.node}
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
    onYear={(y) => setMoneyYear(y)} onQuarter={(q) => setQuarter(q)} />;
  const taxInput = { books: records.books as Record<string, any>[], states: records.states as Record<string, Record<string, any>>, taxCenter: sources.taxCenter as Record<string, any>, fxRateCache: sources.fxRateCache, serviceSales: records.serviceSales };
  const rateNote = model.notes.missing > 0
    ? <p className="rp-money-note" role="status">{model.notes.missing} {model.notes.missing === 1 ? "line has" : "lines have"} no exchange rate yet and {model.notes.missing === 1 ? "is" : "are"} counted at 1 to 1, so these totals may be off. Rates fill in by themselves while you're online.</p>
    : null;

  const today = new Date(nowMs).toLocaleDateString("en-CA");
  if (part === "tax") {
    // Whole years only: the sales tax returns have their own periods, and an income tax return is a year.
    return (
      <div className="rp-money">
        <PageActions><YearMenu years={years} year={moneyYear} onYear={(y) => { setQuarter(""); setMoneyYear(y); }} /></PageActions>
        {rateNote}
        <TaxCentreView settings={shopSettings} orders={loaded} ledgerRows={allRows} input={taxInput} year={year} currency={cur} now={nowMs} today={today} services={servicesShop} inPerson={inPerson}
          onTaxCenter={onTaxCenter} onOpen={onOpen ? (pg) => onOpen(pg) : undefined} />
      </div>
    );
  }

  if (BOOK_PARTS.includes(part)) {
    const exportAll = () => { const file = ledgerCsvFile(model.rows, cur, now); downloadCsv(file.text, file.name); };
    // Sales tax returns due or unpaid, and states past their limit (plan step 8), once orders have loaded.
    function salesTaxRows() {
      const setup = salesTaxSetupOf(shopSettings);
      if (!Array.isArray(loaded) || !shopSettings) return [];
      const orders = loaded as Record<string, any>[];
      const cents = (c: number) => money(c / 100);
      const returns = setup?.registered ? salesTaxReturns({ setup, home: homeProvince(shopSettings), services: servicesShop, orders, ledgerRows: allRows,
        states: records.states as Record<string, Record<string, any>>, taxCenter: records.taxCenter as Record<string, any> | null, currency: cur, now: nowMs, inPerson }) : [];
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
    // Income tax dates late or within a month, once the owner said what they run (Tax centre).
    const incomeRows = taxDates({ country: SHOP_COUNTRY as TaxCountry, taxCenter: tcRec, slips: slipsComing({ books: records.books as Record<string, any>[], states: records.states as Record<string, Record<string, any>>, taxCenter: tcRec }, SHOP_COUNTRY as TaxCountry, Number(thisYear)), now: nowMs }).filter((d) => d.daysLeft <= 30)
      .map((d) => ({ id: d.id, title: d.title, detail: `${d.late ? "Was due" : "Due"} ${shortDay(d.due, thisYear)}`, amount: null }));
    const needsInput = {
      receipts: receiptCounts.inYear.filter((l) => l.receipt === "missing"), gaps: model.gaps.gaps.map((g) => ({ ...g, title: gapTitle(g.title, sellsBooks(sells)) })),
      checks: openMismatches({ books: sources.books, states: sources.states, taxCenter: tcRec }, today).open,
      noted: sortedPending(tcRec, today), bills: openBills(records, today), currency: cur,
      salesTax: [...salesTaxRows(), ...incomeRows],
    };
    return (
      <div className="rp-money" data-one-job={billOpen ? "" : undefined}>
        {!billOpen && part !== "reports" && <PageActions>
          {yearMenu}
          {onTaxCenter ? <>
            {part !== "expenses" && <MoreMenu actions={[
              model.rows.length > 0 && { label: "Export for accountant", onSelect: exportAll },
              { label: "Log several at once", onSelect: () => setSeveral(true) },
            ]} />}
            <PrimaryButton onClick={() => setAdding(true)}>Log a cost</PrimaryButton>
          </> : <PrimaryButton onClick={exportAll} disabled={!model.rows.length}>Download the ledger</PrimaryButton>}
        </PageActions>}
        {part === "overview" && <>
          {/* Round two (24 December 2026): the profit step by step, what to do next, the year by month, channels and the tax pot. */}
          {rateNote}
          <MoneyOverview figures={yearFigures(taxInput, span)} yearProfit={quarter ? yearFigures(taxInput, year).profit : yearFigures(taxInput, span).profit}
            before={quarter ? null : yearFigures(taxInput, String(Number(year) - 1)).profit} year={year} spanText={quarter ? `${quarter} ${year}` : year} running={year === thisYear && !quarter} money={money}
            months={monthViews(monthFlow(allRows, year), allRows, receiptsModel(expensesModel(rec).lines, year).inYear.filter((l) => l.receipt === "missing").map((l) => l.date), today, closedMonthsOf(tcRec), bankSays)}
            channels={channelProfit(taxInput, span, yearFigures(taxInput, span))}
            categories={[...model.categories.list].sort((x, y) => y.spent - x.spent).slice(0, 8).filter((c) => c.spent > 0)} onCategory={setCategory}
            taxCenter={tcRec} onTaxCenter={onTaxCenter} onOpen={onOpen ? (pg) => onOpen(pg) : undefined} w={w} today={today}
            onReceipts={onTaxCenter ? () => setShowNeed((v) => ({ kind: "receipt", n: (v?.n || 0) + 1 })) : undefined}
            next={onTaxCenter ? <NeedsYou bankApi={bankOnce} show={showNeed} onEmailed={(e) => { setEmailReceipt(e); setAdding(true); }} input={needsInput} owing={owing.map((m) => ({ name: m.name || m.products[0].title, owed: m.owed, currency: m.currency }))} taxCenter={tcRec} today={today} onSaved={onTaxCenter}
              onOpen={onOpen ? (pg) => onOpen(pg) : undefined} onLogCost={() => setAdding(true)}
              onConfirmNoted={(item) => setConfirming({ noteId: item.id, form: confirmPrefill(item, today) })} />
              : hasQuestions(tcRec) ? <BookkeeperQuestions taxCenter={tcRec} /> : undefined} />
        </>}
        {part === "transactions" && <MoneyInOut records={rec} rows={model.rows} orders={loaded} currency={cur} span={span} spanText={quarter ? `${quarter} ${year}` : year} today={today}
          onTaxCenter={onTaxCenter} onState={onState} onOpen={onOpen ? (pg) => onOpen(pg) : undefined} notes={rateNote} />}
        {part === "expenses" && <ExpensesView records={rec} model={model} allRows={allRows} books={sources.books} states={sources.states} span={span} spanText={quarter ? `${quarter} ${year}` : year} year={year} today={today} now={now}
          currency={cur} money={money} stockists={stockistNames} onTaxCenter={onTaxCenter} onOpen={onOpen} note={rateNote} onFull={setBillOpen}
          onReceipt={(file) => { setPhotoFile(file); setAdding(true); }} onEmailed={(r) => { setEmailReceipt(r); setAdding(true); }} onConfirm={setConfirming} onLog={() => setAdding(true)} onSeveral={() => setSeveral(true)}
          onExport={onTaxCenter && model.rows.length > 0 ? exportAll : undefined} />}
        {part === "receipts" && <ReceiptsGrid records={records} year={span} onSaved={onTaxCenter}
          onPhoto={onTaxCenter ? (file) => { setPhotoFile(file); setAdding(true); } : undefined} />}
        {part === "reports" && <ReportsView records={rec} sources={sources} input={taxInput} model={model} allRows={allRows} orders={loaded} settings={shopSettings} services={servicesShop}
          year={year} years={years} onYear={(y) => { setQuarter(""); setMoneyYear(y); }} today={today} now={now} currency={cur} missing={receiptCounts.needsCount}
          onCategory={setCategory} onTaxCenter={onTaxCenter} onState={onState} onOpen={onOpen ? (pg) => onOpen(pg) : undefined} />}
        {part === "artists" && <MakersView records={records} year={year} today={today} currency={cur} country={SHOP_COUNTRY as TaxCountry} shop={shopSettings ? shopNameFromSettings(shopSettings) : ""} toHome={toHome} notes={rateNote}
          onTaxCenter={onTaxCenter} onState={onState} onBooks={onBooks} onOpenBook={onOpen ? (bookId) => onOpen("dashboard", { bookId }) : undefined} />}
        {onTaxCenter && <Dialog open={several} onClose={() => setSeveral(false)} title="Log several at once" description="One expense per line: date, what it was, amount. Paste from a spreadsheet works too." size="lg">
          <LogSeveralCard bare taxCenter={records.taxCenter} onSaved={onTaxCenter} />
        </Dialog>}
        {categoryDialog}
      </div>
    );
  }

  return (
    <div className="rp-money">
      {ownPage && <PageActions><PrimaryButton onClick={() => setAdding(true)}>Log a cost</PrimaryButton></PageActions>}
      {(part === "all" || part === "salestax" || part === "rates" || part === "filings") && <TaxTop part={part === "all" ? "all" : part}
        periods={periods} period={period} onPeriod={(id) => setPeriodId(id)} orders={loaded}
        ledgerRows={allRows} states={records.states as Record<string, Record<string, any>>} taxCenter={records.taxCenter as Record<string, any> | null}
        currency={cur} now={nowMs} onTaxCenter={onTaxCenter} />}
      {YEAR_PARTS.includes(part) && <div className="rp-tax-period">
        <span className="rp-tax-period-label">Year</span>
        <Tabs label="Year" idPrefix="tax-year-" value={yearPick} onChange={(y) => setYearPick(y)}
          tabs={[thisYear, String(Number(thisYear) - 1)].map((y) => ({ id: y, label: y }))} />
      </div>}
      {on("money") && model.notes.missing > 0 && <p className="rp-money-note" role="status">{model.notes.missing} {model.notes.missing === 1 ? "line has" : "lines have"} no exchange rate yet and {model.notes.missing === 1 ? "is" : "are"} counted at 1 to 1, so these totals may be off. Rates fill in by themselves while you're online.</p>}
      {on("money") && !model.notes.missing && model.notes.estimated > 0 && <p className="rp-money-note" role="status">{model.notes.estimated} foreign-currency {model.notes.estimated === 1 ? "line is" : "lines are"} shown at the last saved exchange rate, not the rate of its own day. Day rates fill in by themselves while you're online.</p>}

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

      {on("costs") && <ReceiptsVaultCard rows={model.rows} money={money} onSaved={onTaxCenter} taxCenter={records.taxCenter as Record<string, unknown> | null} />}
    </div>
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
  // "File each bill in Bookkeeping" (Settings › Plan and billing): a Colophon bill paid since is filed as Bookkeeping opens.
  const { plan } = usePlatformPlan(filingOf(initial.taxCenter as Record<string, any> | null).file);
  useEffect(() => {
    let live = true;
    void fileWaitingBills(plan, initial.taxCenter as Record<string, any> | null).then((taxCenter) => { if (live && taxCenter) setRecords((r) => ({ ...r, taxCenter })); });
    return () => { live = false; };
  }, [plan?.hub, plan?.shopId]); // eslint-disable-line react-hooks/exhaustive-deps -- once per opening
  return <TaxCenterView part={part} records={records} onOpen={onOpen} onTaxCenter={(taxCenter) => setRecords((r) => ({ ...r, taxCenter }))}
    onState={(id, state) => setRecords((r) => ({ ...r, states: { ...r.states, [id]: state } }))}
    onBooks={(changes) => setRecords((r) => ({ ...r, books: (r.books as Record<string, any>[]).map((b) => (changes[b.id] ? { ...b, ...changes[b.id] } : b)) as typeof r.books }))} />;
}
