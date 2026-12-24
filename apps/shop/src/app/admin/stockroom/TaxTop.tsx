// The Tax centre's sales tax parts (11 November 2026; v4 split them over three pages, `part`): period pills, four tiles
// (tax to remit, sales, fees, before you file), tax by rate and place, tax by channel and past filings. Figures from taxPeriods.ts.
import { Check } from "lucide-react";
import { TileArt } from "../riso/tileArt";
import { fmt } from "@stockroom/money.js";
import { useState, type ReactNode } from "react";
import { downloadCsv } from "@stockroom/download.js";

import { ActionMenu, DataTable, EmptyState, PageActions, PrimaryButton, SectionCard, Tabs } from "../riso/components";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { dueOf, filingsOf, pastQuarters, taxPeriodModel, taxReportRows, type TaxPeriod, type TaxPeriodModel } from "./taxPeriods";
import "./taxTop.css";

type Row = Record<string, any>;

const dayWords = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-CA", { day: "numeric", month: "short", timeZone: "UTC" });
const csvText = (rows: string[][]) => rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n");

/** "page" is the Tax centre as one page (mockup, 12 November 2026): header actions, period pills, tiles, rates and
 * channels, filings. The older parts stay for the tests and anything that draws one piece; "all" draws every part. */
export type TaxTopPart = "all" | "page" | "salestax" | "rates" | "filings";

export function TaxTop({ periods, period, onPeriod, orders, ledgerRows, states, taxCenter, currency, now, onTaxCenter, part = "all", yearChoice, seasonCard, periodMenu, returnsCard }: {
  periods: TaxPeriod[]; period: TaxPeriod; onPeriod: (id: string) => void; part?: TaxTopPart;
  /** On the one-page Tax centre: the tax-season file card, drawn beside Past filings (mockup, 5 December 2026). */
  seasonCard?: ReactNode;
  /** On the one-page Tax centre: the Returns card (salesTaxReturns.ts). It takes the place of Past filings and Mark filed. */
  returnsCard?: ReactNode;
  /** On the one-page Tax centre: the years to pick from, folded into the one Period menu beside Download. */
  yearChoice?: { years: string[]; year: string; onYear: (year: string) => void };
  /** Tax & Bookkeeping: the page's one year-and-quarter picker, in place of the Period menu and Download (downloads live in Reports). */
  periodMenu?: ReactNode;
  /** The shop's orders; "loading" or "failed" while they can't be counted. */
  orders: Row[] | "loading" | "failed";
  ledgerRows: Row[]; states: Record<string, Row>; taxCenter: Row | null; currency: string; now: number;
  onTaxCenter?: (taxCenter: Record<string, unknown>) => void;
}) {
  const ready = Array.isArray(orders);
  const model = taxPeriodModel({ orders: ready ? orders : [], ledgerRows, states, period, currency });
  const money = (cents: number) => fmt(cents / 100, currency);
  const pending = ready ? null : orders === "loading" ? "Counting…" : "Couldn't load website orders";
  const download = () => downloadCsv(csvText(taxReportRows(model, period, currency)), `Tax_report_${period.id}.csv`);

  const page = part === "page";
  const on = (p: TaxTopPart) => part === "all" || page || part === p;
  const filing = useFiling(now, onTaxCenter);
  const filedAlready = !!filingsOf(taxCenter)[period.id];
  const canFile = period.quarter && !period.open && ready && !filedAlready;
  const ratesCard = (
    <SectionCard title="Tax by rate and place" flush collapsible={false}>
      <DataTable stackOnPhone caption="Tax by rate and place" rowKey={(r) => r.id} rows={ready ? model.rates : []}
        empty={<EmptyState inline title={pending ?? "No sales in this period"} />}
        columns={[
          { key: "r", header: "Rate", lead: true, render: (r) => <>{r.name}<span className="rp-tax-sub">{r.note}</span></> },
          { key: "n", header: "Net sales", numeric: true, render: (r) => money(r.netCents) },
          { key: "t", header: "Tax", phone: "end", numeric: true, render: (r) => <strong>{money(r.taxCents)}</strong> },
          { key: "o", header: "Orders", numeric: true, render: (r) => r.orders },
        ]} />
      {ready && model.rates.length > 0 && <p className="rp-tax-total"><span>Total</span><strong>{money(model.taxCents)}</strong></p>}
    </SectionCard>
  );
  const channelCard = (
    <SectionCard title="Tax by channel" collapsible={false}>
      {ready ? <ChannelBars model={model} money={money} /> : <p className="rp-tax-sub">{pending}</p>}
    </SectionCard>
  );
  const filings = <PastFilings orders={ready ? orders : null} ledgerRows={ledgerRows} states={states} taxCenter={taxCenter} currency={currency} now={now} money={money} filing={onTaxCenter ? filing : null} />;

  return (
    <>
      {page && periodMenu && <PageActions>{periodMenu}</PageActions>}
      {page && !periodMenu && <PageActions>
        <ActionMenu label="Period" text={`Period: ${periodLabel(period)}`} actions={[
          ...periods.map((p) => ({ label: periodLabel(p), checked: p.id === period.id, onSelect: () => onPeriod(p.id) })),
          ...(yearChoice ? [...yearChoice.years].reverse().filter((y) => y !== yearChoice.year).map((y) => ({ label: `Go to ${y}`, onSelect: () => yearChoice.onYear(y) })) : []),
        ]} />
        <PrimaryButton onClick={download} disabled={!ready} aria-label="Download tax summary">Download summary</PrimaryButton>
      </PageActions>}
      {!page && on("salestax") && <PageActions><PrimaryButton onClick={download} disabled={!ready}>Download report</PrimaryButton></PageActions>}
      {!page && (on("salestax") || on("rates")) && <div className="rp-tax-period">
        <span className="rp-tax-period-label" id="rp-tax-period">Period</span>
        <Tabs label="Period" idPrefix="tax-" value={period.id} onChange={onPeriod}
          tabs={periods.map((p) => ({ id: p.id, label: periodLabel(p) }))} />
      </div>}
      {on("salestax") && <div className="rp-tax-tiles" data-page={page || undefined}>
        <RemitTile period={period} model={model} money={money} pending={pending} now={now} />
        <div className="rp-tax-tile">
          <p className="rp-tax-tile-label">Sales in period</p>
          <p className="rp-tax-tile-value">{pending ?? money(model.salesCents)}</p>
          <p className="rp-tax-tile-foot">{model.salesCount} {model.salesCount === 1 ? "sale" : "sales"}{model.refunds > 0 && ` · refunds ${money(model.refundsCents)}`}</p>
          <TileArt name="coins" corner />
        </div>
        <div className="rp-tax-tile">
          <p className="rp-tax-tile-label">Card and platform fees</p>
          <p className="rp-tax-tile-value">{pending ?? (model.feesKnown ? money(model.feesCents) : "None yet")}</p>
          <p className="rp-tax-tile-foot">{!model.feesKnown ? "Fees show once a card payment comes in" : model.unpaidOut ? `Deductible · ${model.unpaidOut} waiting for a payout` : "Deductible · matched to payouts"}</p>
          <TileArt name="card" corner />
        </div>
        <div className="rp-tax-tile" data-tone="apricot">
          <p className="rp-tax-tile-title">Before you file</p>
          {ready
            ? <ul className="rp-tax-checks">
                {model.checks.map((c) => <li key={c.id}><span>{c.text}</span><strong data-done={c.done || undefined}>{c.done ? <Check size={14} strokeWidth={2.6} aria-hidden /> : null}{c.done ? "Done" : "Check"}</strong></li>)}
                {page && onTaxCenter && !returnsCard && period.quarter && !period.open && (
                  <li key="filed"><span>Filed with the tax office</span>
                    {filedAlready ? <strong>Done</strong>
                      : <button type="button" className="rp-tax-file" disabled={!canFile || !!filing.busy} onClick={() => filing.mark(period.id, model.taxCents, true)}>Mark filed</button>}</li>
                )}
              </ul>
            : <p className="rp-tax-tile-foot">{pending}</p>}
        </div>
      </div>}
      {page && returnsCard}
      {page && <div className="rp-tax-split">{ratesCard}<div className="rp-tax-side">{channelCard}{returnsCard ? seasonCard : null}</div></div>}
      {page && !returnsCard && <div className="rp-tax-split rp-tax-filing-row">{filings}{seasonCard}</div>}
      {part === "all" && <div className="rp-tax-split">
        {ratesCard}
        <div className="rp-tax-side">{channelCard}{filings}</div>
      </div>}
      {part === "rates" && <div className="rp-tax-split">{ratesCard}<div className="rp-tax-side">{channelCard}</div></div>}
      {part === "filings" && filings}
    </>
  );
}

/** A period's name in the Period menu and pills: "Q4 2026 · open" while the quarter is still running. */
const periodLabel = (p: TaxPeriod) => (p.quarter && p.open ? `${p.label} · open` : p.label);

function RemitTile({ period, model, money, pending, now }: { period: TaxPeriod; model: TaxPeriodModel; money: (c: number) => string; pending: string | null; now: number }) {
  const due = period.quarter ? dueOf(period, now) : null;
  const short = period.quarter ? period.label.split(" ")[0] : "this year";
  return (
    <div className="rp-tax-tile" data-tone="mint">
      <p className="rp-tax-tile-label">Tax to remit · {short}</p>
      <p className="rp-tax-tile-value">{pending ?? money(model.taxCents)}</p>
      {due && <p className="rp-tax-tile-due">{due.daysLeft >= 0 ? `Due ${dayWords(due.due)} · ${due.daysLeft} ${due.daysLeft === 1 ? "day" : "days"} left` : `Was due ${dayWords(due.due)}`}</p>}
      {due && (
        <div className="rp-tax-progress">
          <div className="rp-tax-bar" role="progressbar" aria-label="How far through the quarter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={due.through}><span style={{ width: `${due.through}%` }} /></div>
          <p className="rp-tax-tile-foot">{period.open ? `Quarter ${due.through}% through` : "Quarter ended"}</p>
        </div>
      )}
      {!due && <p className="rp-tax-tile-foot">{period.open ? "Website sales tax since January 1" : `Website sales tax for ${period.start.slice(0, 4)}`}</p>}
      <TileArt name="bank" corner />
    </div>
  );
}

function ChannelBars({ model, money }: { model: TaxPeriodModel; money: (c: number) => string }) {
  const max = Math.max(1, ...model.channels.map((c) => c.taxCents ?? 0));
  return (
    <ul className="rp-tax-bars">
      {model.channels.map((c) => (
        <li key={c.id}>
          <span>{c.name}</span>
          <div className="rp-tax-bar" aria-hidden="true"><span style={{ width: `${Math.round(((c.taxCents ?? 0) / max) * 100)}%` }} /></div>
          <strong>{c.taxCents === null ? <span className="rp-tax-sub" title={`${money(c.salesCents)} in sales`}>Not recorded</span> : money(c.taxCents)}</strong>
        </li>
      ))}
    </ul>
  );
}

/** Marking a quarter filed (or not), shared by Past filings and the header's Mark period filed. */
function useFiling(now: number, onTaxCenter?: (taxCenter: Record<string, unknown>) => void) {
  const [note, setNote] = useState<SaveNote | null>(null);
  const [busy, setBusy] = useState("");
  const mark = async (id: string, taxCents: number, filed: boolean) => {
    setBusy(id); setNote({ tone: "busy", text: "Saving…" });
    const result = await saveTaxCenter((current) => {
      const next = { ...(current || {}) } as Row;
      const all = { ...filingsOf(next) };
      if (filed) all[id] = { filedAt: new Date(now).toISOString(), taxCents };
      else delete all[id];
      next.filings = all;
      return next;
    }, filed ? "Marked as filed." : "Marked as not filed.");
    setBusy(""); setNote(result.note);
    if (result.ok && result.taxCenter) onTaxCenter?.(result.taxCenter);
  };
  return { note, busy, mark };
}
type Filing = ReturnType<typeof useFiling>;

function PastFilings({ orders, ledgerRows, states, taxCenter, currency, now, money, filing }: {
  orders: Row[] | null; ledgerRows: Row[]; states: Record<string, Row>; taxCenter: Row | null; currency: string; now: number;
  money: (c: number) => string; filing: Filing | null;
}) {
  const own = useFiling(now);
  const { note, busy, mark } = filing ?? own;
  const filings = filingsOf(taxCenter);
  const quarters = pastQuarters(3, now).map((p) => ({
    period: p,
    taxCents: orders ? taxPeriodModel({ orders, ledgerRows, states, period: p, currency }).taxCents : null,
    filed: filings[p.id] || null,
  }));
  const onTaxCenter = !!filing;
  return (
    <SectionCard title="Past filings" collapsible={false}>
      <ul className="rp-tax-filings">
        {quarters.map((q) => (
          <li key={q.period.id}>
            <div>
              <strong>{q.period.label}</strong>
              <span className="rp-tax-sub">Tax {q.filed ? money(q.filed.taxCents) : q.taxCents === null ? "…" : money(q.taxCents)}</span>
            </div>
            {/* Mockup (5 December 2026): a mint Filed pill, an apricot Mark filed pill; Undo waits behind ⋯. */}
            {q.filed
              ? <span className="rp-tax-filed"><span className="rp-rc-tag" data-tone="mint">Filed</span>{onTaxCenter && <ActionMenu label={`More for ${q.period.label}`} actions={[{ label: "Mark as not filed", onSelect: () => void mark(q.period.id, 0, false) }]} />}</span>
              : onTaxCenter && q.taxCents !== null
                ? <button type="button" className="rp-tax-markfiled" onClick={() => void mark(q.period.id, q.taxCents!, true)} disabled={!!busy}>Mark filed</button>
                : <span className="rp-rc-tag">{q.taxCents === null ? "Counting…" : "Not filed"}</span>}
          </li>
        ))}
      </ul>
      {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
    </SectionCard>
  );
}
