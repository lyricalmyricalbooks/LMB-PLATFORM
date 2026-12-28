// Sell in person › Take payment: what is left to pay, the customer's credit, gift cards and reward, the tip, and how
// they pay the rest. Charge hands the sale to TillPage.tsx, which spends the credit on the server first.
import { useEffect, useMemo, useRef, useState } from "react";
import { CreditCard, Gift, ScanLine, Star, Wallet } from "lucide-react";

import { plainError } from "../plainError";
import { Dialog, PrimaryButton, SecondaryButton, Toggle } from "../riso/components";
import { FormChoice, FormField } from "../riso/FormKit";
import { SHOP_CURRENCY } from "../moneySign";
import { FREE_COPY, OTHER_METHODS, QUICK_CASH, SHEET_PAYS, cashChange, money, splitMethodText, toCents, totalText, type SheetPay, type TillTender } from "./till";
import { firstName, planUses, toggleUse, usables, partTenders, type TillCan, type TillCustomer, type Usable, type UsePart } from "./tillCounter";
import { TillRefusal, tillCounterApi } from "./tillCounterApi";
import { QUICK_TIP_PERCENTS, computeTipCents, validateSplitTender } from "./tillTender";
import { AmountInput } from "../riso/AmountInput";

export type PayExtra = { tipCents?: number; tenders?: TillTender[]; parts?: UsePart[] };
type SplitRow = { method: "Cash" | "Card" | "Stripe QR"; amount: string };
const SPLIT_METHODS = [{ value: "Cash", label: "Cash" }, { value: "Card", label: "Card reader" }, { value: "Stripe QR", label: "QR" }] as const;
const startRows = (): SplitRow[] => [{ method: "Cash", amount: "" }, { method: "Card", amount: "" }];

/** What each part of a split payment keeps: change comes out of the cash, and empty rows are dropped. */
function keptTenders(rows: SplitRow[], changeCents: number): TillTender[] {
  let change = changeCents;
  return rows.map((r) => {
    let cents = Math.max(0, toCents(Number(r.amount) || 0));
    if (r.method === "Cash") { const back = Math.min(change, cents); cents -= back; change -= back; }
    return { method: r.method, cents };
  }).filter((t) => t.cents > 0);
}

const OTHER_NOTES: Record<string, string> = {
  "Bank Transfer": "Check the transfer has arrived, then charge.",
  "Comp/Gift": "A free copy: no money is taken. It still comes off your stock.",
};
const USE_LOOK = { credit: { tone: "sky", icon: Wallet, bar: "Credit" }, card: { tone: "apricot", icon: Gift, bar: "Gift card" }, reward: { tone: "lilac", icon: Star, bar: "Reward" } } as const;
const partName = (u: Usable) => (u.kind === "credit" ? "Store credit" : u.kind === "card" ? `Gift card ending ${u.last4 || ""}`.trim() : u.birthday ? "A birthday treat" : "A reward");

/**
 * The payment sheet (v4 mockup 1j, and the fuller till's design of 24 December 2026). Cash shows the quick amounts, Cash
 * given and a Change due (mint) or Still to pay (apricot) tile; Charge waits while the cash typed is short. A cart in two
 * currencies has no cash maths and no credit: the cash is counted by hand.
 */
export function PaySheet({ open, totals, customer = null, can = null, online = true, onClose, onCharge }: {
  open: boolean; totals: Array<{ cur: string; amount: number }>; customer?: TillCustomer | null; can?: TillCan | null; online?: boolean;
  /** Resolves to why it couldn't be charged, or nothing once it is. */
  onClose: () => void; onCharge: (method: string, extra?: PayExtra) => Promise<string | void> | void;
}) {
  const [pay, setPay] = useState<SheetPay>("Cash");
  const [other, setOther] = useState<string>(OTHER_METHODS[0].value);
  const [given, setGiven] = useState("");
  const [warn, setWarn] = useState("");
  const givenRef = useRef<HTMLInputElement>(null);
  const [tipChoice, setTipChoice] = useState("0");
  const [tipOther, setTipOther] = useState("");
  const [rows, setRows] = useState<SplitRow[]>(startRows);
  const [on, setOn] = useState<string[]>([]);
  const [scanned, setScanned] = useState<{ id: string; last4: string; leftMinor: number }[]>([]);
  const [code, setCode] = useState<string | null>(null);
  const [codeWarn, setCodeWarn] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setGiven(""); setWarn(""); setTipChoice("0"); setTipOther(""); setRows(startRows()); setOn([]); setScanned([]); setCode(null); setCodeWarn(""); setBusy(false);
  }, [open]);
  const single = totals.length === 1 ? totals[0] : null;
  const free = pay === "Other" && other === FREE_COPY;
  // Credit, gift cards and rewards are in the shop's own currency.
  const spends = !!single && single.cur === SHOP_CURRENCY;
  const all = useMemo(() => (spends ? usables(can, scanned) : []), [spends, can, scanned]);
  const itemsCents = single ? toCents(single.amount) : 0;
  const plan = planUses(itemsCents, all, free ? [] : on);
  const usedOf = (id: string) => plan.parts.find((p) => p.id === id)?.minor || 0;
  const tipCents = !single || free ? 0 : computeTipCents(itemsCents, tipChoice === "other"
    ? { customCents: toCents(Number(tipOther) || 0) } : { percent: Number(tipChoice) });
  const dueCents = plan.leftMinor + tipCents;
  const due = dueCents / 100;
  const covered = plan.parts.length > 0 && dueCents === 0;
  const cash = pay === "Cash" && !!single && !covered;
  const change = cash && single ? cashChange(due, given) : null;
  const short = !!change && !change.covered;
  const total = single ? money(due, single.cur) : totalText(totals);
  const split = pay === "Split" && single && !covered
    ? validateSplitTender(dueCents, rows.map((r) => ({ method: r.method, amountCents: Math.max(0, toCents(Number(r.amount) || 0)) })))
    : null;

  const send = async (method: string, extra: PayExtra) => {
    if (busy) return;
    setBusy(true);
    const problem = await onCharge(method, extra);
    setBusy(false);
    if (problem) setWarn(problem);
  };
  const go = () => {
    const parts = plan.parts, paidWith = partTenders(parts), tip = tipCents ? { tipCents } : {};
    if (covered) { void send(paidWith.length ? splitMethodText(paidWith) : "Cash", { parts, ...(paidWith.length ? { tenders: paidWith } : {}) }); return; }
    if (pay === "Split") {
      // Two currencies can't be split: nothing is charged until another way of paying is picked.
      if (!single) { setWarn("This cart has two currencies, so pick one way to pay."); return; }
      if (!split?.valid) { setWarn("The card and QR amounts are more than the total."); return; }
      if (!split.covered) { setWarn(`${money(split.remainingCents / 100, single.cur)} still to pay`); return; }
      const tenders = [...keptTenders(rows, split.changeDueCents), ...paidWith];
      void send(splitMethodText(tenders), { tipCents, tenders, ...(parts.length ? { parts } : {}) });
      return;
    }
    if (short && single && change) {
      setWarn(`${money(change.amount, single.cur)} still to pay`);
      givenRef.current?.focus();
      return;
    }
    const method = pay === "Other" ? other : pay;
    if (!paidWith.length) { void send(method, { ...tip, ...(parts.length ? { parts } : {}) }); return; }
    const tenders = [{ method: method as TillTender["method"], cents: dueCents }, ...paidWith];
    void send(splitMethodText(tenders), { ...tip, tenders, parts });
  };
  const quick = (amount: number) => { setGiven(amount.toFixed(2)); setWarn(""); };
  const addCard = async () => {
    if (!code?.trim() || busy) return;
    setBusy(true); setCodeWarn("");
    try {
      const card = await tillCounterApi.card(code.trim());
      if (!all.some((u) => u.id === card.id)) setScanned((s) => [...s, card]);
      setOn((ids) => (ids.includes(card.id) ? ids : [...ids, card.id]));
      setCode(null); setWarn("");
    } catch (e) { setCodeWarn(e instanceof TillRefusal ? e.message : plainError(e, "The gift card couldn't be checked")); }
    finally { setBusy(false); }
  };
  const show = (minor: number) => money(minor / 100, single?.cur || SHOP_CURRENCY);
  return (
    <Dialog open={open} onClose={onClose} title="Take payment" mark={{ icon: <CreditCard size={20} aria-hidden />, tone: "lilac" }}
      footer={<><SecondaryButton onClick={onClose}>Back to till</SecondaryButton>
        <PrimaryButton onClick={go} disabled={busy} aria-disabled={short || (pay === "Split" && !single) || (split && !(split.valid && split.covered)) || undefined}>
          {busy ? "One moment…" : covered ? "Finish the sale" : `Charge ${total}`}</PrimaryButton></>}>
      <div className="rp-till-sheet">
        <div className="rp-till-due" role="status" aria-live="polite">
          <p><span>{plan.parts.length ? "Left to pay" : "To pay"}</span><strong>{total}</strong></p>
          {plan.parts.length > 0 && (
            <div className="rp-till-cut" aria-hidden="true">
              {plan.parts.map((p) => <i key={p.id} style={{ flexGrow: p.minor }}>{USE_LOOK[p.kind].bar}</i>)}
              {dueCents > 0 && <i data-rest="" style={{ flexGrow: dueCents }}>{total.replace(/\.00$/, "")}</i>}
            </div>
          )}
        </div>

        {spends && !free && all.length > 0 && (
          <section className="rp-till-uses" aria-label="What they can use">
            <h3>{customer ? `${firstName(customer)} can use` : "They can use"}</h3>
            <ul>
              {all.map((u) => {
                const { tone, icon: Icon } = USE_LOOK[u.kind];
                const isOn = on.includes(u.id), used = usedOf(u.id), stays = u.leftMinor - used;
                const text = !isOn ? (u.kind === "reward" ? "Takes this off the sale" : "Ready to use") : !used ? "Nothing left to pay with it"
                  : u.kind === "reward" ? "Off this sale" : stays ? `${show(stays)} stays on it after this` : "All of it";
                return (
                  <li key={u.id}>
                    <span className="rp-till-use" data-tone={tone} aria-hidden="true"><Icon size={21} /></span>
                    <div><strong>{partName(u)}</strong><p>{text}</p></div>
                    <b>{show(isOn && used ? used : u.leftMinor)}</b>
                    <Toggle label={`Use ${partName(u).toLowerCase()}, ${show(u.leftMinor)}`} checked={isOn} disabled={busy} onChange={() => { setOn(toggleUse(on, u, all)); setWarn(""); }} />
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {spends && !free && (code === null
          ? <button type="button" className="rp-till-code" disabled={!online} onClick={() => setCode("")}><ScanLine size={20} aria-hidden />{online ? "Scan or type a gift card" : "Gift cards need a signal"}</button>
          : (
            <form className="rp-till-codeform" onSubmit={(e) => { e.preventDefault(); void addCard(); }}>
              <FormField label="Gift card code">
                {(p) => <input {...p} autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD-EFGH-JKLM-NPQR" value={code} onChange={(e) => { setCode(e.target.value); setCodeWarn(""); }} />}
              </FormField>
              <SecondaryButton type="submit" disabled={busy || !code.trim()}>{busy ? "Checking…" : "Add card"}</SecondaryButton>
              {codeWarn && <p className="rp-till-sheet-warn" role="alert">{codeWarn}</p>}
            </form>
          ))}

        {!covered && (
          <FormChoice label={plan.parts.length ? "How they pay the rest" : "How they pay"} options={SHEET_PAYS.map((p) => ({ value: p.value, label: p.label }))} value={pay}
            onChange={(v) => { setPay(v); setWarn(""); }} />
        )}
        {single && !free && (
          <>
            <FormChoice label="Tip" options={[...QUICK_TIP_PERCENTS.map((p) => ({ value: String(p), label: p ? `${p}%` : "No tip" })), { value: "other", label: "Other" }]}
              value={tipChoice} onChange={(v) => { setTipChoice(v); setWarn(""); }} />
            {tipChoice === "other" && (
              <FormField label="Tip amount">
                {(p) => <AmountInput {...p} type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" value={tipOther} onChange={(e) => { setTipOther(e.target.value); setWarn(""); }} />}
              </FormField>
            )}
          </>
        )}
        {pay === "Split" && !single && <p className="rp-till-sheet-note">The cart is in two currencies, so it can't be split. Choose another way to pay.</p>}
        {split && single && (
          <div className="rp-till-split">
            {rows.map((row, i) => (
              <div className="rp-till-split-row" key={i}>
                <select aria-label={`Way ${i + 1} to pay`} value={row.method} onChange={(e) => { setRows(rows.map((r, at) => (at === i ? { ...r, method: e.target.value as SplitRow["method"] } : r))); setWarn(""); }}>
                  {SPLIT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
                <AmountInput type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" aria-label={`Amount ${i + 1}`} value={row.amount}
                  onChange={(e) => { setRows(rows.map((r, at) => (at === i ? { ...r, amount: e.target.value } : r))); setWarn(""); }} />
              </div>
            ))}
            {rows.length < 4 && <SecondaryButton size="sm" onClick={() => setRows([...rows, { method: "Card", amount: "" }])}>Add a way to pay</SecondaryButton>}
            <div className="rp-till-change" data-tone={split.valid && split.covered ? "covered" : "short"} role="status" aria-live="polite">
              <span>{!split.valid ? "Over the total" : split.covered ? "Change due" : "Still to pay"}</span>
              <strong>{money((!split.valid ? split.paidCents - split.totalDueCents : split.covered ? split.changeDueCents : split.remainingCents) / 100, single.cur)}</strong>
            </div>
          </div>
        )}
        {pay === "Cash" && !single && <p className="rp-till-sheet-note">The cart is in two currencies: count the cash by hand, then charge.</p>}
        {cash && single && (
          <div className="rp-till-cash">
            <div className="rp-fk-choice" role="group" aria-label="Quick amounts">
              <button type="button" onClick={() => quick(due)}>Exact</button>
              {QUICK_CASH.map((n) => <button key={n} type="button" onClick={() => quick(n)}>{money(n, single.cur).replace(/\.00$/, "")}</button>)}
            </div>
            <div className="rp-till-cash-row">
              <FormField label="Cash given">
                {(p) => <AmountInput {...p} ref={givenRef} type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" value={given}
                  onChange={(e) => { setGiven(e.target.value); setWarn(""); }} />}
              </FormField>
              <div className="rp-till-change" data-tone={change ? (change.covered ? "covered" : "short") : undefined} role="status" aria-live="polite">
                <span>{change && !change.covered ? "Still to pay" : "Change due"}</span>
                <strong>{change ? money(change.amount, single.cur) : "—"}</strong>
              </div>
            </div>
          </div>
        )}
        {!covered && pay === "Card" && <p className="rp-till-sheet-note"><strong>Take the card on your reader.</strong> Charge once it is paid.</p>}
        {!covered && pay === "Stripe QR" && <p className="rp-till-sheet-note"><strong>Ask them to scan your QR code.</strong> Charge once the payment arrives.</p>}
        {!covered && pay === "Other" && (
          <>
            <FormChoice label="Paid by" options={OTHER_METHODS.map((m) => ({ value: m.value as string, label: m.label }))} value={other} onChange={setOther} />
            <p className="rp-till-sheet-note">{OTHER_NOTES[other]}</p>
          </>
        )}
        {warn && <p className="rp-till-sheet-warn" role="alert">{warn}</p>}
      </div>
    </Dialog>
  );
}
