// Tax & Bookkeeping › Tax centre › Sales tax (round two, 24 December 2026, Julian's approved drawing): the return that comes
// next in three figures with what still needs a look, the others beside it, and the tax by place. The return itself, its
// line numbers, filing and paying open in the window they always had (TaxReturnsCard.tsx). Figures: salesTaxReturns.ts.
import { Paperclip, Percent, ReceiptText } from "lucide-react";
import { useMemo, useState } from "react";
import { fmt } from "@stockroom/money.js";
import type { BookkeepingOrder } from "../../../shared/bookkeeping";

import { BoardTile } from "../riso/board";
import { DataTable, Dialog, EmptyState, GhostButton, PrimaryButton, SecondaryButton, SectionCard } from "../riso/components";
import { CheckLine } from "./MoneyOverview";
import { nextInstalment, STATE } from "./TaxReturnsCard";
import { behindReturn, lastPaid, otherReturns, sentOrNow, taxBoxes, untaxedCosts, withCostTax, type Behind, type UntaxedCost } from "./salesTaxFigures";
import type { OfficeReturn } from "./salesTaxReturns";
import { movedWords, shortDay } from "./taxDateWords";
import { taxPeriodModel, websiteLines, type TaxPeriod } from "./taxPeriods";
import { AmountInput } from "../riso/AmountInput";
import type { InPersonTax } from "./inPersonTax";
import { InPersonTaxDialog } from "./InPersonTaxDialog";

type Row = Record<string, any>;
const MORE = 5;

export function SalesTaxView({ returns, main, year, orders, ledgerRows, states, taxCenter, settings, currency, watch, busy, inPerson, onTaxCenter, onOpen, onSaveTax }: {
  returns: OfficeReturn[]; main: OfficeReturn | null; year: string; orders: Row[]; ledgerRows: Row[]; states: Record<string, Row>; taxCenter: Row | null; settings: Row | null; currency: string;
  /** A US shop's states near the point where a permit is needed. */ watch?: string | null; busy: boolean; /** Tax on till and fair sales, as it is counted now. */ inPerson: InPersonTax | null; /** Missing for the accountant. */ onTaxCenter?: (tc: Row) => void;
  onOpen: (key: string) => void; /** Saves the tax typed on costs; missing for the accountant. */ onSaveTax?: (mutate: (tc: Row | null) => Row, done: string) => Promise<boolean>;
}) {
  const [behind, setBehind] = useState(false), [adding, setAdding] = useState(false), [rating, setRating] = useState(false), [all, setAll] = useState(false);
  const money = (cents: number) => fmt(cents / 100, currency);
  const others = useMemo(() => otherReturns(returns, main, year), [returns, main, year]);
  const period = useMemo<TaxPeriod | null>(() => (main ? { id: main.period.id, label: main.period.label, start: main.period.start, end: main.period.end, open: main.period.open, quarter: false } : null), [main]);
  const model = useMemo(() => (period ? taxPeriodModel({ orders: orders as BookkeepingOrder[], ledgerRows, states, period, currency, inPerson: main?.inPersonTax ? { rule: main.inPersonTax, items: inPerson?.items } : null }) : null), [orders, ledgerRows, states, period, currency, main, inPerson]);
  const missing = useMemo(() => (main ? untaxedCosts(taxCenter, main, settings, currency) : { rows: [], about: 0 }), [taxCenter, main, settings, currency]);
  if (!main || !model || !period) return <SectionCard title="Sales tax" collapsible={false}><EmptyState inline title={`No returns in ${year}`} description="Pick another year at the top of the page." /></SectionCard>;

  const thisYear = String(new Date().getFullYear()), moved = movedWords(main.period.due, main.period.named);
  const noTax = model.checks.find((c) => c.id === "no-tax"), faceToFace = model.checks.filter((c) => c.id.startsWith("in-person"));
  const shown = all ? others : others.slice(0, MORE), next = nextInstalment(main);
  const unpaid = others.find((r) => r.state === "filed");
  const about = Math.round(missing.about);
  return (
    <>
      <section className="rp-board rp-tc-top" data-alone={others.length ? undefined : ""} aria-label="Your sales tax returns">
        <BoardTile title={main.period.label} tone="mint" aside={`${main.office.id === "ca-cra" ? main.office.tax : main.office.name}, ${main.saved.filedAt ? `sent ${shortDay(main.saved.filedAt.slice(0, 10), thisYear)}` : `${main.state === "overdue" ? "was due" : "due"} ${shortDay(main.period.due, thisYear)}${moved ? ` (${moved})` : ""}`}`}>
          <dl className="rp-tc-boxes">{taxBoxes(main).map((b) => <div key={b.id} data-total={b.total || undefined}><dt>{b.label}</dt><dd>{money(b.cents)}</dd></div>)}</dl>
          <ul className="rp-ov-checks">
            {noTax && <CheckLine ok={noTax.done} text={noTax.done ? "Every website sale has tax on it" : noTax.text} />}
            {model.refunds > 0 && <CheckLine ok text={`Tax on ${model.refunds} ${model.refunds === 1 ? "refund" : "refunds"} taken off`} />}
            {faceToFace.map((c) => <CheckLine key={c.id} ok={c.done} text={c.text} action={c.id === "in-person-tax" && onTaxCenter && !main.saved.filedAt ? <SecondaryButton size="sm" onClick={() => setRating(true)}>Change</SecondaryButton> : undefined} />)}
            {!!main.missedInPersonCents && <CheckLine ok={false} text={`Sent without the tax on till and fair sales, about ${money(main.missedInPersonCents)}`} />}
            {missing.rows.length > 0 && <CheckLine ok={false} text={`${missing.rows.length} ${missing.rows.length === 1 ? "cost has" : "costs have"} no tax typed in${about >= 1 ? `, about ${fmt(about, currency).replace(/\.00$/, "")} back to you` : ""}`}
              action={onSaveTax ? <SecondaryButton size="sm" onClick={() => setAdding(true)}>Add it</SecondaryButton> : undefined} />}
            {main.period.open && <CheckLine ok={false} text={`It ends ${shortDay(main.period.end, thisYear)}, so the figures still grow`} />}
            {main.changedCents !== 0 && <CheckLine ok={false} text={`Changed by ${money(Math.abs(main.changedCents))} since you sent it`} />}
            {next && <CheckLine ok={false} text={`Pay ${money(next.cents)} of it by ${shortDay(next.due, thisYear)}`} />}
          </ul>
          <div className="rp-btile-foot">
            <PrimaryButton onClick={() => onOpen(main.key)}>See the return</PrimaryButton>
            <SecondaryButton onClick={() => setBehind(true)}>What makes up these figures</SecondaryButton>
          </div>
        </BoardTile>
        {others.length > 0 && <BoardTile title={others.some((r) => !r.saved.filedAt) ? "Other returns" : "Past returns"} phone>
          <ul className="rp-tc-past">
            {shown.map((r) => {
              const paid = lastPaid(r.saved);
              return <li key={r.key}><button type="button" onClick={() => onOpen(r.key)}>
                <span><b>{r.period.label}</b><small>{r.office.id === "ca-cra" ? "" : `${r.office.name}. `}{r.saved.filedAt ? `Sent ${shortDay(r.saved.filedAt.slice(0, 10), thisYear)}${paid ? `, paid ${shortDay(paid, thisYear)}` : ""}` : `Due ${shortDay(r.period.due, thisYear)}`}</small></span>
                <span><b>{sentOrNow(r) < 0 ? `${money(-sentOrNow(r))} back` : money(sentOrNow(r))}</b><em data-tone={TAG[r.state] || undefined}>{STATE[r.state].words(r).replace("Filed, not paid", "Not paid").replace("Filed and paid", "Paid").replace("Filed, refund coming", "Refund coming")}</em></span>
              </button></li>;
            })}
          </ul>
          {(others.length > MORE || unpaid) && <div className="rp-btile-foot">
            {unpaid && onSaveTax && <SecondaryButton size="sm" onClick={() => onOpen(unpaid.key)}>Record a payment</SecondaryButton>}
            {others.length > MORE && <GhostButton size="sm" onClick={() => setAll((v) => !v)}>{all ? "Show fewer" : `Show all ${others.length}`}</GhostButton>}
          </div>}
        </BoardTile>}
      </section>
      <SectionCard title="Tax by place" flush collapsible={false} actions={<span className="rp-ov-aside">{main.period.label}</span>}>
        <DataTable stackOnPhone caption={`Tax by place, ${main.period.label}`} rowKey={(r) => r.id} rows={model.rates} empty={<EmptyState inline title="No sales in this period yet" />}
          columns={[
            { key: "r", header: "Rate", lead: true, render: (r) => <>{r.name}<span className="rp-tax-sub">{r.note}</span></> },
            { key: "n", header: "Sold", numeric: true, render: (r) => money(r.netCents) },
            { key: "t", header: "Tax", phone: "end", numeric: true, render: (r) => <strong>{money(r.taxCents)}</strong> },
          ]} />
        {watch && <p className="rp-tax-sub rp-tax-watch" role="status">{watch}</p>}
      </SectionCard>
      {behind && <BehindDialog label={main.period.label} showCosts={main.office.id === "ca-cra" && !main.quick} {...behindReturn(websiteLines(orders as BookkeepingOrder[], period, currency), taxCenter, period.start, period.end, model.inPersonDays)} money={money} onClose={() => setBehind(false)} />}
      {rating && onTaxCenter && <InPersonTaxDialog taxCenter={taxCenter} onTaxCenter={onTaxCenter} onClose={() => setRating(false)} />}
      {adding && onSaveTax && <AddTaxDialog rows={missing.rows} busy={busy} onClose={() => setAdding(false)}
        onSave={async (typed) => { if (await onSaveTax((tc) => withCostTax(tc, typed), "Saved. The return is worked out again.")) setAdding(false); }} />}
    </>
  );
}

const TAG: Partial<Record<OfficeReturn["state"], string>> = { overdue: "apricot", filed: "apricot", due: "apricot", paid: "mint", refund: "mint" };

/** Every sale and cost behind a return, so a figure that looks wrong can be followed to the line it came from. */
function BehindDialog({ label, sales, costs, showCosts, money, onClose }: { label: string; sales: Behind[]; costs: Behind[]; showCosts: boolean; money: (cents: number) => string; onClose: () => void }) {
  const [side, setSide] = useState<"sales" | "costs">("sales"), [many, setMany] = useState(false);
  const rows = side === "sales" ? sales : costs, shown = many ? rows : rows.slice(0, 40);
  return (
    <Dialog open onClose={onClose} title={`What makes up ${label}`} mark={{ icon: <ReceiptText size={20} />, tone: "mint" }} footer={<SecondaryButton onClick={onClose}>Close</SecondaryButton>}>
      {showCosts && <div className="rp-ov-pills" role="group" aria-label="Show">
        <button type="button" aria-pressed={side === "sales"} onClick={() => { setSide("sales"); setMany(false); }}>Sales</button>
        <button type="button" aria-pressed={side === "costs"} onClick={() => { setSide("costs"); setMany(false); }}>Costs with tax</button>
      </div>}
      {rows.length ? <table className="rp-tc-behind"><thead><tr><th scope="col">{side === "sales" ? "Sale" : "Cost"}</th><th scope="col">Amount</th><th scope="col">Tax</th></tr></thead>
        <tbody>{shown.map((r) => <tr key={r.id}><td>{r.name}<small>{shortDay(r.date)}</small></td><td>{money(r.cents)}</td><td>{money(r.taxCents)}</td></tr>)}</tbody>
      </table> : <EmptyState inline title={side === "sales" ? "No sales in this period" : "No costs with tax typed in"} />}
      {rows.length > shown.length && <GhostButton size="sm" onClick={() => setMany(true)}>Show all {rows.length}</GhostButton>}
    </Dialog>
  );
}

/** The costs with no tax typed in, each with its receipt and a box: one save for the lot. */
function AddTaxDialog({ rows, busy, onSave, onClose }: { rows: UntaxedCost[]; busy: boolean; onSave: (typed: Record<string, string>) => void; onClose: () => void }) {
  const [typed, setTyped] = useState<Record<string, string>>({});
  const filled = Object.fromEntries(Object.entries(typed).filter(([, v]) => v === "none" || Number(v) > 0));
  const wrong = rows.find((r) => Number(typed[r.id]) >= r.amount);
  return (
    <Dialog open onClose={onClose} title="Tax you paid on your costs" mark={{ icon: <Percent size={20} />, tone: "mint" }} description="Type what the receipt says. You get it back on this return."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton busy={busy} disabled={!Object.keys(filled).length || !!wrong} onClick={() => onSave(filled)}>Save</PrimaryButton></>}>
      <ul className="rp-tc-costs">
        {rows.slice(0, 60).map((r) => {
          const none = typed[r.id] === "none", over = Number(typed[r.id]) >= r.amount;
          return <li key={r.id}>
            <span><b>{r.desc}</b><small>{[r.vendor, shortDay(r.date), fmt(r.amount, r.currency)].filter(Boolean).join(", ")}{/^(https?:|\/)/.test(r.receipt) && <a href={r.receipt} target="_blank" rel="noreferrer"><Paperclip size={12} aria-hidden /> Receipt</a>}</small>{over && <small data-tone="error" role="alert">The tax is part of the price, so it must be less.</small>}</span>
            {none ? <span className="rp-tc-none">No tax on it <button type="button" className="rp-tc-link" onClick={() => setTyped((t) => ({ ...t, [r.id]: "" }))}>Undo</button></span> : <>
              <AmountInput className="rp-input" type="number" inputMode="decimal" min={0} step="0.01" aria-label={`Tax on ${r.desc}`} value={typed[r.id] || ""} onChange={(e) => { const v = e.target.value; setTyped((t) => ({ ...t, [r.id]: v })); }} />
              <span className="rp-tc-quick"><button type="button" className="rp-tc-link" onClick={() => setTyped((t) => ({ ...t, [r.id]: r.guess.toFixed(2) }))}>Use {r.guess.toFixed(2)}</button><button type="button" className="rp-tc-link" onClick={() => setTyped((t) => ({ ...t, [r.id]: "none" }))}>No tax</button></span></>}
          </li>;
        })}
      </ul>
    </Dialog>
  );
}
