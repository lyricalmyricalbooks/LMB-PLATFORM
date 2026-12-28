// Tax & Bookkeeping › Money in and out › What is this?: the bank's lines, one card at a time. The best guess comes first with
// one button; "No, something else" turns the card over to six plain answers, and the ones that need more ask for it on the
// same card. Matching: bankMatch.ts. What each answer writes: useBank.ts and bankSort.ts.
import { ArrowRightLeft, Check, CornerUpLeft, Landmark, Plus, Undo2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fmt } from "@stockroom/money.js";

import { BoardTile, Initials, PhotoStack, RowPic } from "../riso/board";
import { PrimaryButton, SecondaryButton, useConfirm } from "../riso/components";
import { useShopWords } from "../shopWords";
import type { PhotoFinder } from "../productPhotos";
import type { BankLine, BankMatch } from "./bankFeedApi";
import { dayWords, moneyOf } from "./BankHero";
import { lineWords, type MakerPayment, type Suggestion, type SuggestedLine } from "./bankMatch";
import { costChoices, partsProblem, PERSONAL, refundChoices, type CostPart } from "./bankSort";
import { costIcon } from "./costIcon";
import type { InvoiceRow } from "./invoiceMake";
import type { MoneyDueRow } from "./moneyDue";
import { ruleWordsFrom } from "./needsYouList";
import type { PayoutRow } from "./reconcileModel";
import { categoryFromRules } from "./taxRules";
import { EXPENSE_CATEGORIES } from "./taxExpense";
import type { Bank } from "./useBank";
import { AmountInput } from "../riso/AmountInput";

type Row = Record<string, any>;
type Answer = "" | "cost" | "bill" | "maker" | "payout" | "invoice" | "refund" | "other";
export type DeckProps = {
  bank: Bank; rows: SuggestedLine[]; /** Every line "Accept all" covers. */ sure: BankMatch[];
  taxCenter: Row | null; used: Set<string>; payouts: PayoutRow[]; bills: MoneyDueRow[]; invoices: InvoiceRow[]; makers: MakerPayment[]; /** The shop sells work by others. */ hasMakers: boolean;
  accountName: (line: BankLine) => string; orderItems: (orderId: string) => Array<{ id?: string; title: string }>; photoOf: PhotoFinder; canChange: boolean;
};

const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function WhatIsThis(props: DeckProps) {
  const { bank, rows, sure, canChange } = props;
  const [skipped, setSkipped] = useState(0);
  const row = rows.length ? rows[skipped % rows.length] : undefined;
  // Focus stays on the deck when a card goes, so the keyboard carries on with the next one.
  const card = useRef<HTMLDivElement>(null), before = useRef(row?.line.id);
  useEffect(() => { if (before.current && before.current !== row?.line.id && card.current?.contains(document.activeElement) === false && document.activeElement === document.body) card.current.focus(); before.current = row?.line.id; }, [row?.line.id]);
  const note = bank.note && (
    <p className="rp-mo-said" data-tone={bank.note.tone} role={bank.note.tone === "error" ? "alert" : "status"}>
      <span>{bank.note.text}</span>
      {bank.last.length > 0 && canChange && <button type="button" disabled={!!bank.busy} onClick={() => void bank.undo(bank.last)}><Undo2 size={14} aria-hidden /> Undo</button>}
    </p>
  );
  if (!row) {
    return (
      <BoardTile title="What is this?" className="rp-mo-deck" phone>
        <div className="rp-mo-done" ref={card} tabIndex={-1}><span aria-hidden="true"><Check size={28} strokeWidth={2.2} /></span><strong>Every bank line is sorted</strong><p>New ones show up here, one at a time.</p></div>
        {note}
      </BoardTile>
    );
  }
  return (
    <BoardTile title="What is this?" aside={rows.length === 1 ? "Last one" : `${rows.length} to sort`} tone="apricot" className="rp-mo-deck" phone>
      <div className="rp-mo-stack" data-n={Math.min(3, rows.length)} ref={card} tabIndex={-1}>
        <DeckCard key={row.line.id} {...props} row={row} onSkip={rows.length > 1 ? () => { bank.setNote(null); bank.clearUndo(); setSkipped((n) => (n + 1) % rows.length); } : undefined} />
      </div>
      {note}
      {canChange && sure.length > 1 && <div className="rp-mo-foot"><SecondaryButton size="sm" busy={bank.busy === "all"} disabled={!!bank.busy} onClick={() => void bank.decide(sure, `${sure.length} matched.`)}>Accept all {sure.length} matches</SecondaryButton></div>}
    </BoardTile>
  );
}

function DeckCard({ row, onSkip, ...p }: DeckProps & { row: SuggestedLine; onSkip?: () => void }) {
  const { line, suggestion: s } = row, { bank, canChange } = p;
  const w = useShopWords();
  const [ask, confirmNode] = useConfirm();
  const guess = s.kind !== "none" && !(s.kind === "new" && !s.cat);
  const [turned, setTurned] = useState(!guess);
  const [answer, setAnswer] = useState<Answer>("");
  const out = line.cents < 0, busy = !!bank.busy, working = bank.busy === `line:${line.id}`;
  const amount = Math.abs(line.cents) / 100;

  /** Money between two of the shop's accounts: the other side, when it is here, is sorted with it. */
  const move = () => {
    const other = s.kind === "transfer" ? s.other : p.rows.find((r) => r.line.id !== line.id && r.line.cents === -line.cents && r.line.currency === line.currency && r.line.accountId !== line.accountId && Math.abs(Date.parse(r.line.date) - Date.parse(line.date)) <= 5 * 86_400_000)?.line;
    void bank.decide([line, ...(other ? [other] : [])].map((l) => ({ lineId: l.id, kind: "transfer", ref: "" })), other ? "Both sides are sorted." : "Sorted as moved between your accounts.");
  };
  const differs = async (what: string, theirs: number, code: string, how: string) => Math.abs(theirs - amount) < 0.005 || ask({ title: "The amounts are different", message: `${what} says ${fmt(theirs, code)} and the bank says ${fmt(amount, line.currency)}. ${how}`, confirmLabel: "Mark it paid", tone: "plain" });
  const payBill = async (b: MoneyDueRow) => { if (await differs("The bill", b.amount, b.code, "It will be marked paid, with the bank's amount as the cost.")) void bank.payBill(line, b.id); };
  const payInvoice = async (id: string) => {
    const inv = p.invoices.find((i) => i.id === id);
    if (inv && await differs("The invoice", inv.total, inv.code, "It will be marked paid in full.")) void bank.payInvoice(line, inv);
  };
  const accept = () => {
    switch (s.kind) {
      case "payout": return void bank.decide([{ lineId: line.id, kind: "payout", ref: s.payoutId }], "Matched to the payout.");
      case "expense": return void bank.decide([{ lineId: line.id, kind: "expense", ref: s.expenseId }], "Matched to the cost.");
      case "maker": return void bank.decide([{ lineId: line.id, kind: "maker", ref: s.payment.ref }], `Matched to what you paid ${s.payment.who}.`);
      case "transfer": return move();
      case "taxReturn": return void bank.payReturn(line, s.key, s.cents);
      case "bill": return void payBill(s.bill);
      case "invoice": return void payInvoice(s.invoice.id);
      case "new": return void bank.addCosts(line, lineWords(line.name), [{ id: bank.idFor(line.id), cat: s.cat, amount: amount.toFixed(2) }]);
      default: return;
    }
  };
  const choices: Array<{ text: string; go: () => void } | false> = out
    ? [{ text: "A cost", go: () => setAnswer("cost") }, { text: "A bill", go: () => setAnswer("bill") }, p.hasMakers && { text: w("Paid a maker"), go: () => setAnswer("maker") }, { text: "Between my accounts", go: move },
      { text: "Personal", go: () => void bank.decide([{ lineId: line.id, kind: "personal", ref: "" }], "Marked as personal.") }, { text: "Something else", go: () => setAnswer("other") }]
    : [{ text: "Sales paid out", go: () => setAnswer("payout") }, { text: "An invoice", go: () => setAnswer("invoice") }, { text: "A refund", go: () => setAnswer("refund") }, { text: "Between my accounts", go: move },
      { text: "My own money", go: () => void bank.decide([{ lineId: line.id, kind: "own", ref: "" }], "Marked as your own money.") }, { text: "Something else", go: () => setAnswer("other") }];
  const back = <button type="button" className="rp-mo-link" onClick={() => setAnswer("")}><CornerUpLeft size={14} aria-hidden /> Back</button>;
  return (
    <article className="rp-mo-card" aria-label={`${moneyOf(line.cents, line.currency)}, ${line.name}`}>
      <div className="rp-mo-bank">
        <strong data-in={out ? undefined : ""}>{out ? "" : "+"}{moneyOf(line.cents, line.currency)}</strong>
        <b>{lineWords(line.name)}</b>
        <span>{[p.accountName(line), dayWords(line.date)].filter(Boolean).join(", ")}</span>
      </div>
      {!canChange ? <p className="rp-mo-hint">The shop’s owner sorts these.</p>
        : answer === "cost" ? <CostForm line={line} back={back} {...p} working={working} />
        : answer === "other" ? <OtherForm line={line} back={back} bank={bank} working={working} />
        : answer ? <PickList kind={answer} line={line} back={back} {...p} busy={busy} onBill={(b) => void payBill(b)} onInvoice={(id) => void payInvoice(id)} />
        : turned ? <div className="rp-mo-choices">{choices.map((c) => c && <button key={c.text} type="button" disabled={busy} onClick={c.go}>{c.text}</button>)}</div>
        : <><Guess s={s} line={line} {...p} /><PrimaryButton busy={working} disabled={busy} onClick={accept}>{YES[s.kind]}</PrimaryButton></>}
      {canChange && !answer && <div className="rp-mo-alt">
        {guess ? <button type="button" className="rp-mo-link" onClick={() => setTurned((t) => !t)}>{turned ? "Back to the match" : "No, something else"}</button> : <span />}
        {onSkip && <button type="button" className="rp-mo-link" onClick={onSkip}>Skip</button>}
      </div>}
      {confirmNode}
    </article>
  );
}
const YES: Record<Suggestion["kind"], string> = {
  payout: "Yes, match them", expense: "Yes, that’s it", maker: "Yes, match them", transfer: "Yes, it moved", taxReturn: "Yes, mark it paid", bill: "Yes, mark it paid", invoice: "Yes, mark it paid", new: "Yes, add it", none: "",
};

/** What the line most likely is, with its photos or icon. */
function Guess({ s, line, taxCenter, payouts, accountName, orderItems, photoOf }: DeckProps & { s: Suggestion; line: BankLine }) {
  const photos = useMemo(() => {
    if (s.kind !== "payout") return [];
    const seen = new Map<string, { src: string; name: string }>();
    for (const o of payouts.find((x) => x.payoutId === s.payoutId)?.orders || []) for (const i of orderItems(o.id)) if (seen.size < 3 && !seen.has(i.title)) seen.set(i.title, { src: photoOf(i), name: i.title });
    return [...seen.values()];
  }, [s, payouts, orderItems, photoOf]);
  let pic: ReactNode = <RowPic icon={Landmark} />, title = "", note = "";
  switch (s.kind) {
    case "payout": {
      const p = payouts.find((x) => x.payoutId === s.payoutId);
      if (photos.length) pic = <PhotoStack items={photos} size={36} />;
      title = many(s.sales, "card sale", "card sales"); note = p ? `${moneyOf(p.salesCents, line.currency)} less ${moneyOf(p.salesCents - p.netCents, line.currency)} ${p.differenceCents ? "fees and refunds" : "card fees"}` : ""; break;
    }
    case "expense": { const e = (taxCenter?.businessExpenses || []).find((x: Row) => String(x?.id) === s.expenseId); pic = <RowPic icon={costIcon(e?.cat)} />; title = s.desc; note = `In your books, ${dayWords(s.date)}${s.hasReceipt ? ", receipt kept" : ""}`; break; }
    case "new": pic = <RowPic icon={costIcon(s.cat)} />; title = s.cat; note = "A new cost, filed by your rule"; break;
    case "transfer": pic = <RowPic icon={ArrowRightLeft} />; title = line.cents < 0 ? `To ${accountName(s.other) || "your other account"}` : `From ${accountName(s.other) || "your other account"}`; note = `The same amount, ${dayWords(s.other.date)}`; break;
    case "taxReturn": title = s.label; note = s.cents < 0 ? "Sales tax refund" : "Sales tax you filed"; break;
    case "bill": pic = <Initials name={s.bill.who} plain size={40} />; title = `${s.bill.who}’s bill`; note = [s.bill.ref, s.bill.dueDate && `due ${dayWords(s.bill.dueDate)}`].filter(Boolean).join(", ") || "Waiting to be paid"; break;
    case "invoice": pic = <Initials name={s.invoice.who} plain size={40} />; title = s.invoice.who; note = [s.invoice.ref && `Invoice ${s.invoice.ref}`, s.invoice.dueDate && `due ${dayWords(s.invoice.dueDate)}`].filter(Boolean).join(", "); break;
    case "maker": pic = <Initials name={s.payment.who} plain size={40} />; title = `Paid ${s.payment.who}`; note = `${s.payment.title}, ${dayWords(s.payment.date)}`; break;
  }
  return <div className="rp-mo-guess">{pic}<div><b>{title}</b>{note && <span>{note}</span>}</div></div>;
}

/** Bills, invoices, payouts, payments to makers and costs to pick from. */
function PickList({ kind, line, back, bank, taxCenter, payouts, bills, invoices, makers, busy, onBill, onInvoice }: DeckProps & { kind: Answer; line: BankLine; back: ReactNode; busy: boolean; onBill: (b: MoneyDueRow) => void; onInvoice: (id: string) => void }) {
  const spent = Math.abs(line.cents);
  const near = <T,>(list: T[], cents: (x: T) => number) => [...list].sort((a, b) => Math.abs(cents(a) - spent) - Math.abs(cents(b) - spent)).slice(0, 5);
  type Pick = { key: string; title: string; note: string; cents: number; go: () => void };
  let picks: Pick[] = [], ask = "", empty = "";
  const taken = new Set((bank.view?.matches || []).map((m) => `${m.kind}:${m.ref}`));
  if (kind === "bill") {
    ask = "Which bill?"; empty = "No open bills in this currency. Add the bill under Expenses, or choose A cost.";
    picks = near(bills.filter((b) => b.code === line.currency), (b) => b.amount * 100).map((b) => ({ key: b.id, title: b.who, note: b.dueDate ? `Due ${dayWords(b.dueDate)}` : b.ref, cents: b.amount * 100, go: () => onBill(b) }));
  } else if (kind === "invoice") {
    ask = "Which invoice?"; empty = "No unpaid invoices in this currency.";
    picks = near(invoices.filter((i) => i.code === line.currency), (i) => i.total * 100).map((i) => ({ key: i.id, title: i.billedTo, note: i.num ? `Invoice ${i.num}` : dayWords(i.date), cents: i.total * 100, go: () => onInvoice(i.id) }));
  } else if (kind === "maker") {
    ask = "Which payment?"; empty = "Write the payment down under Shares and royalties first, then match it here.";
    picks = near(makers.filter((m) => m.currency === line.currency && !taken.has(`maker:${m.ref}`)), (m) => m.cents).map((m) => ({ key: m.ref, title: m.who, note: `${m.title}, ${dayWords(m.date)}`, cents: m.cents, go: () => void bank.decide([{ lineId: line.id, kind: "maker", ref: m.ref }], `Matched to what you paid ${m.who}.`) }));
  } else if (kind === "payout") {
    ask = "Which payout?"; empty = "";
    picks = near(payouts.filter((p) => p.date && !taken.has(`payout:${p.payoutId}`)), (p) => p.netCents).slice(0, 4).map((p) => ({ key: p.payoutId, title: `Card payout, ${dayWords(p.date)}`, note: many(p.orders.length, "sale", "sales"), cents: p.netCents, go: () => void bank.decide([{ lineId: line.id, kind: "payout", ref: p.payoutId }], "Matched to the payout.") }));
  } else {
    ask = "Which cost was it for?"; empty = "No cost as big as this one was logged before it.";
    picks = refundChoices(taxCenter, line).map((e) => ({ key: String(e.id), title: String(e.desc || "A cost"), note: `${e.cat || ""}, ${dayWords(String(e.date))}`, cents: Number(e.amount) * 100, go: () => void bank.refund(line, String(e.id)) }));
  }
  return (
    <div className="rp-mo-ask">
      <div className="rp-mo-askhead"><b>{ask}</b>{back}</div>
      {picks.length > 0 ? <ul className="rp-mo-picks">{picks.map((p) => <li key={p.key}><button type="button" disabled={busy} onClick={p.go}><span><b>{p.title}</b><small>{p.note}</small></span><em>{moneyOf(Math.round(p.cents), line.currency)}</em></button></li>)}</ul>
        : empty && <p className="rp-mo-hint">{empty}</p>}
      {kind === "payout" && <SecondaryButton size="sm" disabled={busy} onClick={() => void bank.decide([{ lineId: line.id, kind: "other", ref: "Sales already in my books" }], "Sorted. Nothing was added.")}>These sales are already counted</SecondaryButton>}
    </div>
  );
}

function OtherForm({ line, back, bank, working }: { line: BankLine; back: ReactNode; bank: Bank; working: boolean }) {
  const [text, setText] = useState("");
  const go = () => { if (text.trim()) void bank.decide([{ lineId: line.id, kind: "other", ref: text.trim() }], "Sorted. Nothing was added to your books."); };
  return (
    <form className="rp-mo-ask" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <div className="rp-mo-askhead"><b>What was it?</b>{back}</div>
      <input className="rp-input" aria-label="What was it?" autoFocus maxLength={120} placeholder={line.cents > 0 ? "A loan, interest, a grant…" : "A loan payment, a deposit…"} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="rp-mo-hint">Kept as a note on this line. Your sales and costs stay as they are.</p>
      <PrimaryButton type="submit" busy={working} disabled={!text.trim() || !!bank.busy}>Save</PrimaryButton>
    </form>
  );
}

/** A cost: one already in the books, or a new one, in one part or several. */
function CostForm({ line, back, bank, taxCenter, used, working }: DeckProps & { line: BankLine; back: ReactNode; working: boolean }) {
  const cents = Math.abs(line.cents), whole = (cents / 100).toFixed(2);
  const already = useMemo(() => costChoices(taxCenter, line, used, 3), [taxCenter, line, used]);
  const [desc, setDesc] = useState(() => capital(lineWords(line.name).toLowerCase()));
  const [parts, setParts] = useState<CostPart[]>(() => [{ id: bank.idFor(line.id), cat: categoryFromRules(taxCenter, line.name, EXPENSE_CATEGORIES) || "", amount: whole }]);
  const words = ruleWordsFrom(line.name);
  const [always, setAlways] = useState(false);
  const set = (id: number, patch: Partial<CostPart>) => setParts((all) => all.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const split = () => setParts((all) => { const left = cents - all.reduce((t, p) => t + Math.round(Number(p.amount) * 100 || 0), 0); return [...all.map((p) => (all.length === 1 ? { ...p, amount: "" } : p)), { id: bank.idFor(`${line.id}:${all.length}:${Date.now()}`), cat: "", amount: all.length > 1 && left > 0 ? (left / 100).toFixed(2) : "" }]; });
  /** Typing one of two amounts fills the other. */
  const type = (id: number, amount: string) => setParts((all) => all.map((p) => (p.id === id ? { ...p, amount } : all.length === 2 ? { ...p, amount: Number(amount) > 0 && Number(amount) * 100 < cents ? ((cents - Math.round(Number(amount) * 100)) / 100).toFixed(2) : p.amount } : p)));
  const drop = (id: number) => setParts((all) => { const rest = all.filter((p) => p.id !== id); return rest.length === 1 ? [{ ...rest[0], amount: whole }] : rest; });
  const problem = partsProblem(parts, cents);
  const one = parts.length === 1;
  return (
    <form className="rp-mo-ask" onSubmit={(e) => { e.preventDefault(); if (!problem && desc.trim()) void bank.addCosts(line, desc.trim(), parts, always && one && parts[0].cat !== PERSONAL ? words : undefined); }}>
      {already.length > 0 && <>
        <div className="rp-mo-askhead"><b>Already counted?</b>{back}</div>
        <ul className="rp-mo-picks">{already.map((e) => <li key={String(e.id)}><button type="button" disabled={!!bank.busy} onClick={() => void bank.decide([{ lineId: line.id, kind: "expense", ref: String(e.id) }], "Matched to the cost.")}>
          <span><b>{e.desc || "A cost"}</b><small>{e.cat}, {dayWords(String(e.date))}</small></span><em>{fmt(Number(e.origAmount ?? e.amount), line.currency)}</em></button></li>)}</ul>
      </>}
      <div className="rp-mo-askhead"><b>{already.length ? "Or add a new cost" : "A new cost"}</b>{already.length ? null : back}</div>
      <input className="rp-input" aria-label="What was it for?" maxLength={120} value={desc} onChange={(e) => setDesc(e.target.value)} />
      {parts.map((p, i) => (
        <div key={p.id} className="rp-mo-part" data-one={one || undefined}>
          <select className="rp-select" aria-label={one ? "Category" : `Category of part ${i + 1}`} value={p.cat} onChange={(e) => set(p.id, { cat: e.target.value })}>
            <option value="">Pick a category</option>
            {!one && <option value={PERSONAL}>{PERSONAL}</option>}
            {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {!one && <><AmountInput className="rp-input" type="number" inputMode="decimal" min={0} step="0.01" aria-label={`Amount of part ${i + 1}`} placeholder="0.00" value={p.amount} onChange={(e) => type(p.id, e.target.value)} />
            <button type="button" className="rp-mo-x" aria-label={`Remove part ${i + 1}`} onClick={() => drop(p.id)}><X size={16} aria-hidden /></button></>}
        </div>
      ))}
      <button type="button" className="rp-mo-link" onClick={split}><Plus size={14} aria-hidden /> {one ? "Split it" : "Another part"}</button>
      {one && words.length > 2 && <label className="rp-mo-tick"><input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} /> <span>File “{words}” like this every time</span></label>}
      {!one && problem && parts.every((p) => p.cat && p.amount) && <p className="rp-mo-hint" role="status">{problem}</p>}
      <PrimaryButton type="submit" busy={working} disabled={!!problem || !desc.trim() || !!bank.busy}>Add {fmt(parts.filter((p) => p.cat !== PERSONAL).reduce((t, p) => t + (Number(p.amount) || 0), 0) || cents / 100, line.currency)}</PrimaryButton>
    </form>
  );
}
