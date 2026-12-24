// Tax & Bookkeeping › Money in and out › what is in the shop's accounts: the total, three months of it drawn as steps, and
// a button for each account that narrows the list below to it. With no bank lines yet, the same tile shows what came in
// less what went out, from the books. Figures: bankAccounts.ts.
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { fmt } from "@stockroom/money.js";

import { dateFormat } from "../../../shared/dateFormats";
import { BoardTile } from "../riso/board";
import { balanceDays, daysBetween, totalIn, type AccountView, type DayPoint } from "./bankAccounts";

const W = 600, H = 190, TOP = 14, FLOOR = 26;
export const dayWords = (day: string) => (day ? dateFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`)) : "");
export const moneyOf = (cents: number, code: string) => `${cents < 0 ? "−" : ""}${fmt(Math.abs(cents) / 100, code)}`;

/** The first day of the month two months before `today`'s. */
export function threeMonthsFrom(today: string): string {
  const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 2);
  return d.toISOString().slice(0, 10);
}

/** A stepped line that fills the tile's width. The pointer moves the figure above it to that day. */
function StepChart({ days, onDay, label }: { days: DayPoint[]; onDay: (d: DayPoint | null) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<number | null>(null);
  const { line, area, y } = useMemo(() => {
    const all = days.map((d) => d.cents), lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || Math.abs(hi) || 1;
    const up = (c: number) => (hi === lo ? H / 2 : TOP + (1 - (c - lo) / span) * (H - TOP - FLOOR));
    const x = (i: number) => (days.length > 1 ? (i / (days.length - 1)) * W : W);
    let d = `M0 ${up(days[0].cents).toFixed(1)}`;
    days.forEach((p, i) => { if (i && p.cents !== days[i - 1].cents) d += `H${x(i).toFixed(1)}V${up(p.cents).toFixed(1)}`; });
    d += `H${W}`;
    return { line: d, area: `${d}V${H}H0Z`, y: up };
  }, [days]);
  const months = useMemo(() => {
    const by = new Map<string, number>();
    for (const d of days) by.set(d.day.slice(0, 7), (by.get(d.day.slice(0, 7)) || 0) + 1);
    return [...by];
  }, [days]);
  const move = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const i = Math.max(0, Math.min(days.length - 1, Math.round(((e.clientX - r.left) / r.width) * (days.length - 1))));
    setAt(i); onDay(days[i]);
  };
  const off = () => { setAt(null); onDay(null); };
  const shown = at ?? days.length - 1;
  return (
    <div className="rp-mo-chart">
      <div className="rp-mo-plot" ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={off} role="img" aria-label={label}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true"><path className="rp-mo-area" d={area} /><path className="rp-mo-line" d={line} /></svg>
        {at !== null && <i className="rp-mo-rule" style={{ left: `${(at / Math.max(1, days.length - 1)) * 100}%` }} />}
        <i className="rp-mo-dot" style={{ left: `clamp(7px, ${(shown / Math.max(1, days.length - 1)) * 100}%, calc(100% - 6px))`, top: `${(y(days[shown].cents) / H) * 100}%` }} />
      </div>
      <div className="rp-mo-months" aria-hidden="true">
        {months.map(([m, n]) => <span key={m} style={{ flexGrow: n }}>{n > 5 || months.length === 1 ? dateFormat("en-US", { month: months.length > 5 ? "short" : "long", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`)) : ""}</span>)}
      </div>
    </div>
  );
}

export function BankHero({ accounts, currency, today, picked, onPick, canChange }: {
  accounts: AccountView[]; currency: string; today: string; picked: string; onPick: (id: string) => void; canChange: boolean;
}) {
  const [day, setDay] = useState<DayPoint | null>(null);
  const total = totalIn(accounts, currency);
  const days = useMemo(() => balanceDays(accounts, currency, threeMonthsFrom(today), total && total.asOf > today ? total.asOf : today), [accounts, currency, today, total?.asOf]); // eslint-disable-line react-hooks/exhaustive-deps
  const old = total && daysBetween(total.asOf, today) > 7;
  const known = accounts.filter((a) => a.currency === currency && a.balance !== null).length, all = accounts.length;
  const title = day ? `In your accounts, ${dayWords(day.day)}` : !total ? "Your accounts" : old ? `In your accounts, ${dayWords(total.asOf)}` : "In your accounts today";
  return (
    <BoardTile title={title} tone="mint" className="rp-mo-hero" aside={total && known < all ? `${known} of ${all} accounts` : undefined}>
      {total ? <p className="rp-btile-big">{moneyOf(day ? day.cents : total.cents, currency)}</p>
        : <p className="rp-btile-line">{canChange ? "Tell us what your bank says is in an account, and we keep count from there." : "No balance written down yet."}</p>}
      {days.length > 1 && <StepChart days={days} onDay={setDay} label={`What was in your accounts from ${dayWords(days[0].day)} to ${dayWords(days.at(-1)!.day)}`} />}
      <div className="rp-mo-accounts" data-n={Math.min(accounts.length, 4)}>
        {accounts.map((a) => (
          <button key={a.id} type="button" aria-pressed={picked === a.id} onClick={() => onPick(picked === a.id ? "" : a.id)}>
            <span>{a.name}</span>
            <b>{a.balance === null ? "Not known yet" : moneyOf(a.balance, a.currency)}</b>
            <small data-warn={a.off ? "" : undefined}>{a.balance === null ? (canChange ? "Add what’s in it" : "")
              : a.off ? `${moneyOf(Math.abs(a.off), a.currency)} off${canChange ? ", find it" : ""}` : a.off === 0 ? "Agrees with the bank" : `Up to ${dayWords(a.asOf)}`}</small>
          </button>
        ))}
      </div>
    </BoardTile>
  );
}

/** The same tile from the books alone, for a shop with no bank lines. */
export function BooksHero({ days, came, went, currency, span }: { days: DayPoint[]; came: number; went: number; currency: string; span: string }) {
  const [day, setDay] = useState<DayPoint | null>(null);
  const left = Math.round((came - went) * 100);
  return (
    <BoardTile title={day ? `In less out, by ${dayWords(day.day)}` : `In less out, ${span}`} tone="mint" className="rp-mo-hero">
      <p className="rp-btile-big">{moneyOf(day ? day.cents : left, currency)}</p>
      {days.length > 1 && (came || went) ? <StepChart days={days} onDay={setDay} label={`What came in less what went out, ${span}`} /> : <p className="rp-btile-line">Your sales and costs draw a line here as they come in.</p>}
      <dl className="rp-mo-accounts" data-n="2"><div><dt>Came in</dt><dd>{fmt(came, currency)}</dd></div><div><dt>Went out</dt><dd>{fmt(went, currency)}</dd></div></dl>
    </BoardTile>
  );
}
