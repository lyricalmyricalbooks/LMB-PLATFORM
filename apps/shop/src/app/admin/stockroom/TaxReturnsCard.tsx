// Tax centre › Returns (Sales tax + Tax centre plan, steps 5 to 9, 5 December 2026): one row per return the shop owes,
// most urgent first, each opening its plain return (with the CRA's line numbers on a switch), Copy, I filed it and I paid
// it. Changes found after filing say where they go. A shop that doesn't collect tax sees only the watch and one button.
// Figures from salesTaxReturns.ts; saves through saveTaxCenter (WRITING.md).
import { fmt, fmtWhole } from "@stockroom/money.js";
import { useMemo, useState } from "react";
import { DataTable, Dialog, EmptyState, GhostButton, PrimaryButton, SecondaryButton, SectionCard, StatusBadge, TextField, Toggle, type BadgeTone } from "../riso/components";
import { US_STATE_RATES, salesTaxSetupOf } from "../../../shared/salesTaxSetup";
import { shopDayLabel } from "../discountDescribe";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { pastQuarters, taxPeriodModel } from "./taxPeriods";
import {
  costsMissingTax, homeProvince, nexusAmount, permitWatch, returnText, salesTaxReturns, smallSupplierWatch, withCorrected, withFiled, withPayment, withUnfiled,
  type OfficeReturn, type ReturnState,
} from "./salesTaxReturns";

type Row = Record<string, any>;

export const STATE: Record<ReturnState, { tone: BadgeTone; words: (r: OfficeReturn) => string }> = {
  upcoming: { tone: "neutral", words: () => "Running" },
  nothing: { tone: "neutral", words: () => "Nothing to pay, still file" },
  due: { tone: "warning", words: (r) => (r.daysLeft === 0 ? "Due today" : `Due in ${r.daysLeft} ${r.daysLeft === 1 ? "day" : "days"}`) },
  overdue: { tone: "danger", words: () => "Overdue" },
  filed: { tone: "info", words: (r) => (r.paidCents ? "Part paid" : "Filed, not paid") },
  paid: { tone: "success", words: () => "Filed and paid" },
  refund: { tone: "success", words: () => "Filed, refund coming" },
};
const URGENCY: Record<ReturnState, number> = { overdue: 0, due: 1, nothing: 2, filed: 3, upcoming: 4, refund: 5, paid: 6 };

/** The next instalment not covered by what was paid so far toward a yearly return, or null. */
export function nextInstalment(r: OfficeReturn): { due: string; cents: number } | null {
  let covered = r.paidCents;
  for (const i of r.instalments || []) {
    if (covered >= i.cents) { covered -= i.cents; continue; }
    return { due: i.due, cents: i.cents - Math.max(0, covered) };
  }
  return null;
}

/** The rows worth showing: everything not settled, each office's running period, and its latest settled one. */
export function returnsShown(all: OfficeReturn[]): OfficeReturn[] {
  const shown: OfficeReturn[] = [];
  const seenSettled = new Set<string>();
  for (const r of all) {
    const settled = r.state === "paid" || r.state === "refund";
    if (settled && !r.changedCents) { if (seenSettled.has(r.office.id)) continue; seenSettled.add(r.office.id); }
    if (r.state === "nothing" && shown.some((x) => x.office.id === r.office.id && x.state === "nothing")) continue;
    shown.push(r);
  }
  return shown.sort((a, b) => (URGENCY[a.state] - URGENCY[b.state]) || a.period.due.localeCompare(b.period.due));
}

export function SalesTaxReturnsCard({ settings, orders, ledgerRows, states, taxCenter, currency, now, services, onTaxCenter }: {
  settings: Row | null; orders: Row[] | "loading" | "failed"; ledgerRows: Row[]; states: Record<string, Row>; taxCenter: Row | null;
  currency: string; now: number; services: boolean; onTaxCenter?: (taxCenter: Record<string, unknown>) => void;
}) {
  const setup = salesTaxSetupOf(settings);
  const ready = Array.isArray(orders);
  const money = (cents: number) => fmt(cents / 100, currency);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const all = useMemo(() => (ready && setup?.registered
    ? salesTaxReturns({ setup, home: homeProvince(settings), services, orders: orders as Row[], ledgerRows, states, taxCenter, currency, now })
    : []), [ready, setup, settings, services, orders, ledgerRows, states, taxCenter, currency, now]);
  const rows = useMemo(() => returnsShown(all), [all]);
  const open = all.find((r) => r.key === openKey) || null;

  // The watches (plan step 8): $30,000 for a Canadian shop that isn't registered; states near their limit for a US one.
  const watched = useMemo((): { text: string; share?: number } | null => {
    if (!ready) return null;
    if (setup?.country === "US" || (!setup && currency === "USD")) {
      const lines = permitWatch(orders as Row[], setup, now, (code) => US_STATE_RATES[code] === 0);
      return lines.length ? { text: lines.map((l) => `${l.name}: ${nexusAmount(l, money)}${l.over ? ", you may need a permit there" : ""}`).join(" · ") } : null;
    }
    if (!setup?.registered) {
      const quarters = pastQuarters(4, now).reverse().map((p) => { const m = taxPeriodModel({ orders: orders as Row[], ledgerRows, states, period: p, currency }); return m.salesCents + m.deliveryCents; });
      const w = smallSupplierWatch(quarters);
      const share = Math.min(100, Math.round((w.cents / w.limit) * 100));
      return { share, text: w.over ? `Your sales in the last four quarters are ${money(w.cents)}, over ${fmtWhole(30000, currency)}. You need to register and charge GST/HST.`
        : `Your sales in the last four quarters are ${money(w.cents)} of ${fmtWhole(30000, currency)}. Past that you'll need to charge GST/HST.` };
    }
    return null;
  }, [ready, setup, orders, ledgerRows, states, currency, now]);
  // Costs with no tax entered on the newest return not filed yet (CRA only): the tax on them would come back.
  const missing = useMemo(() => {
    const r = all.find((x) => x.office.id === "ca-cra" && !x.saved.filedAt);
    if (!r || r.quick) return null;
    const m = costsMissingTax(taxCenter, r.period.start, r.period.end);
    return m.count ? `${m.count} ${m.count === 1 ? "cost" : "costs"} from ${r.period.label} ${m.count === 1 ? "has" : "have"} no tax entered. Add the GST/HST from the receipt to get it back.` : null;
  }, [all, taxCenter]);
  const watch = [watched?.text, missing].filter(Boolean).join(" ") || null;

  if (!setup?.registered) {
    return (
      <SectionCard title="Sales tax" description="You don't collect sales tax yet." actions={<a className="rp-btn rp-btn-primary rp-btn-sm" href="#settings/taxes">Set up sales tax</a>} collapsible={false}>
        {watch ? <>
          {watched?.share !== undefined && <div className="rp-tax-bar rp-tax-watch-bar" aria-hidden="true"><span style={{ width: `${watched.share}%` }} /></div>}
          <p className="rp-tax-note" role="status">{watch}</p></> : <p className="rp-tax-note">{ready ? "We'll tell you here when your sales get close to the point where you need to." : "Counting your sales…"}</p>}
      </SectionCard>
    );
  }

  return (
    <SectionCard title="Returns" description="What you owe each tax office, and when." flush collapsible={false}>
      <DataTable stackOnPhone caption="Sales tax returns" rowKey={(r) => r.key} rows={rows} onRowClick={(r) => setOpenKey(r.key)}
        empty={<EmptyState inline title={orders === "loading" ? "Counting…" : orders === "failed" ? "Couldn't load your orders" : "No returns yet"} />}
        columns={[
          { key: "o", header: "Tax office", lead: true, render: (r) => <>{r.office.name}<span className="rp-tax-sub">{r.office.tax} · {r.period.label}</span></> },
          { key: "d", header: "Due", phone: "label", render: (r) => shopDayLabel(r.period.due) },
          { key: "a", header: "Amount", numeric: true, render: (r) => <strong>{r.netCents < 0 ? `${money(-r.netCents)} back` : money(r.netCents)}</strong> },
          { key: "s", header: "State", render: (r) => <>{<StatusBadge tone={STATE[r.state].tone}>{STATE[r.state].words(r)}</StatusBadge>}{r.changedCents ? <span className="rp-tax-sub">Changed since you filed</span> : null}{nextInstalment(r) ? <span className="rp-tax-sub">Instalment due {shopDayLabel(nextInstalment(r)!.due)}</span> : null}</> },
        ]} />
      {watch && <p className="rp-tax-sub rp-tax-watch" role="status">{watch}</p>}
      {open && <ReturnDialog r={open} money={money} onClose={() => setOpenKey(null)} onTaxCenter={onTaxCenter} />}
    </SectionCard>
  );
}

export function ReturnDialog({ r, money, onClose, onTaxCenter }: {
  r: OfficeReturn; money: (cents: number) => string; onClose: () => void; onTaxCenter?: (taxCenter: Record<string, unknown>) => void;
}) {
  const cra = r.office.id === "ca-cra";
  const [numbers, setNumbers] = useState(false);
  const [step, setStep] = useState<"look" | "file" | "pay">("look");
  const [confirmation, setConfirmation] = useState("");
  const owed = Math.max(0, (r.saved.netCents ?? r.netCents) - r.paidCents);
  const next = nextInstalment(r);
  const [amount, setAmount] = useState((owed / 100).toFixed(2));
  const [note, setNote] = useState<SaveNote | null>(null);
  const [copied, setCopied] = useState(false);
  const at = () => new Date().toISOString();
  const save = async (mutate: (tc: Row | null) => Row, done: string) => {
    if (!onTaxCenter) return;
    setNote({ tone: "busy", text: "Saving…" });
    const res = await saveTaxCenter(mutate, done);
    setNote(res.note);
    if (res.ok && res.taxCenter) { onTaxCenter(res.taxCenter); setStep("look"); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(returnText(r, numbers || !cra, money)); setCopied(true); } catch { setNote({ tone: "error", text: "Couldn't copy. Select the figures and copy them yourself." }); }
  };
  const paid = Number(amount);
  const footer = step === "file" ? (
    <><SecondaryButton onClick={() => setStep("look")}>Back</SecondaryButton>
      <PrimaryButton busy={note?.tone === "busy"} onClick={() => void save((tc) => withFiled(tc, r, confirmation, at()), "Marked as filed.")}>Mark as filed</PrimaryButton></>
  ) : step === "pay" ? (
    <><SecondaryButton onClick={() => setStep("look")}>Back</SecondaryButton>
      <PrimaryButton busy={note?.tone === "busy"} disabled={!(paid > 0)} onClick={() => void save((tc) => withPayment(tc, r.key, Math.round(paid * 100), at()), "Payment noted.")}>Note payment</PrimaryButton></>
  ) : (
    <><SecondaryButton onClick={() => void copy()}>{copied ? "Copied" : "Copy figures"}</SecondaryButton>
      {!r.saved.filedAt && !r.period.open && onTaxCenter && <PrimaryButton onClick={() => setStep("file")}>I filed it</PrimaryButton>}
      {r.saved.filedAt && owed > 0 && onTaxCenter && <PrimaryButton onClick={() => setStep("pay")}>I paid it</PrimaryButton>}
      {!r.saved.filedAt && next && onTaxCenter && <PrimaryButton onClick={() => { setAmount((next.cents / 100).toFixed(2)); setStep("pay"); }}>I paid an instalment</PrimaryButton>}</>
  );
  return (
    <Dialog open onClose={onClose} title={`${r.office.name}, ${r.period.label}`} description={`${r.office.tax} · due ${shopDayLabel(r.period.due)}${r.quick ? " · Quick Method" : ""}`} footer={footer}
      footerStart={r.saved.filedAt && onTaxCenter && step === "look" ? <GhostButton size="sm" onClick={() => void save((tc) => withUnfiled(tc, r.key), "Marked as not filed.")}>Mark as not filed</GhostButton> : undefined}>
      {step === "look" && <>
        {cra && <Toggle label="Show the CRA's line numbers" checked={numbers} onChange={setNumbers} />}
        <dl className="rp-tax-return">
          {r.lines.map((l) => (
            <div key={l.id} data-total={l.id === "net" || undefined}>
              <dt>{numbers && l.line ? <span className="rp-tax-return-line">{l.line}</span> : null}<span>{l.label}{l.hint && <small>{l.hint}</small>}</span></dt>
              <dd>{money(Math.abs(l.cents))}</dd>
            </div>
          ))}
        </dl>
        {r.saved.filedAt && <p className="rp-tax-sub">Filed {shopDayLabel(r.saved.filedAt.slice(0, 10))}{r.saved.confirmation ? `, confirmation ${r.saved.confirmation}` : ""}. {r.paidCents ? `Paid ${money(r.paidCents)}.` : ""}</p>}
        {r.changedCents !== 0 && (
          <div className="rp-tax-change" role="status">
            <span>{`Your figures changed by ${money(Math.abs(r.changedCents))} since you filed. `}{cra ? "It goes on your next return by itself." : "Send a correction to the state or province, then mark it here."}</span>
            {!cra && onTaxCenter && <PrimaryButton size="sm" onClick={() => void save((tc) => withCorrected(tc, r, at()), "Correction noted.")}>I sent a correction</PrimaryButton>}
          </div>
        )}
        {!!r.missedInPersonCents && <p className="rp-tax-sub">This one was sent before tax on till and fair sales was counted here. That tax comes to about {money(r.missedInPersonCents)}. If you didn’t send it another way, ask your accountant how to correct it. It isn’t added to a later return.</p>}
        {r.period.open && <p className="rp-tax-sub">This period is still running. The figures grow as you sell.</p>}
        {r.instalments?.length ? <p className="rp-tax-sub">You owed $3,000 or more last year, so the CRA asks for {money(r.instalments[0].cents)} each quarter: {r.instalments.map((i) => shopDayLabel(i.due)).join(", ")}. {r.paidCents ? `Paid so far ${money(r.paidCents)}. ` : ""}What you pay now comes off this return.</p> : null}
      </>}
      {step === "file" && <TextField label="Confirmation number (optional)" hint="The number the tax office gave you when you filed." value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />}
      {step === "pay" && <TextField label="Amount paid" type="number" inputMode="decimal" min={0} step="0.01" value={amount} hint={r.saved.filedAt ? `${money(owed)} left to pay. Paying in parts is fine.` : "It comes off this return when you file it."} onChange={(e) => setAmount(e.target.value)} />}
      {note && note.tone !== "busy" && <p className={`rp-tax-sub${note.tone === "error" ? " rp-tax-error" : ""}`} role="status">{note.text}</p>}
    </Dialog>
  );
}
