// Tax & Bookkeeping › Tax centre (round two, 24 December 2026, Julian's approved drawing): the tax dates on one line, then
// Sales tax or Income tax. This file puts the parts together and saves; the parts are TaxDatesCard, SalesTaxView and
// IncomeTaxView. Notes: docs/agent-notes/admin/2026-12-24-tax-bookkeeping-round-two.md.
import { useMemo, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { FilterTabs } from "../riso/board";
import { SHOP_COUNTRY } from "../moneySign";
import { useShopWords } from "../shopWords";
import { US_STATE_RATES, salesTaxSetupOf } from "../../../shared/salesTaxSetup";
import { incomeTaxSetupOf, taxDates, type TaxCountry, type TaxDate } from "../../../shared/taxDates";
import { IncomeTaxView } from "./IncomeTaxView";
import { withDateDone } from "./incomeTax";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { homeProvince, nexusAmount, permitWatch, salesTaxReturns } from "./salesTaxReturns";
import { mainReturn } from "./salesTaxFigures";
import { SalesTaxView } from "./SalesTaxView";
import { TaxDateDialog, TaxDatesCard, type ShownDate } from "./TaxDatesCard";
import { shortDay } from "./taxDateWords";
import type { InPersonTax } from "./inPersonTax";
import { nextInstalment, ReturnDialog, SalesTaxReturnsCard } from "./TaxReturnsCard";
import type { TaxSeasonInput } from "./taxSeason";
import { slipsComing } from "./yearSlips";
import "./taxTop.css";
import "./moneyInOut.css";
import "./expenses.css";
import "./taxCentre.css";

type Row = Record<string, any>;
type Tab = "sales" | "income";

export function TaxCentreView({ settings, orders, ledgerRows, input, year, currency, now, today, services, inPerson, onTaxCenter, onOpen }: {
  settings: Row | null; orders: Row[] | "loading" | "failed"; ledgerRows: Row[]; input: TaxSeasonInput; year: string; currency: string; now: number; today: string; services: boolean; /** Tax on till and fair sales, as it is counted now. */ inPerson: InPersonTax | null;
  /** Missing for the accountant, who changes nothing. */ onTaxCenter?: (taxCenter: Row) => void; onOpen?: (page: string) => void;
}) {
  const w = useShopWords();
  const tc = (input.taxCenter || null) as Row | null, states = input.states as Record<string, Row>;
  const setup = salesTaxSetupOf(settings), registered = setup?.registered === true, ready = Array.isArray(orders) && !!settings;
  const [tab, setTab] = useState<Tab>("sales");
  const [openKey, setOpenKey] = useState(""), [openDate, setOpenDate] = useState<TaxDate | null>(null);
  const [note, setNote] = useState<SaveNote | null>(null), [undo, setUndo] = useState(""), [busy, setBusy] = useState(false);
  const thisYear = today.slice(0, 4), money = (cents: number) => fmt(cents / 100, currency);

  const returns = useMemo(() => (ready && registered && setup ? salesTaxReturns({ setup, home: homeProvince(settings), services, orders: orders as Row[], ledgerRows, states, taxCenter: tc, currency, now, inPerson }, year === thisYear ? 6 : 24) : []),
    [ready, registered, setup, settings, services, orders, ledgerRows, states, tc, currency, now, inPerson, year, thisYear]);
  const main = useMemo(() => mainReturn(returns, year, thisYear), [returns, year, thisYear]);
  const open = returns.find((r) => r.key === openKey) || null;
  const watch = useMemo(() => {
    if (!ready || setup?.country !== "US") return null;
    const lines = permitWatch(orders as Row[], setup, now, (code) => US_STATE_RATES[code] === 0);
    return lines.length ? lines.map((l) => `${l.name}: ${nexusAmount(l, money)}${l.over ? ", you may need a permit there" : ""}`).join(". ") : null;
  }, [ready, setup, orders, now, currency]);

  async function save(mutate: (t: Row | null) => Row, done: string): Promise<boolean> {
    if (!onTaxCenter || busy) return false;
    setBusy(true); setUndo(""); setNote({ tone: "busy", text: "Saving…" });
    const res = await saveTaxCenter(mutate, done);
    setBusy(false); setNote(res.note);
    if (res.ok && res.taxCenter) onTaxCenter(res.taxCenter);
    return res.ok;
  }

  const country = SHOP_COUNTRY as TaxCountry;
  const income = incomeTaxSetupOf(tc);
  const slips = useMemo(() => slipsComing({ books: input.books as Row[], states, taxCenter: tc }, country, Number(thisYear)), [input.books, states, tc, country, thisYear]);
  const dates = useMemo<ShownDate[]>(() => {
    const byKey = new Map(returns.map((r) => [r.key, r]));
    const list: Array<ShownDate & { due: string }> = taxDates({ country, taxCenter: tc, salesTax: setup, slips, now }).map((d) => {
      const r = d.returnKey ? byKey.get(d.returnKey) : undefined;
      return { key: d.id, due: d.due, now: d.late, day: d.late ? "Now" : shortDay(d.due, thisYear), text: `${r ? d.title.replace("Send ", `Send ${place(r)}`) : d.title}${r && r.netCents > 0 ? `, ${money(r.netCents)}` : ""}`,
        onOpen: d.returnKey ? (r ? () => setOpenKey(r.key) : undefined) : () => setOpenDate(d) };
    });
    // Sent but not paid, and the quarter payments of a yearly return: money that leaves on a day of its own.
    for (const r of returns) {
      const owed = Math.max(0, (r.saved.netCents ?? r.netCents) - r.paidCents), next = nextInstalment(r);
      if (r.state === "filed" && owed) list.push({ key: `pay:${r.key}`, due: r.period.due, now: r.period.due <= today, day: r.period.due <= today ? "Now" : shortDay(r.period.due, thisYear), text: `Pay ${place(r)}${r.period.label} ${taxName(r.office.tax)}, ${money(owed)}`, onOpen: () => setOpenKey(r.key) });
      if (next) list.push({ key: `part:${r.key}`, due: next.due, now: next.due < today, day: next.due < today ? "Now" : shortDay(next.due, thisYear), text: `Pay part of your ${place(r)}${r.period.label} ${taxName(r.office.tax)}, ${money(next.cents)}`, onOpen: () => setOpenKey(r.key) });
    }
    return list.sort((a, b) => Number(b.now) - Number(a.now) || a.due.localeCompare(b.due));
  }, [returns, country, tc, setup, slips, now, today, thisYear, currency]);

  const makersWord = w("Authors’ shares");
  return (
    <>
      <TaxDatesCard dates={dates} loading={orders === "loading"} ask={!income.runs && onTaxCenter && tab !== "income" ? { text: "Say what you run and your income tax dates join this line.", label: "Add them", onClick: () => setTab("income") } : undefined} />
      <div className="rp-tc-bar"><FilterTabs<Tab> label="Which tax" value={tab} onChange={setTab} tabs={[{ id: "sales", label: "Sales tax" }, { id: "income", label: "Income tax" }]} />
        {onTaxCenter && <a className="rp-btn rp-btn-secondary rp-btn-sm" href="#settings/taxes">Tax settings</a>}</div>
      {note && note.tone !== "busy" && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}{undo && note.tone === "ok" && <> <button type="button" className="rp-tc-link" onClick={() => void save((t) => withDateDone(t, undo, ""), "It’s back on your dates.")}>Undo</button></>}</p>}
      {tab === "income" ? <IncomeTaxView input={input} year={year} today={today} taxComesBack={country === "CA" && registered && setup?.method !== "quick"} sharesWord={makersWord} money={(n) => fmt(n, currency)} busy={busy} onSave={onTaxCenter ? save : undefined} onOpen={onOpen} />
        : ready && registered ? <SalesTaxView returns={returns} main={main} year={year} orders={orders as Row[]} ledgerRows={ledgerRows} states={states} taxCenter={tc} settings={settings} currency={currency} watch={watch} busy={busy} inPerson={inPerson} onTaxCenter={onTaxCenter} onOpen={setOpenKey} onSaveTax={onTaxCenter ? save : undefined} />
        : <SalesTaxReturnsCard settings={settings} orders={settings ? orders : "loading"} ledgerRows={ledgerRows} states={states} taxCenter={tc} currency={currency} now={now} services={services} onTaxCenter={onTaxCenter} />}
      {open && <ReturnDialog key={open.key} r={open} money={money} onClose={() => setOpenKey("")} onTaxCenter={onTaxCenter} />}
      {openDate && <TaxDateDialog date={openDate} busy={busy} onClose={() => setOpenDate(null)}
        onDone={onTaxCenter ? async () => { const id = openDate.id; if (await save((t) => withDateDone(t, id, new Date().toISOString()), "Ticked off.")) { setUndo(id); setOpenDate(null); } } : undefined} />}
    </>
  );
}

const place = (r: { office: { id: string; name: string } }) => (r.office.id === "ca-cra" ? "" : `${r.office.name} `);
/** "GST/HST" stays as it is; "Sales tax" reads as words in the middle of a sentence. */
const taxName = (tax: string) => (/^[A-Z][a-z]/.test(tax) ? tax.toLowerCase() : tax);
