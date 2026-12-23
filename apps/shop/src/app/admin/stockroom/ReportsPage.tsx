// Bookkeeping › Reports (13 November 2026, Julian): the balance sheet for any date, the cash flow forecast for the next 90
// days and the year-end tax pack (one zip for the accountant). Figures: moneyStatements.ts (pure). Opening the page also
// refreshes the bookkeeper's copy of these reports (bookkeeperReports.ts), because the bookkeeper can't read the records.
import { BookOpenText, ChartColumn, ReceiptText } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fmt } from "@stockroom/money.js";
import type { ReactNode } from "react";
import { downloadCsv } from "@stockroom/download.js";

import { EmptyState, GhostButton, PageActions, PrimaryButton, SecondaryButton, SectionCard, TextField } from "../riso/components";
import { Board, BoardTile, RowPic } from "../riso/board";
import { BalanceBars, shortDay } from "./MoneyBars";
import { shopProfile } from "../../../lib/shopProfile";
import { DEFAULT_SHOP_NAME } from "../../../shared/shopIdentity";
import { getOrdersCached } from "../ordersCache";
import { saveFile, zipStored } from "../xlsxWriter";
import { RecordsGate } from "./RecordsGate";
import { loadMoneyRecords } from "./moneyRecords";
import { useRatedRecords } from "./taxRates";
import { moneyYears, useMoneyYear, YearSwitch } from "./YearSwitch";
import { ledgerCsvFile, sourcesOf, taxCenterModel } from "./moneyReports";
import { yearReportCsv } from "./yearReport";
import { taxSeasonExport } from "./taxSeason";
import { balanceSheet, balanceSheetCsv, balanceSheetPage, cashForecast, dayKey, forecastCsv, taxPackFiles, type StatementInput } from "./moneyStatements";
import { saveBookkeeperReports } from "./bookkeeperReports";
import type { NativePageProps } from "./nativePages";
import { stockroomApi, type StockroomRecords } from "./stockroomData";
import "./stockroom.css";
import "./money.css";
import "./taxTop.css";

type Row = Record<string, any>;
const pressName = () => shopProfile.name || DEFAULT_SHOP_NAME;

/** Opens the print dialog for a whole document page (the hidden-frame way the line sheet prints). */
function printPage(html: string, title: string) {
  const frame = document.createElement("iframe");
  frame.title = title; frame.style.cssText = "position:fixed;width:1px;height:1px;left:-9999px";
  frame.onload = () => { frame.contentWindow?.addEventListener("afterprint", () => frame.remove(), { once: true }); frame.contentWindow?.focus(); frame.contentWindow?.print(); };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}

/** The balance sheet as the two-part table the P&L uses. Shared with the bookkeeper's desk. */
export function SheetTable({ sheet, money }: { sheet: ReturnType<typeof balanceSheet>; money: (n: number) => string }) {
  return (
    <table className="rp-bk-pl">
      <tbody>
        <tr data-head=""><td colSpan={2} style={{ textAlign: "left" }}><strong>What you own</strong></td></tr>
        {sheet.assets.map((l) => <tr key={l.id}><td>{l.label}{l.note && <span className="rp-money-sub"> {l.note}</span>}</td><td>{money(l.amount)}</td></tr>)}
        <tr data-total=""><td>Total owned</td><td>{money(sheet.totalAssets)}</td></tr>
        <tr data-head=""><td colSpan={2} style={{ textAlign: "left" }}><strong>What you owe</strong></td></tr>
        {sheet.liabilities.map((l) => <tr key={l.id}><td>{l.label}{l.note && <span className="rp-money-sub"> {l.note}</span>}</td><td>{money(l.amount)}</td></tr>)}
        <tr data-total=""><td>Total owed</td><td>{money(sheet.totalLiabilities)}</td></tr>
        <tr data-total=""><td>Your share of the business</td><td>{money(sheet.equity)}</td></tr>
      </tbody>
    </table>
  );
}

/** Dated money shown before "Show all", about the height of the balance sheet beside it. */
const SOON = 7;

const SOURCE_WORDS: Record<string, string> = { invoice: "Invoice", repeat: "Repeating invoice", bill: "Bill", recurring: "Recurring", pending: "Expected cost", tax: "Sales tax", sales: "Usual sales" };

/** `embedded`: the Reports tab of Tax & Bookkeeping, whose header already has the year and Log expense; the tax pack's
 * button then sits on its own card. */
export function ReportsView({ records, orders, now, embedded = false, children }: { records: StockroomRecords; orders: Row[] | "loading" | "failed"; now?: Date; embedded?: boolean; children?: ReactNode }) {
  const today = dayKey(now || new Date());
  const sources = useMemo(() => sourcesOf(records), [records]);
  const ready = Array.isArray(orders);
  const input: StatementInput = useMemo(() => ({ records, sources, orders: ready ? (orders as Row[]) : null, today }), [records, sources, orders, ready, today]);
  const allRows = useMemo(() => taxCenterModel(sources, "all", now).rows, [sources, now]);
  const years = useMemo(() => moneyYears(allRows.map((r: Row) => r.date), now), [allRows, now]);
  const [year, setYear] = useMoneyYear(years, now);
  const [asOf, setAsOf] = useState(today);
  const [allSoon, setAllSoon] = useState(false);
  const sheet = useMemo(() => balanceSheet(input, asOf || today), [input, asOf, today]);
  const forecast = useMemo(() => cashForecast(input), [input]);
  const cur = sheet.currency;
  const money = (n: number) => fmt(n, cur);
  const [packNote, setPackNote] = useState<{ tone: "ok" | "warn" | "error" | "busy"; text: string } | null>(null);

  // The bookkeeper's copy, once the orders are in (sales tax needs them). Best effort: a failure leaves the last copy.
  useEffect(() => { if (ready) void saveBookkeeperReports(input, pressName()); }, [ready, input]);

  const stem = pressName().replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "Shop";
  const items = forecast.items.filter((it) => it.source !== "sales");

  async function downloadPack() {
    setPackNote({ tone: "busy", text: "Putting your tax pack together…" });
    try {
      const taxInput = { books: records.books as Row[], states: sources.states, taxCenter: sources.taxCenter, fxRateCache: sources.fxRateCache };
      const yearModel = taxCenterModel(sources, year, now);
      const { files, receipts } = taxPackFiles({
        ...input, pressName: pressName(), year,
        yearReport: yearReportCsv(taxInput, year), taxSeason: taxSeasonExport(taxInput, year, { pressName: pressName(), today }),
        ledger: ledgerCsvFile(yearModel.rows, cur, now),
      });
      const enc = new TextEncoder();
      const out: [string, Uint8Array][] = files.map((f) => [f.path, enc.encode(f.text)]);
      let missed = 0;
      for (let i = 0; i < receipts.length; i++) {
        setPackNote({ tone: "busy", text: `Adding receipts: ${i + 1} of ${receipts.length}…` });
        try {
          const res = await fetch(receipts[i].url);
          if (!res.ok) throw new Error(String(res.status));
          out.push([receipts[i].path, new Uint8Array(await res.arrayBuffer())]);
        } catch { missed += 1; }
      }
      if (missed) out.push(["09 Receipts that didn't download.txt", enc.encode(`${missed} receipt ${missed === 1 ? "file" : "files"} couldn't be read while this pack was made. Download the pack again, or open them from Bookkeeping > Receipts.`)]);
      saveFile(`${stem}_Tax_pack_${year}.zip`, zipStored(out), "application/zip");
      const parts = [`${files.length} files and ${receipts.length - missed} ${receipts.length - missed === 1 ? "receipt" : "receipts"}.`];
      if (missed) parts.push(`${missed} ${missed === 1 ? "receipt" : "receipts"} didn't download; the pack says which.`);
      if (!ready) parts.push("Website orders didn't load, so the sales tax file is empty.");
      setPackNote({ tone: missed || !ready ? "warn" : "ok", text: `Downloaded: ${parts.join(" ")}` });
    } catch (error) {
      console.error("Tax pack failed", error);
      setPackNote({ tone: "error", text: "The tax pack couldn't be made. Nothing was downloaded. Try again." });
    }
  }

  const low = forecast.lowest;
  const packCard = (
      <SectionCard title={`Tax pack for ${year}`} description="Everything for tax time in one zip." collapsible={false}
        actions={embedded ? <PrimaryButton size="sm" onClick={() => void downloadPack()} disabled={packNote?.tone === "busy"}>Download tax pack</PrimaryButton> : undefined}>
        <ul className="rp-bk-reports">
          <li><RowPic icon={ChartColumn} tone="mint" /><div><strong>Reports</strong><span>Profit and loss, balance sheet, expenses by category and the year report.</span></div></li>
          <li><RowPic icon={BookOpenText} tone="sky" /><div><strong>Ledger and sales tax</strong><span>Every sale and cost, and sales tax by quarter.</span></div></li>
          <li><RowPic icon={ReceiptText} tone="apricot" /><div><strong>Receipts</strong><span>Each file named by date, expense and amount, with a list.</span></div></li>
        </ul>
        {packNote && <p className="rp-sr-save" data-tone={packNote.tone} role={packNote.tone === "error" ? "alert" : "status"}>{packNote.text}</p>}
      </SectionCard>
  );
  return (
    <div className="rp-money">
      {!embedded && <PageActions>
        <YearSwitch years={years} year={year} onYear={setYear} />
        <PrimaryButton onClick={() => void downloadPack()} disabled={packNote?.tone === "busy"}>Download tax pack</PrimaryButton>
      </PageActions>}
      <Board stack label="Your cash and what the business is worth">
        <BoardTile title="Cash, next 90 days" aside="From your records" tone="mint" >
          <p className="rp-btile-big">{money(forecast.startCash)} <small>today</small></p>
          <p className="rp-btile-line">Usual sales bring in about {money(forecast.weeklySales)} a week.</p>
          <BalanceBars forecast={forecast} money={money} />
          <div className="rp-btile-foot">
            <SecondaryButton size="sm" aria-label="Spreadsheet of the next 90 days" onClick={() => downloadCsv(forecastCsv(forecast, pressName()), `${stem}_Cash_forecast_${forecast.start}.csv`)}>Spreadsheet</SecondaryButton>
          </div>
        </BoardTile>
        <BoardTile title="In 90 days" chart="sky" art="calendar" tone={low.balance < 0 ? "apricot" : undefined} phone>
          <p className="rp-btile-big" data-size="money">{money(forecast.endCash)}</p>
          <p className="rp-btile-note">{low.balance < 0 ? `Below zero the week of ${shortDay(low.week)}` : `Never under ${money(low.balance)}`}</p>
        </BoardTile>
        <BoardTile title="Your share of the business" chart="lilac" art="bank" phone>
          <p className="rp-btile-big" data-size="money">{money(sheet.equity)}</p>
          <p className="rp-btile-note">What you own, less what you owe</p>
        </BoardTile>
      </Board>
      {forecast.notes.map((n) => <p key={n} className="rp-money-note" role="status">{n}</p>)}

      {embedded && <div className="rp-bk-pair">{packCard}{children}</div>}

      <div className="rp-bk-pair">
        <SectionCard title="Balance sheet" collapsible={false}
          actions={<>
            <SecondaryButton size="sm" onClick={() => downloadCsv(balanceSheetCsv(sheet, pressName()), `${stem}_Balance_sheet_${sheet.asOf}.csv`)}>Spreadsheet</SecondaryButton>
            <SecondaryButton size="sm" onClick={() => printPage(balanceSheetPage(sheet, pressName(), money), "Balance sheet")}>Print or save PDF</SecondaryButton>
          </>}>
          <div className="rp-filter-bar"><TextField label="As of" type="date" value={asOf} max={today} onChange={(e) => setAsOf(e.target.value || today)} /></div>
          <SheetTable sheet={sheet} money={money} />
          {sheet.notes.map((n) => <p key={n} className="rp-money-note" role="status">{n}</p>)}
        </SectionCard>

        <SectionCard title="Coming up" description="Money with a date in the next 90 days." collapsible={false}>
          {items.length ? <ul className="rp-soon">
            {(allSoon ? items : items.slice(0, SOON)).map((it) => (
              <li key={`${it.date}:${it.source}:${it.label}:${it.amount}`}>
                <span><strong>{it.label}</strong><span>{SOURCE_WORDS[it.source]} · {it.late ? "late" : shortDay(it.date)}</span></span>
                <span className={it.kind === "in" ? "rp-money-in" : "rp-money-out"}>{it.kind === "in" ? "+" : "-"}{money(it.amount)}</span>
              </li>
            ))}
          </ul> : <EmptyState inline title="Nothing dated in the next 90 days" description="Unpaid invoices, recurring costs and expected costs show here." />}
          {!allSoon && items.length > SOON && <GhostButton size="sm" onClick={() => setAllSoon(true)}>Show all {items.length}</GhostButton>}
        </SectionCard>
      </div>

      {!embedded && packCard}
    </div>
  );
}

function ReportsLive({ initial }: { initial: StockroomRecords }) {
  const [records] = useRatedRecords(initial);
  const [orders, setOrders] = useState<Row[] | "loading" | "failed">("loading");
  useEffect(() => {
    let alive = true;
    getOrdersCached().then((o) => { if (alive) setOrders(o); }).catch(() => { if (alive) setOrders("failed"); });
    return () => { alive = false; };
  }, []);
  return <ReportsView records={records} orders={orders} />;
}

export function ReportsPage({ load = stockroomApi.load }: { load?: () => Promise<StockroomRecords> } & Partial<NativePageProps>) {
  const withServices = useMemo(() => () => loadMoneyRecords(load), [load]);
  return <RecordsGate load={withServices} what="your reports">{(records) => <ReportsLive initial={records} />}</RecordsGate>;
}
