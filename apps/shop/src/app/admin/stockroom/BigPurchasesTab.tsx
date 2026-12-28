// Tax & Bookkeeping › Expenses › Big purchases: the things kept for years, what of each can still be claimed, and the window
// that says how one is claimed. The rules and sums are bigPurchases.ts.
import { Car, Hammer, Laptop, Package, type LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { fmtD } from "@stockroom/money.js";

import { ActionMenu, Dialog, EmptyState, GhostButton, PrimaryButton, SecondaryButton } from "../riso/components";
import { RowPic } from "../riso/board";
import { FormChoice, FormField, FormRow } from "../riso/FormKit";
import { dateFormat } from "../../../shared/dateFormats";
import { BIG_KINDS, bigOf, bigRows, bigYears, markBig, usualWay, type BigKind, type BigPurchase, type BigWay } from "./bigPurchases";
import { AmountInput } from "../riso/AmountInput";

type Row = Record<string, any>;
type Run = (mutate: (tc: Row | null) => Row, done: string) => Promise<void>;
const PIC: Record<BigKind, LucideIcon> = { equipment: Hammer, computer: Laptop, vehicle: Car, other: Package };
const month = (day: string) => dateFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));

export function BigPurchasesTab({ taxCenter, year, money, busy, run, onEdit }: {
  taxCenter: Row | null; year: string; money: (n: number) => string; busy: boolean; run?: Run; /** Opens the window for one cost (by its id). */ onEdit: (id: string) => void;
}) {
  const { rows, claim, left } = useMemo(() => bigRows(taxCenter, year), [taxCenter, year]);
  const [picking, setPicking] = useState(false);
  const add = run && <SecondaryButton size="sm" onClick={() => setPicking(true)}>Add a big purchase</SecondaryButton>;
  return (
    <>
      {rows.length ? <>
        <div className="rp-ex-lead"><p><b>{money(claim)}</b> to claim on your {year} income tax{left > 0 ? `, ${money(left)} left for later years` : ""}.</p>{add}</div>
        <ul className="rp-ex-list">
          {rows.map((r) => (
            <li key={r.id} className="rp-ex-row" data-tall="">
              <RowPic icon={PIC[r.big.kind]} tone={r.big.kind === "equipment" ? "apricot" : "sky"} />
              <div className="rp-ex-what"><b>{r.desc}</b><small>Bought {month(r.date)}{r.big.part < 100 ? `, ${r.big.part}% for the shop` : ""}</small></div>
              <div className="rp-ex-mid"><span>{r.noRate ? "Waiting for its exchange rate" : r.left > 0 ? `${money(r.left)} still to claim` : r.claim > 0 ? "All of it this year" : "All claimed"}</span></div>
              <div className="rp-ex-sum"><b>{money(r.claim)}</b><small>of {money(r.price)}</small></div>
              {run ? <ActionMenu label={`More for ${r.desc}`} actions={[{ label: "How it’s claimed", onSelect: () => onEdit(r.id) }, { label: "Make it an ordinary cost", onSelect: () => void run((tc) => markBig(tc, r.id, null), "It counts as an ordinary cost again.") }]} /> : <span />}
            </li>
          ))}
        </ul>
      </> : <EmptyState inline title="No big purchases" description="Equipment, a computer, a van: things you keep for years have their own rule on your income tax. The price still counts here on the day you paid." action={add} />}
      {picking && run && <PickCost taxCenter={taxCenter} money={money} busy={busy} onClose={() => setPicking(false)} onPick={(id) => { setPicking(false); onEdit(id); }} />}
    </>
  );
}

/** The biggest costs that aren't marked yet: the big purchase is nearly always one of them. */
function PickCost({ taxCenter, money, busy, onClose, onPick }: { taxCenter: Row | null; money: (n: number) => string; busy: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const costs = ((Array.isArray(taxCenter?.businessExpenses) ? taxCenter!.businessExpenses : []) as Row[]).filter((e) => e && !e.voided && e.capital !== true && !String(e.id).startsWith("card-fees-") && Number(e.baseAmount ?? e.amount) >= 100)
    .sort((a, b) => Number(b.baseAmount ?? b.amount) - Number(a.baseAmount ?? a.amount)).slice(0, 12);
  return (
    <Dialog open onClose={onClose} title="Which cost is it?" description="Your biggest costs so far. If it isn’t here, log it first with Log a cost." footer={<SecondaryButton onClick={onClose}>Close</SecondaryButton>}>
      {costs.length ? <ul className="rp-mo-picks">{costs.map((e) => <li key={String(e.id)}><button type="button" disabled={busy} onClick={() => onPick(String(e.id))}>
        <span><b>{String(e.desc || "A cost")}</b><small>{[e.vendor, fmtD(e.date)].filter(Boolean).join(", ")}</small></span><em>{money(Number(e.baseAmount ?? e.amount))}</em></button></li>)}</ul>
        : <p className="rp-money-note">No cost of 100 or more is logged yet.</p>}
    </Dialog>
  );
}

const WAY_WORDS: Array<{ value: BigWay; label: string }> = [{ value: "once", label: "All at once" }, { value: "rest", label: "A part each year" }, { value: "even", label: "The same each year" }];

export function BigDialog({ row, year, currency, money, busy, onClose, run }: { row: Row; year: string; currency: string; money: (n: number) => string; busy: boolean; onClose: () => void; run: Run }) {
  const date = String(row.date || "").slice(0, 10), was = bigOf(row);
  const start = (kind: BigKind): BigPurchase => ({ kind, name: "", part: 100, claimed: {}, ...usualWay(kind, date) });
  const [big, setBig] = useState<BigPurchase>(() => was || start("equipment"));
  const [part, setPart] = useState(String(big.part));
  const [rate, setRate] = useState(String(big.way === "even" ? big.rate : big.rate)), [first, setFirst] = useState(String(big.first));
  const [claims, setClaims] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(big.claimed).map(([y, n]) => [y, String(n)])));
  const [own, setOwn] = useState(Object.keys(big.claimed).length > 0);
  const usual = usualWay(big.kind, date), Mark = PIC[big.kind];
  const pickKind = (kind: BigKind) => { const u = usualWay(kind, date); setBig((b) => ({ ...b, kind, way: u.way })); setRate(String(u.rate)); setFirst(String(u.first)); };
  const pickWay = (way: BigWay) => { setBig((b) => ({ ...b, way })); if (way === "even") setRate("5"); else { setRate(String(usual.rate)); setFirst(String(usual.way === "rest" ? usual.first : usual.rate)); } };
  const n = (s: string) => { const v = parseFloat(s); return Number.isFinite(v) ? v : 0; };
  const next: BigPurchase = { ...big, part: Math.min(100, Math.max(1, n(part) || 100)), rate: n(rate) > 0 ? (big.way === "even" ? Math.round(n(rate)) || 1 : Math.min(100, n(rate))) : usual.rate, first: Math.min(100, n(first) || usual.first),
    claimed: own ? Object.fromEntries(Object.entries(claims).filter(([, v]) => v.trim() !== "").map(([y, v]) => [y, Math.max(0, n(v))])) : {} };
  const price = Number(row.baseAmount ?? row.amount) || 0, paid = Number(row.origAmount ?? row.amount) || 0;
  const cost = Math.round((price - (paid > 0 ? ((Number(row.taxPaid) || 0) / paid) * price : 0)) * 100) / 100;
  const last = String(Math.max(Number(year), Number(date.slice(0, 4))) + (big.way === "once" ? 0 : 2));
  const years = bigYears(next, cost, date, last);
  const problem = big.kind === "other" && !big.name.trim() ? "Say what it is." : "";
  const [asked, setAsked] = useState(false);
  const save = () => { if (problem) { setAsked(true); return; } onClose(); void run((tc) => markBig(tc, row.id, next), "Saved. It’s with your big purchases."); };
  return (
    <Dialog open onClose={onClose} title={String(row.desc || "A big purchase")} mark={{ icon: <Mark size={20} />, tone: "sky" }} description={`${money(price)}, bought ${fmtD(date)}. How it counts on your income tax.`}
      footerStart={was ? <GhostButton onClick={() => { onClose(); void run((tc) => markBig(tc, row.id, null), "It counts as an ordinary cost again."); }}>Ordinary cost</GhostButton> : undefined}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={save}>Save</PrimaryButton></>}>
      <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <FormRow>
          <FormField label="What is it?">{(p) => <select {...p} className="rp-select" value={big.kind} onChange={(e) => pickKind(e.target.value as BigKind)}>{BIG_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select>}</FormField>
          <FormField label="Used for the shop" suffix="%">{(p) => <input {...p} type="number" inputMode="numeric" min={1} max={100} value={part} onChange={(e) => setPart(e.target.value)} />}</FormField>
        </FormRow>
        {big.kind === "other" && <FormField label="In your own words" required empty={!big.name.trim()}>{(p) => <input {...p} value={big.name} onChange={(e) => setBig((b) => ({ ...b, name: e.target.value }))} />}</FormField>}
        <FormChoice label="How to claim it" value={big.way} onChange={pickWay} options={WAY_WORDS} />
        {big.way === usual.way && <p className="rp-money-note">{usual.why}</p>}
        {big.way === "rest" && <FormRow>
          <FormField label="First year" suffix="%">{(p) => <AmountInput {...p} type="number" inputMode="decimal" min={0} max={100} step="any" value={first} onChange={(e) => setFirst(e.target.value)} />}</FormField>
          <FormField label="Then each year" suffix="%" hint="Of what is left.">{(p) => <AmountInput {...p} type="number" inputMode="decimal" min={0} max={100} step="any" value={rate} onChange={(e) => setRate(e.target.value)} />}</FormField>
        </FormRow>}
        {big.way === "even" && <FormField label="Over how many years?">{(p) => <input {...p} type="number" inputMode="numeric" min={1} max={40} value={rate} onChange={(e) => setRate(e.target.value)} />}</FormField>}
        <table className="rp-ex-years"><caption>What you can claim, in {currency}</caption><thead><tr><th scope="col">Year</th><th scope="col">Claim</th><th scope="col">Left</th></tr></thead>
          <tbody>{years.map((y) => <tr key={y.year}><th scope="row">{y.year}</th>
            <td>{own ? <AmountInput className="rp-input" type="number" inputMode="decimal" min={0} step="0.01" aria-label={`Claimed in ${y.year}`} placeholder={y.typed ? undefined : y.claim.toFixed(2)} value={claims[y.year] ?? ""} onChange={(e) => { const v = e.target.value; setClaims((c) => ({ ...c, [y.year]: v })); }} /> : money(y.claim)}</td>
            <td>{money(y.left)}</td></tr>)}</tbody></table>
        {!own && <p className="rp-ex-own"><GhostButton size="sm" type="button" onClick={() => setOwn(true)}>I claimed another amount</GhostButton></p>}
        {asked && problem && <p className="rp-sr-save" data-tone="error" role="alert">{problem}</p>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
