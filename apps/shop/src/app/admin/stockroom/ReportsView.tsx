// Tax & Bookkeeping › Reports (round two, 24 December 2026, Julian's approved drawing): a list of eleven reports and the
// picked one on white paper, to read, print or save as a spreadsheet; the year's tax pack is the page's button. Only the
// picked report is worked out. Sheets: reportSheets.ts. Opening the page also refreshes the accountant's copy
// (bookkeeperReports.ts), because the accountant can't read the records these come from.
import { BookOpenText, CalendarDays, Car, CreditCard, FileSpreadsheet, Package, Percent, Scale, Store, Tags, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { shopProfile } from "../../../lib/shopProfile";
import { DEFAULT_SHOP_NAME } from "../../../shared/shopIdentity";
import { PageActions, PrimaryButton, SecondaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import { YearMenu } from "./YearSwitch";
import { BalanceBars, shortDay } from "./MoneyBars";
import { ReportPaper, ReportsBoard, type ReportGroup } from "./ReportPaper";
import { StockAdjustDialog } from "./StockAdjustDialog";
import { TaxPackDialog } from "./TaxPackDialog";
import { saveBookkeeperReports } from "./bookkeeperReports";
import { incomeTaxReturn } from "./incomeTax";
import { inPersonTaxInUse, withTaxInUse } from "./inPersonTax";
import { drivesCsv, mileageYear } from "./mileage";
import { categoriesCsv, ledgerCsvFile, type MoneySources, type taxCenterModel } from "./moneyReports";
import { balanceSheet, balanceSheetCsv, cashForecast, forecastCsv, type StatementInput } from "./moneyStatements";
import { channelProfit } from "./overviewFigures";
import { cashSheet, costsSheet, drivesSheet, feesSheet, incomeSheet, ledgerSheet, profitSheet, returnsSheet, stockSheet, whereSheet, worthSheet, type PlView, type Sheet } from "./reportSheets";
import { returnsCsv, salesTaxReturns } from "./salesTaxReturns";
import { shopSalesTax } from "./salesTaxOwed";
import type { SaveNote } from "./saveTaxCenter";
import { stockCountOf } from "./stockCount";
import { stockValue, stockValueCsv } from "./stockValue";
import type { StockroomRecords } from "./stockroomData";
import type { TaxSeasonInput } from "./taxSeason";
import { downloadTaxPack, fileStart } from "./taxPack";
import { yearFigures } from "./yearReport";
import "./money.css";
import "./moneyOverview.css";
import "./reports.css";

type Row = Record<string, any>;
type Report = "pl" | "worth" | "cash" | "where" | "returns" | "income" | "stock" | "ledger" | "costs" | "fees" | "drives";
const GROUPS: ReportGroup<Report>[] = [
  { title: "The year", reports: [{ id: "pl", label: "Profit and loss", icon: TrendingUp }, { id: "worth", label: "What you own and owe", icon: Scale }, { id: "cash", label: "Cash, next 90 days", icon: CalendarDays }, { id: "where", label: "Profit by where you sold", icon: Store }] },
  { title: "For tax", reports: [{ id: "returns", label: "Sales tax returns", icon: Percent }, { id: "income", label: "Income tax lines", icon: FileSpreadsheet }, { id: "stock", label: "Stock at year end", icon: Package }] },
  { title: "Your records", reports: [{ id: "ledger", label: "Full ledger", icon: BookOpenText }, { id: "costs", label: "Costs by category", icon: Tags }, { id: "fees", label: "Card fees", icon: CreditCard }, { id: "drives", label: "Drive log", icon: Car }] },
];
const VIEWS: Array<{ id: PlView; label: string }> = [{ id: "year", label: "The year" }, { id: "months", label: "By month" }, { id: "products", label: "By product" }];
const LOADING: Sheet = { title: "", when: "", cols: [], rows: [], notes: [], csv: "", file: "", empty: "Reading your orders…" };

export function ReportsView({ records, sources, input, model, allRows, orders, settings, services, year, years, onYear, today, now, currency, missing, onCategory, onTaxCenter, onState, onOpen }: {
  records: StockroomRecords; sources: MoneySources; input: TaxSeasonInput; /** The year's own money model. */ model: ReturnType<typeof taxCenterModel>; /** Every year's ledger rows. */ allRows: Row[];
  orders: Row[] | "loading" | "failed"; /** The shop's settings, null while they load. */ settings: Row | null; services: boolean;
  year: string; years: string[]; onYear: (y: string) => void; today: string; now?: Date; currency: string; /** Costs in the year with no receipt. */ missing: number;
  onCategory: (name: string) => void; onTaxCenter?: (tc: Row) => void; onState?: (bookId: string, state: Row) => void; onOpen?: (page: string) => void;
}) {
  const w = useShopWords();
  const [picked, setPicked] = useState<Report>("pl"), [view, setView] = useState<PlView>("year"), [day, setDay] = useState("");
  const [packing, setPacking] = useState(false), [adjusting, setAdjusting] = useState(false), [note, setNote] = useState<SaveNote | null>(null);
  const press = shopProfile.name || DEFAULT_SHOP_NAME, stem = fileStart(press), money = (n: number) => fmt(n, currency);
  const ready = Array.isArray(orders), tc = (records.taxCenter || null) as Row | null, states = records.states as Record<string, Row>;
  const tax = useMemo(() => shopSalesTax(settings, services, inPersonTaxInUse(settings, tc, currency, records.itemTax)), [settings, services, tc, currency, records.itemTax]);
  const statement = useMemo<StatementInput>(() => ({ records, sources, orders: ready ? (orders as Row[]) : null, today, salesTax: tax }), [records, sources, ready, orders, today, tax]);
  // The day the balance sheet is for: the end of the picked year, or today while it runs.
  const yearEnd = `${year}-12-31` < today ? `${year}-12-31` : today, asOf = day || yearEnd;

  // Best effort, and only once both the orders and the sales tax answers are in; a failure leaves the last copy.
  const settled = ready && settings !== null;
  useEffect(() => {
    if (!settled || !onTaxCenter) return;
    const later = setTimeout(() => void saveBookkeeperReports(statement, press), 1200);
    return () => clearTimeout(later);
  }, [settled, !!onTaxCenter, statement, press]);

  const forecast = useMemo(() => (picked === "cash" ? cashForecast(statement) : null), [picked, statement]);
  const stock = useMemo(() => (picked === "stock" || adjusting ? stockValue(records.books as Row[], states, sources.fxRateCache).items : []), [picked, adjusting, records.books, states, sources.fxRateCache]);
  const sheet = useMemo<Sheet>(() => {
    const needsOrders = picked === "returns" || picked === "fees";
    if (needsOrders && (!ready || (picked === "returns" && settings === null))) return { ...LOADING, title: GROUPS.flatMap((g) => g.reports).find((r) => r.id === picked)!.label, empty: orders === "failed" ? "Your website orders couldn’t be read" : LOADING.empty };
    if (picked === "worth") { const s = balanceSheet(statement, asOf); return worthSheet(s, money, balanceSheetCsv(s, press)); }
    if (picked === "cash") return cashSheet(forecast!, money, forecastCsv(forecast!, press));
    if (picked === "where") return whereSheet(channelProfit(input, year, yearFigures(input, year)), year, today, money);
    if (picked === "returns") {
      if (!tax) return { title: "Sales tax returns", when: `Every return for ${year}`, cols: [], rows: [], notes: [], csv: "", file: "", empty: "You don’t collect sales tax yet" };
      const all = salesTaxReturns({ ...tax, orders: orders as Row[], ledgerRows: allRows, states, taxCenter: tc, currency, now: Date.parse(`${today}T17:00:00Z`) }, 60);
      return returnsSheet(all, year, money, returnsCsv);
    }
    if (picked === "income") return incomeSheet(incomeTaxReturn(input, year, { taxComesBack: !!tax && tax.setup.country === "CA" && tax.setup.method !== "quick", sharesWord: "Makers' shares" }), year, today, money);
    if (picked === "stock") return stockSheet(stock, today, stockCountOf(tc, year)?.value ?? null, year, money, stockValueCsv(records.books as Row[], states, sources.fxRateCache, tc?.businessExpenses || [], press, today));
    if (picked === "ledger") { const f = ledgerCsvFile(model.rows, currency, now); return ledgerSheet(model.rows, year, today, money, f.text, `Ledger_${year}.csv`); }
    if (picked === "costs") return costsSheet(model.categories.list as never, year, today, money, categoriesCsv(model.categories.list as never));
    if (picked === "fees") return feesSheet(orders as Row[], year, today, (n, c) => fmt(n, c));
    if (picked === "drives") { const d = mileageYear(tc, year, currency); return drivesSheet(d, year, today, money, drivesCsv(d.drives, year, currency).text); }
    return profitSheet(input, year, today, view, money, "Makers’ shares");
  }, [picked, view, asOf, year, statement, forecast, input, model, allRows, orders, ready, settings, tax, tc, states, stock, records.books, sources.fxRateCache, today, now, currency, press]);

  async function pack(say: (text: string) => void): Promise<SaveNote> {
    try {
      return await downloadTaxPack({ records, orders: statement.orders, year, today, pressName: press, now, salesTax: tax, season: withTaxInUse(input, settings, currency, records.itemTax), onReceipt: (at, of) => say(`Adding receipts: ${at} of ${of}…`) });
    } catch (error) {
      console.error("Tax pack failed", error);
      return { tone: "error", text: "The tax pack couldn't be made. Nothing was downloaded. Try again." };
    }
  }

  const low = forecast?.lowest, choices = stock.filter((i) => i.totalUnsold > 0 && i.fxRate > 0);
  const go = (page: string, label: string) => onOpen ? <SecondaryButton size="sm" onClick={() => onOpen(page)}>{label}</SecondaryButton> : undefined;
  return (
    <>
      <PageActions>
        <YearMenu years={years} year={year} onYear={(y) => { setDay(""); onYear(y); }} />
        <PrimaryButton onClick={() => setPacking(true)}>Get the tax pack</PrimaryButton>
      </PageActions>
      <ReportsBoard groups={GROUPS} picked={picked} onPick={(id) => { setNote(null); setPicked(id); }}>
        <ReportPaper key={`${picked}:${year}:${view}`} sheet={picked === "stock" ? { ...sheet, cols: sheet.cols.map((c) => ({ ...c, label: w(c.label) })) } : sheet} press={press} stem={stem}
          onRow={picked === "costs" ? onCategory : undefined}
          view={picked === "pl" ? <div className="rp-ov-pills" role="group" aria-label="How to see it">{VIEWS.map((v) => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>{w(v.label)}</button>)}</div>
            : picked === "worth" ? <label className="rp-rep-day">On <input className="rp-input" type="date" value={asOf} max={today} onChange={(e) => setDay(e.target.value && e.target.value <= today ? e.target.value : "")} /></label> : undefined}
          above={picked === "cash" && forecast ? <>
            <dl className="rp-rep-figs">
              <div><dt>Today</dt><dd>{money(forecast.startCash)}</dd></div>
              <div data-tone={low!.balance < 0 ? "apricot" : undefined}><dt>Lowest, {shortDay(low!.week)}</dt><dd>{money(low!.balance)}</dd></div>
              <div data-tone="mint"><dt>In 90 days</dt><dd>{money(forecast.endCash)}</dd></div>
            </dl>
            <BalanceBars forecast={forecast} money={money} />
            <p className="rp-money-note rp-rep-note">Counts your usual sales, about {money(forecast.weeklySales)} a week, and everything below. Worked out from your records, not read from a bank.</p>
          </> : undefined}
          emptyAction={picked === "returns" && !tax && settings !== null ? go("taxcenter", "Set it up in the Tax centre") : picked === "drives" ? go("expenses", "Add a drive in Expenses") : undefined}
          foot={picked === "stock" ? <>
              {onTaxCenter && choices.length > 0 && <SecondaryButton size="sm" onClick={() => { setNote(null); setAdjusting(true); }}>Write down or dispose</SecondaryButton>}
              {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
            </> : !sheet.empty && (picked === "income" || picked === "returns") ? go("taxcenter", "Open the Tax centre") : undefined} />
      </ReportsBoard>
      {packing && <TaxPackDialog year={year} taxCenter={tc} settings={settings} missing={missing} ready={ready} running={year === today.slice(0, 4)} onTaxCenter={onTaxCenter} onDownload={pack} onClose={() => setPacking(false)}
        onReceipts={onOpen && onTaxCenter ? () => onOpen("receipts") : undefined} />}
      {adjusting && onTaxCenter && choices.length > 0 && <StockAdjustDialog items={choices} books={records.books as Row[]} taxCenter={tc} today={today} onTaxCenter={onTaxCenter} onState={onState}
        onDone={(n) => { setAdjusting(false); setNote(n); }} onClose={() => setAdjusting(false)} />}
    </>
  );
}
