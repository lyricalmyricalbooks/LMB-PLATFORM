// Tax & Bookkeeping › Expenses › Costs: every cost of the period, newest first, with whether its receipt is there, its
// category, what it does for tax, and everything that can be done to it behind one menu.
import { ChevronDown, Copy, X } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { fmt } from "@stockroom/money.js";

import { dateFormat } from "../../../shared/dateFormats";
import { ActionMenu, PrimaryButton, SecondaryButton, type MenuAction } from "../riso/components";
import type { CostLine } from "./costLines";
import type { Twin } from "./loggedTwice";

export function dayText(day: string, year = false): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
  return dateFormat("en-US", { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
}

type Pile = { key: string; lines: CostLine[] };
/** Three or more of the same cost, standing the same way (a parcel every few days, a plan every month), make one row, and so do the
 * card fees the books count by themselves each month. */
export function pileCosts(lines: CostLine[]): Pile[] {
  const keyOf = (l: CostLine) => l.scope === "auto" ? `auto|${l.cat}` : [l.scope, l.itemId, l.desc.trim().toLowerCase(), l.vendor.toLowerCase(), l.cat, l.receipt, l.big ? l.id : ""].join("|");
  const by = new Map<string, CostLine[]>();
  for (const l of lines) { const k = keyOf(l), g = by.get(k); if (g) g.push(l); else by.set(k, [l]); }
  const done = new Set<string>(), out: Pile[] = [];
  for (const l of lines) {
    const k = keyOf(l), g = by.get(k)!;
    if (g.length < 3 || !l.desc.trim()) out.push({ key: l.key, lines: [l] });
    else if (!done.has(k)) { done.add(k); out.push({ key: k, lines: g }); }
  }
  return out;
}

const STEP = 40;
export type CostActions = { onAttach: (l: CostLine, file: File) => void; menu: (l: CostLine) => MenuAction[] };

export function CostsList({ lines, currency, claims, busy, actions, years, empty }: {
  lines: CostLine[]; currency: string; /** The shop gets sales tax on its costs back, so a cost without any says so. */ claims: boolean; busy: boolean;
  actions?: CostActions; /** More than one year on screen: dates carry theirs. */ years: boolean; empty: ReactNode;
}) {
  const piles = useMemo(() => pileCosts(lines), [lines]);
  const [shown, setShown] = useState(STEP), [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const flip = (key: string) => setOpen((o) => { const n = new Set(o); if (!n.delete(key)) n.add(key); return n; });
  if (!lines.length) return <>{empty}</>;
  const row = (l: CostLine, inside = false) => <CostRow key={l.key} l={l} currency={currency} claims={claims} busy={busy} actions={actions} years={years} inside={inside} />;
  return (
    <>
      <ul className="rp-ex-list">
        {piles.slice(0, shown).flatMap((p) => {
          if (p.lines.length === 1) return [row(p.lines[0])];
          const [first] = p.lines, on = open.has(p.key), last = p.lines[p.lines.length - 1];
          const head = (
            <li key={p.key} className="rp-ex-row">
              <Slip l={first} pile />
              <div className="rp-ex-what"><b><button type="button" className="rp-ex-pile" aria-expanded={on} onClick={() => flip(p.key)}>{first.scope === "auto" ? `Card fees, ${p.lines.length} months` : `${first.desc}, ${p.lines.length} of them`} <ChevronDown size={14} aria-hidden /></button></b><small>{[first.vendor || first.itemTitle, `since ${dayText(last.date, years)}`].filter(Boolean).join(", ")}</small></div>
              <div className="rp-ex-mid"><Notes l={first} claims={claims} currency={currency} quiet /></div>
              <div className="rp-ex-sum"><b>{fmt(p.lines.reduce((n, l) => n + l.base, 0), currency)}</b></div><span />
            </li>);
          return on ? [head, ...p.lines.map((l) => row(l, true))] : [head];
        })}
      </ul>
      {piles.length > shown && <div className="rp-ex-more"><SecondaryButton size="sm" onClick={() => setShown((n) => n + STEP)}>Show {Math.min(STEP, piles.length - shown)} more</SecondaryButton></div>}
    </>
  );
}

function Slip({ l, pile }: { l: CostLine; pile?: boolean }) {
  const slip = <span className="rp-ex-slip" data-missing={l.receipt === "missing" ? "" : undefined} data-none={l.receipt === "exempt" ? "" : undefined} data-pile={pile ? "" : undefined} aria-hidden><i /><i /><i /></span>;
  return l.receipts.length && !pile && /^https?:/.test(l.receipts[0]) ? <a className="rp-ex-sliplink" href={l.receipts[0]} target="_blank" rel="noopener noreferrer" aria-label={`Open the receipt for ${l.desc}`}>{slip}</a> : slip;
}

function Notes({ l, claims, currency, quiet }: { l: CostLine; claims: boolean; currency: string; quiet?: boolean }) {
  const say = l.big ? "Big purchase" : l.noRate ? "Waiting for its exchange rate" : l.counts > 0 && l.counts < 1 ? "Half counts for tax" : l.scope === "auto" ? "Counts by itself"
    : l.taxPaid > 0 && !quiet ? `Tax ${fmt(l.taxPaid, l.currency || currency)}` : claims && !l.taxPaid && l.scope === "business" ? "No tax typed in" : "";
  return <><span className="rp-ex-tag">{l.cat}</span>{say && <span>{say}</span>}</>;
}

function CostRow({ l, currency, claims, busy, actions, years, inside }: { l: CostLine; currency: string; claims: boolean; busy: boolean; actions?: CostActions; years: boolean; inside: boolean }) {
  const picker = useRef<HTMLInputElement>(null);
  const menu = actions && l.scope !== "auto" ? actions.menu(l) : [];
  const foreign = l.currency && l.currency !== currency;
  return (
    <li className="rp-ex-row" data-inside={inside || undefined}>
      <Slip l={l} />
      <div className="rp-ex-what"><b>{l.desc || "No description"}</b><small>{[l.vendor || l.itemTitle, dayText(l.date, years)].filter(Boolean).join(", ")}</small></div>
      <div className="rp-ex-mid"><Notes l={l} claims={claims} currency={currency} />
        {actions && l.receipt === "missing" && l.scope === "business" && <><SecondaryButton size="sm" disabled={busy} aria-label={`Add the receipt for ${l.desc}`} onClick={() => picker.current?.click()}>Add receipt</SecondaryButton>
          <input ref={picker} type="file" accept="image/*,application/pdf" hidden aria-label={`Receipt for ${l.desc}`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) actions.onAttach(l, f); }} /></>}</div>
      <div className="rp-ex-sum"><b>{fmt(l.noRate ? l.amount : l.base, l.noRate ? l.currency : currency)}</b>{foreign && !l.noRate && <small>{fmt(l.amount, l.currency)}</small>}</div>
      {menu.length ? <ActionMenu label={`More for ${l.desc || "this cost"}`} actions={menu} /> : <span />}
    </li>
  );
}

/** One pair at a time, above the list. */
export function TwiceRow({ twins, currency, busy, onRemove, onRight }: { twins: Twin[]; currency: string; busy: boolean; onRemove: (t: Twin) => void; onRight: (t: Twin) => void }) {
  const t = twins[0];
  if (!t) return null;
  const amount = fmt(t.drop.amount, t.drop.currency || currency), days = t.keep ? [t.keep, t.drop].sort((a, b) => a.date.localeCompare(b.date)) : [];
  const same = days.length === 2 && days[0].date === days[1].date;
  const words = t.kind === "making" ? `${t.drop.desc}, ${amount}. It’s also the cost of making ${t.title}.`
    : `${t.keep!.desc === t.drop.desc ? t.drop.desc : `${t.keep!.desc} and ${t.drop.desc}`}, ${amount}, ${same ? `both on ${dayText(t.drop.date)}` : `on ${dayText(days[0].date)} and ${dayText(days[1].date)}`}${t.keep!.scope === "item" ? `. One is kept with ${t.keep!.itemTitle}` : ""}.`;
  return (
    <div className="rp-ex-twice" role="group" aria-label="Logged twice?">
      <span className="rp-ex-twicepic" aria-hidden><Copy size={18} /></span>
      <div className="rp-ex-what"><b>Logged twice?</b><small>{words}{twins.length > 1 ? ` ${twins.length - 1} more after this.` : ""}</small></div>
      <div className="rp-ex-twiceacts"><PrimaryButton size="sm" disabled={busy} onClick={() => onRemove(t)}>Remove one</PrimaryButton><SecondaryButton size="sm" disabled={busy} onClick={() => onRight(t)}>Both are right</SecondaryButton></div>
    </div>
  );
}

export function OnlyChip({ text, onClear }: { text: string; onClear: () => void }) {
  return <p className="rp-ex-only"><button type="button" onClick={onClear}>{text} <X size={14} aria-hidden /><span className="rp-sr-only">Show every cost</span></button></p>;
}
