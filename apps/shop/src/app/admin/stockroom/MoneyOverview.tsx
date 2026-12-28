// Tax & Bookkeeping › Overview (round two, 24 December 2026): the profit step by step beside what to do next, the year
// month by month with what each month still needs, what each way of selling keeps, and the money put aside for income tax.
// Figures: overviewFigures.ts and yearReport.ts. The accountant sees the same page without the buttons that save.
import { Check, Lock, Minus } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { fmtD } from "@stockroom/money.js";

import { auth } from "../../../lib/firebase";
import { BigFigure, BoardTile } from "../riso/board";
import { ConfirmDialog, Dialog, EmptyState, GhostButton, PrimaryButton, SecondaryButton, SectionCard } from "../riso/components";
import { dialogMark } from "../riso/dialogMark";
import { TileArt } from "../riso/tileArt";
import { FormField } from "../riso/FormKit";
import { closeMonth, monthNotes, openMonth } from "./closedMonths";
import { MoneyKey } from "./MoneyBars";
import { keepFor, profitSteps, taxPotOf, withTaxAside, withTaxPercent, type ChannelProfit, type MonthView } from "./overviewFigures";
import { SHOP_COUNTRY } from "../moneySign";
import { nextIncomePayment, taxDates, type TaxCountry } from "../../../shared/taxDates";
import { shortDay } from "./taxDateWords";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import type { YearFigures } from "./yearReport";
import "./moneyOverview.css";
import { AmountInput } from "../riso/AmountInput";

type Row = Record<string, any>;
type Money = (n: number) => string;
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const plain = (n: number) => `${n < -0.5 ? "−" : ""}${Math.abs(Math.round(n)).toLocaleString("en-CA")}`;
const long = (key: string) => LONG[Number(key.slice(5, 7)) - 1] || key;

/** How this year stands against the whole of the last one, or nothing when there is nothing fair to say. */
function against(profit: number, before: number | null, year: string, running: boolean, money: Money): string | null {
  if (before === null || Math.abs(before) < 0.005) return null;
  const last = Number(year) - 1;
  const pct = before > 0 && profit > 0 ? Math.round((profit / before - 1) * 100) : null;
  if (pct !== null && pct >= 1 && pct < 1000) return `${pct}% more than ${running ? "all of " : ""}${last}`;
  if (pct !== null && !running && pct <= -1) return `${-pct}% less than ${last}`;
  return `${last} ${before < 0 ? "lost" : "made"} ${money(Math.abs(before))}`;
}

export function MoneyOverview({ figures: f, yearProfit, before, year, spanText, running, money, months, channels, categories, onCategory, taxCenter, onTaxCenter, next, onReceipts, onOpen, w, today }: {
  /** The picked period's figures. */ figures: YearFigures;
  /** The whole year's profit: the tax pot is always for the year. */ yearProfit: number;
  /** Last year's profit; null when a quarter is picked. */ before: number | null;
  year: string; spanText: string; running: boolean; money: Money; months: MonthView[]; channels: ChannelProfit[];
  categories: Array<{ name: string; spent: number }>; onCategory: (name: string) => void;
  taxCenter: Row | null; onTaxCenter?: (tc: Row) => void;
  /** Do these next (NeedsYou.tsx), or the accountant's questions. */ next?: ReactNode;
  onReceipts?: () => void; onOpen?: (page: string) => void; w: (s: string) => string; today: string;
}) {
  const pot = taxPotOf(taxCenter, year);
  const pay = useMemo(() => (running ? nextIncomePayment(taxDates({ country: SHOP_COUNTRY as TaxCountry, taxCenter, now: Date.parse(`${today}T12:00:00`) })) : null), [taxCenter, today, running]);
  const [adding, setAdding] = useState(false);
  const steps = profitSteps(f, pot.percent);
  const empty = !f.revenue && !f.opex && !f.cogs;
  const lo = Math.min(0, ...steps.map((s) => s.from)), hi = Math.max(0, ...steps.map((s) => s.to));
  const size = hi - lo || 1;
  return (
    <>
      <div className="rp-ov-top" data-alone={next ? undefined : ""}>
        <BoardTile title={f.profit < 0 ? "Loss so far" : running ? "Profit so far" : `Profit in ${spanText}`} aside={against(f.profit, before, year, running, money)} tone="mint" className="rp-ov-profit">
          <BigFigure text={money(f.profit)} />
          {empty ? <p className="rp-btile-line">Your sales and costs add up here as they come in.</p> : <>
            <ol className="rp-ov-steps" aria-label="From what you sold to what is yours" style={{ ["--n" as string]: steps.length }}>
              {steps.map((s) => (
                <li key={s.key} data-look={s.look} data-key={s.key} style={{ ["--from" as string]: (s.from - lo) / size, ["--size" as string]: (s.to - s.from) / size } as CSSProperties}>
                  <span className="rp-ov-plot" aria-hidden="true"><i /></span>
                  <span className="rp-ov-label">{w(s.label)}</span>
                  <b>{plain(s.value)}</b>
                </li>
              ))}
            </ol>
            <button type="button" className="rp-ov-more" onClick={() => setAdding(true)}>See how it adds up</button>
          </>}
        </BoardTile>
        {next}
      </div>
      <YearRibbon months={months} money={money} onReceipts={onReceipts} onBank={onTaxCenter && onOpen ? () => onOpen("reconcile") : undefined} taxCenter={taxCenter} onTaxCenter={onTaxCenter} today={today} />
      <div className="rp-ov-pair">
        <SectionCard title="Where the profit comes from" collapsible={false} actions={channels.length ? <span className="rp-ov-aside">Kept from each {money(100).replace(/\.00$/, "")} sold</span> : undefined}>
          {channels.length ? <>
            <ul className="rp-ov-ways">
              {channels.slice(0, 6).map((c) => (
                <li key={c.name}>
                  <span>{c.name} <small>{money(Math.round(c.sold)).replace(/\.00$/, "")} sold</small></span><b>{money(c.per100).replace(/\.00$/, "")}</b>
                  <span className="rp-ov-track" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, c.per100))}%` }} /></span>
                </li>
              ))}
            </ul>
            <p className="rp-money-note">After {w("makers' shares")}, what it cost to make and card fees. Running costs come off after.</p>
          </> : <EmptyState inline title="No sales yet" description="Once you sell, this shows which way of selling keeps the most." />}
        </SectionCard>
        <TaxPotCard year={year} profit={yearProfit} pot={pot} money={money} nextPay={pay ? `Next payment ${shortDay(pay.due, today.slice(0, 4))}` : undefined} onTaxCenter={onTaxCenter} />
      </div>
      <Dialog open={adding} onClose={() => setAdding(false)} title="How your profit adds up" description={spanText} mark={dialogMark("Bookkeeping")}
        footer={onOpen && <SecondaryButton onClick={() => onOpen("reconcile")}>See every line</SecondaryButton>}>
        <ProfitTable f={f} money={money} w={w} />
        {categories.length > 0 && <>
          <h3 className="rp-ov-sub">Where the money goes</h3>
          <ul className="rp-bk-bars">
            {categories.map((c) => (
              <li key={c.name}>
                <button type="button" onClick={() => { setAdding(false); onCategory(c.name); }}><span>{c.name}</span><strong>{money(c.spent)}</strong></button>
                <div className="rp-tax-bar" data-chart="apricot" aria-hidden="true"><span style={{ width: `${Math.round((c.spent / categories[0].spent) * 100)}%` }} /></div>
              </li>
            ))}
          </ul>
        </>}
      </Dialog>
    </>
  );
}

function ProfitTable({ f, money, w }: { f: YearFigures; money: Money; w: (s: string) => string }) {
  const goods = f.revenue - f.services - f.shipping;
  const line = (name: string, n: number) => (Math.abs(n) < 0.005 ? null : <tr><td>{name}</td><td>{money(n)}</td></tr>);
  return (
    <table className="rp-bk-pl">
      <tbody>
        <tr><td>Sales</td><td>{money(goods)}</td></tr>
        {line("Bookings", f.services)}
        {line("Delivery customers paid", f.shipping)}
        {line("Cost of what you sold", -f.cogs)}
        {line(w("Makers' shares"), -f.shares)}
        {line("Running costs", -(f.opex - f.fees))}
        {line("Card fees", -f.fees)}
        <tr data-total=""><td>{f.profit < 0 ? "Loss" : "Profit"}</td><td>{money(f.profit)}</td></tr>
      </tbody>
    </table>
  );
}

/** The month the owner most likely wants: the last one with something open, else one ready to close, else the one running. */
const firstPick = (months: MonthView[]) =>
  ([...months].reverse().find((m) => m.state === "todo") || [...months].reverse().find((m) => m.state === "ready" && m.lines) || months.find((m) => m.state === "running") || [...months].reverse().find((m) => m.state !== "ahead") || months[0])?.key || "";

/** Who is closing or opening a month: their name as the sign-in gives it. */
const signedInAs = () => String(auth.currentUser?.displayName || auth.currentUser?.email || "");
/** "Closed on Dec 2 by Ana Ruiz". */
const doneWords = (did: string, at: string, by: string) => `${did} on ${fmtD(at.slice(0, 10))}${by ? ` by ${by}` : ""}`;

function YearRibbon({ months, money, onReceipts, onBank, taxCenter, onTaxCenter, today }: {
  months: MonthView[]; money: Money; onReceipts?: () => void; onBank?: () => void; taxCenter: Row | null; onTaxCenter?: (tc: Row) => void; today: string;
}) {
  const [pick, setPick] = useState("");
  const [asking, setAsking] = useState<"" | "close" | "open">("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<SaveNote | null>(null);
  const m = months.find((x) => x.key === pick) || months.find((x) => x.key === firstPick(months));
  const max = Math.max(1, ...months.flatMap((x) => [x.in, x.out]));
  const strip = useRef<HTMLDivElement>(null);
  const key = m?.key;
  // On a phone the strip scrolls sideways: start at the picked month, not at January.
  useEffect(() => {
    const box = strip.current, on = box?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (box && on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - box.clientWidth / 2 + on.clientWidth / 2;
  }, [key]);
  if (!m) return null;
  const open = [m.noReceipt, m.noCategory, m.noRate, m.toSort, m.agrees === false].filter(Boolean).length;
  const name = long(m.key);
  // The accountant's copy holds the closed months without the notes.
  const last = monthNotes(taxCenter, m.key)[0] || (m.closed ? { did: "closed", at: m.closed.at, by: m.closed.by } : null);
  async function save(did: "close" | "open") {
    if (!onTaxCenter || busy || !m) return;
    setBusy(true); setNote(null);
    const r = await saveTaxCenter((tc) => (did === "close" ? closeMonth(tc, m.key, { in: m.in, out: m.out }, signedInAs(), new Date(), today) : openMonth(tc, m.key, signedInAs(), new Date())), did === "close" ? `${name} is closed.` : `${name} is open again.`);
    // Stay on the month just closed or opened, not on whichever one needs something next.
    if (r.ok && r.taxCenter) { setPick(m.key); onTaxCenter(r.taxCenter); }
    setNote(r.ok && r.note.tone === "ok" ? null : r.note); setBusy(false); setAsking("");
  }
  const moved = [m.movedIn && `money in is ${money(Math.abs(m.movedIn))} ${m.movedIn > 0 ? "more" : "less"}`, m.movedOut && `money out is ${money(Math.abs(m.movedOut))} ${m.movedOut > 0 ? "more" : "less"}`].filter(Boolean).join(" and ");
  const checks = <>
    <CheckLine ok={!m.noCategory} text={m.noCategory ? `${m.noCategory} ${m.noCategory === 1 ? "cost has" : "costs have"} no category` : "Every cost has a category"} />
    <CheckLine ok={!m.noReceipt} text={m.noReceipt ? `${m.noReceipt} ${m.noReceipt === 1 ? "receipt" : "receipts"} missing` : "Every receipt is here"}
      action={!asking && m.noReceipt && onReceipts ? <SecondaryButton size="sm" onClick={onReceipts}>Add</SecondaryButton> : undefined} />
    {m.noRate > 0 && <CheckLine ok={false} text={`${m.noRate} ${m.noRate === 1 ? "line is" : "lines are"} waiting for an exchange rate`} />}
    {m.toSort > 0 && <CheckLine ok={false} text={`${m.toSort} bank ${m.toSort === 1 ? "line" : "lines"} to sort`} action={!asking && onBank ? <SecondaryButton size="sm" onClick={onBank}>Sort</SecondaryButton> : undefined} />}
    {!m.toSort && m.agrees && <CheckLine ok text="Your books and the bank agree" />}
    {m.agrees === false && <CheckLine ok={false} text="An account doesn’t agree with the bank" action={!asking && onBank ? <SecondaryButton size="sm" onClick={onBank}>Find it</SecondaryButton> : undefined} />}
  </>;
  const heading = m.closed ? `${name} is closed` : m.state === "running" ? `${name} is still running` : !m.lines ? `Nothing in ${name}` : open ? `${name} is nearly ready to close` : `${name} is ready to close`;
  return (
    <SectionCard title="Your year, month by month" collapsible={false} actions={<MoneyKey parts={[{ look: "in", text: "In" }, { look: "out", text: "Out" }]} />}>
      <div className="rp-ov-year" role="group" aria-label="Pick a month" ref={strip}>
        {months.map((x) => (
          <button key={x.key} type="button" aria-pressed={x.key === m.key} disabled={x.state === "ahead"} onClick={() => { setPick(x.key); setNote(null); }}
            aria-label={`${long(x.key)}: in ${money(x.in)}, out ${money(x.out)}${x.state === "closed" ? ", closed" : x.state === "todo" ? ", something to do" : x.state === "running" ? ", still running" : ""}`}>
            <span className="rp-ov-bars" aria-hidden="true">
              <i data-look="in" style={{ height: x.in > 0 ? `max(3px, ${(x.in / max) * 100}%)` : 0 }} /><i data-look="out" style={{ height: x.out > 0 ? `max(3px, ${(x.out / max) * 100}%)` : 0 }} />
            </span>
            <b aria-hidden="true">{long(x.key).slice(0, 3)}</b>
            <span className="rp-ov-state" data-state={x.state === "ready" && !x.lines ? "none" : x.state} aria-hidden="true">{x.state === "closed" ? <Lock size={12} strokeWidth={2.4} /> : x.state === "todo" ? <Minus size={13} strokeWidth={2.4} /> : x.state === "ready" && x.lines ? <Check size={13} strokeWidth={2.4} /> : null}</span>
          </button>
        ))}
      </div>
      <div className="rp-ov-month" aria-live="polite">
        <div>
          <h3>{heading}</h3>
          <dl>
            <div><dt>In</dt><dd>{money(m.in)}</dd></div>
            <div><dt>Out</dt><dd>{money(m.out)}</dd></div>
            <div><dt>Kept</dt><dd>{money(m.in - m.out)}</dd></div>
          </dl>
        </div>
        {(m.closed || m.lines > 0) && <div className="rp-ov-side">
          <ul className="rp-ov-checks">
            {m.closed ? <>
              <CheckLine ok={!moved} text={moved ? `Changed since you closed it: ${moved}` : "Locked, so the figures you filed can't change by accident"} />
              {m.noReceipt > 0 && <CheckLine ok={false} text={`${m.noReceipt} ${m.noReceipt === 1 ? "receipt" : "receipts"} missing. You can still add ${m.noReceipt === 1 ? "it" : "them"}`}
                action={onReceipts ? <SecondaryButton size="sm" onClick={onReceipts}>Add</SecondaryButton> : undefined} />}
            </> : checks}
          </ul>
          {m.state !== "running" && (onTaxCenter || last) && <div className="rp-ov-close">
            {!onTaxCenter ? null : m.closed ? <SecondaryButton size="sm" busy={busy} onClick={() => setAsking("open")}>Open it again</SecondaryButton>
              : <PrimaryButton size="sm" busy={busy} onClick={() => setAsking("close")}>Close {name}</PrimaryButton>}
            {last && <span>{doneWords(last.did === "closed" ? "Closed" : "Opened again", last.at, last.by)}</span>}
          </div>}
          {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
        </div>}
      </div>
      <Dialog open={asking === "close"} onClose={() => setAsking("")} size="sm" title={`Close ${name}?`} mark={{ icon: <Lock size={20} />, tone: "mint" }}
        footer={<><SecondaryButton onClick={() => setAsking("")}>Not yet</SecondaryButton><PrimaryButton busy={busy} onClick={() => void save("close")}>Close {name}</PrimaryButton></>}>
        <p className="rp-ov-say">Its sales and costs are locked, so the figures you send to the tax office stay the same. You can still add receipts, and open it again any time.</p>
        <ul className="rp-ov-checks">{checks}</ul>
      </Dialog>
      <ConfirmDialog open={asking === "open"} title={`Open ${name} again?`} confirmLabel={`Open ${name}`} tone="plain" onCancel={() => setAsking("")} onConfirm={() => void save("open")}
        message="Its sales and costs can be changed again. If you already sent its figures to the tax office, check they still match before you close it." />
    </SectionCard>
  );
}

export function CheckLine({ ok, text, action }: { ok: boolean; text: string; action?: ReactNode }) {
  return <li><span className="rp-ov-state" data-state={ok ? "ok" : "todo"} aria-hidden="true">{ok ? <Check size={13} strokeWidth={2.4} /> : <Minus size={13} strokeWidth={2.4} />}</span><span>{text}</span>{action}</li>;
}

const PERCENTS = [15, 22, 30];

/** The tax pot: a percent the owner picks (the app never says which), and what they have put aside so far. */
function TaxPotCard({ year, profit, pot, money, nextPay, onTaxCenter }: { year: string; /** "Next payment Mar 15", when the owner said what they run. */ nextPay?: string; profit: number; pot: ReturnType<typeof taxPotOf>; money: Money; onTaxCenter?: (tc: Row) => void }) {
  const [asking, setAsking] = useState<"" | "percent" | "aside">("");
  const [value, setValue] = useState("");
  const [note, setNote] = useState<SaveNote | null>(null);
  const [busy, setBusy] = useState(false);
  const goal = pot.percent ? keepFor(profit, pot.percent) : 0;
  const other = useMemo(() => (pot.percent && !PERCENTS.includes(pot.percent) ? pot.percent : null), [pot.percent]);
  async function save(mutate: (tc: Row | null) => Row, done: string) {
    if (!onTaxCenter || busy) return;
    setBusy(true); setNote({ tone: "busy", text: "Saving…" });
    const r = await saveTaxCenter(mutate, done);
    if (r.ok && r.taxCenter) { onTaxCenter(r.taxCenter); setAsking(""); }
    setNote(r.note); setBusy(false);
  }
  const typed = parseFloat(value);
  const fits = asking === "percent" ? typed > 0 && typed <= 100 : typed >= 0;
  const left = Math.max(0, goal - pot.aside);
  return (
    <SectionCard title="Put aside for income tax" collapsible={false} actions={<span className="rp-ov-aside">{nextPay || year}</span>}>
      <div className="rp-ov-pot">
        {pot.percent ? <>
          <p className="rp-ov-amount"><b>{money(pot.aside)}</b> of {money(goal)}</p>
          <span className="rp-ov-track" data-thick="" role="progressbar" aria-label="Put aside so far" aria-valuemin={0} aria-valuemax={100} aria-valuenow={goal ? Math.min(100, Math.round((pot.aside / goal) * 100)) : 0}>
            <i style={{ width: goal ? `${Math.min(100, (pot.aside / goal) * 100)}%` : 0 }} /></span>
          <p className="rp-money-note">{profit <= 0 ? "No profit yet, so nothing to keep back." : left > 0 ? `${money(left)} more to put aside.` : "You have enough put aside."}</p>
        </> : <p className="rp-ov-ask">{onTaxCenter ? "How much of your profit do you want to keep back for the tax bill? Pick a share and we do the sum as you sell." : "No share picked yet."}</p>}
        {onTaxCenter && <div className="rp-ov-foot">
          <div className="rp-ov-pills" role="group" aria-label="Share of profit to keep back">
            {PERCENTS.map((p) => <button key={p} type="button" aria-pressed={pot.percent === p} disabled={busy} onClick={() => void save((tc) => withTaxPercent(tc, p), `Keeping back ${p}% of your profit.`)}>{p}%</button>)}
            <button type="button" aria-pressed={other !== null} disabled={busy} onClick={() => { setValue(other ? String(other) : ""); setAsking("percent"); }}>{other ? `${other}%` : "Other"}</button>
          </div>
          {pot.percent && <GhostButton size="sm" onClick={() => { setValue(pot.aside ? String(pot.aside) : ""); setAsking("aside"); }}>Update amount</GhostButton>}
        </div>}
        {note && note.tone !== "ok" && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
        <TileArt name="coins" />
      </div>
      {asking && <Dialog open onClose={() => setAsking("")} size="sm" title={asking === "percent" ? "Share to keep back" : `Put aside for ${year}`} mark={dialogMark("Income tax")}
        footer={<><SecondaryButton onClick={() => setAsking("")}>Cancel</SecondaryButton><PrimaryButton disabled={!fits || busy}
          onClick={() => void (asking === "percent" ? save((tc) => withTaxPercent(tc, Math.round(typed * 10) / 10), "Saved.") : save((tc) => withTaxAside(tc, year, typed), "Saved."))}>Save</PrimaryButton></>}>
        <FormField label={asking === "percent" ? "Share of your profit" : "Put aside so far"} suffix={asking === "percent" ? "%" : undefined} hint={asking === "percent" ? "Anything from 1 to 100." : "The total you have set aside, wherever you keep it. No money moves."}>
          {(p) => <AmountInput {...p} className="rp-input" type="number" inputMode="decimal" min={0} max={asking === "percent" ? 100 : undefined} step={asking === "percent" ? "0.1" : "0.01"} value={value} onChange={(e) => setValue(e.target.value)} />}
        </FormField>
      </Dialog>}
    </SectionCard>
  );
}
