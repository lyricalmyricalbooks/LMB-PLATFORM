// Tax & Bookkeeping › Expenses, the board: where the money goes beside the limits the owner set, the place to drop a
// receipt, and the receipts that are missing, gone through one at a time.
import { Camera, FileUp, Gauge } from "lucide-react";
import { Fragment, useMemo, useRef, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { BoardTile } from "../riso/board";
import { Dialog, GhostButton, PrimaryButton, SecondaryButton, SelectField, TextField } from "../riso/components";
import { shopShortDay } from "../shopMoments";
import { limitsOf, saveLimits, shownBars, tidyLimit, type CategoryBar, type CostLine, type Limits } from "./costLines";
import { receiptTitle, senderName, type InboxView, type WaitingReceipt } from "./receiptInboxApi";
import { EXPENSE_CATEGORIES } from "./taxExpense";
import { AmountInput } from "../riso/AmountInput";

type Row = Record<string, any>;

/** The categories as bars, all on one scale; a black tick is the year's limit, and a bar past it turns darker. */
export function MoneyGoes({ bars, total, spanText, money, limited, picked, onPick, onLimits }: {
  bars: CategoryBar[]; total: number; spanText: string; money: (n: number) => string; /** Limits are for a whole year, so a quarter shows none. */ limited: boolean;
  picked: string; onPick: (name: string) => void; onLimits?: () => void;
}) {
  const { shown, rest } = shownBars(bars);
  const top = Math.max(1, ...bars.map((b) => Math.max(b.spent, b.limit)), rest?.spent || 0);
  // Bars are read at a glance, so whole amounts; the rows below hold the cents.
  const whole = (n: number) => money(Math.round(n)).replace(/[.,]00\b/, "");
  const any = limited && bars.some((b) => b.limit > 0);
  return (
    <BoardTile title="Where the money goes" className="rp-ex-goes" chart="apricot" phone aside={any ? <span className="rp-ex-key"><i aria-hidden />Limit you set</span> : undefined}>
      <p className="rp-ex-total"><b>{money(total)}</b> day-to-day costs in {spanText}</p>
      {bars.length > 0 ? <ul className="rp-ex-bars">
        {shown.map((b) => (
          <li key={b.name}><button type="button" aria-pressed={picked === b.name} onClick={() => onPick(picked === b.name ? "" : b.name)}>
            <span>{b.name}{b.over > 0 ? <small data-over="">{b.over < 1 ? "just" : whole(b.over)} over</small> : b.near ? <small>nearly there</small> : null}</span><b>{whole(b.spent)}</b>
            <span className="rp-ex-track" data-over={b.over > 0 ? "" : undefined}>{b.spent > 0 && <i style={{ width: `${(b.spent / top) * 100}%` }} />}{b.limit > 0 && <u style={{ left: `${Math.min(99.4, (b.limit / top) * 100)}%` }}><span className="rp-sr-only">Limit {money(b.limit)}</span></u>}</span>
          </button></li>
        ))}
        {rest && <li><div><span>{rest.count} more</span><b>{whole(rest.spent)}</b><span className="rp-ex-track"><i style={{ width: `${(rest.spent / top) * 100}%` }} /></span></div></li>}
      </ul> : <p className="rp-btile-line">Log a cost, or drop a receipt, and each kind gets a bar here.</p>}
      {onLimits && limited && <div className="rp-ex-foot"><SecondaryButton size="sm" onClick={onLimits}>{any ? "Change limits" : "Set limits"}</SecondaryButton></div>}
    </BoardTile>
  );
}

/** A yearly limit beside every category in use, starting from last year's spending if the owner likes. */
export function LimitsDialog({ taxCenter, year, spent, before, money, currency, busy, onClose, onSave }: {
  taxCenter: Row | null; year: string; /** By category, this year and the last. */ spent: Map<string, number>; before: Map<string, number>; money: (n: number) => string; currency: string; busy: boolean; onClose: () => void; onSave: (mutate: (tc: Row | null) => Row) => void;
}) {
  const was = limitsOf(taxCenter, year);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(was).map(([k, n]) => [k, String(n)])));
  const [added, setAdded] = useState<string[]>([]);
  const used = [...new Set([...Object.keys(was), ...spent.keys(), ...before.keys()])].sort((a, b) => (spent.get(b) || 0) - (spent.get(a) || 0) || (before.get(b) || 0) - (before.get(a) || 0));
  const rows = [...used, ...added.filter((c) => !used.includes(c))], others = EXPENSE_CATEGORIES.filter((c) => !rows.includes(c));
  const fromLast = () => setValues((v) => ({ ...v, ...Object.fromEntries([...before].filter(([, n]) => n > 0).map(([k, n]) => [k, String(tidyLimit(n))])) }));
  const save = () => { const limits: Limits = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, parseFloat(v) || 0])); onSave((tc) => saveLimits(tc, year, limits)); };
  return (
    <Dialog open onClose={onClose} title={`Limits for ${year}`} mark={{ icon: <Gauge size={20} />, tone: "apricot" }} description="A yearly limit for each kind of cost. You’re told when one goes over; nothing is stopped."
      footerStart={[...before.values()].some((n) => n > 0) ? <GhostButton onClick={fromLast}>Start from {Number(year) - 1}</GhostButton> : undefined}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={save}>Save limits</PrimaryButton></>}>
      <form className="rp-ex-limits" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {rows.map((name) => (
          <label key={name}><span><b>{name}</b><small>{[spent.get(name) ? `${money(spent.get(name)!)} so far` : "", before.get(name) ? `${money(before.get(name)!)} in ${Number(year) - 1}` : ""].filter(Boolean).join(", ") || "Nothing spent yet"}</small></span>
            <span className="rp-ex-money"><AmountInput className="rp-input" type="number" inputMode="decimal" min={0} step="any" placeholder="No limit" value={values[name] || ""} onChange={(e) => { const v = e.target.value; setValues((s) => ({ ...s, [name]: v })); }} /><i>{currency}</i></span></label>
        ))}
        {others.length > 0 && <SelectField label="Add a kind of cost" value="" onChange={(e) => { const c = e.target.value; if (c) setAdded((a) => [...a, c]); }}><option value="">Pick one</option>{others.map((c) => <option key={c} value={c}>{c}</option>)}</SelectField>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

const breakable = (address: string) => address.split(/(?<=[@.+])/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);

/** The sky tile: drop or pick a photo or PDF, or forward an email. */
export function DropTile({ inbox, onFile, onEmail, finder }: { inbox: InboxView | null; onFile: (file: File) => void; /** Opens the receipts email window, or the receipt finder. */ onEmail: () => void; /** The shop has the receipt finder. */ finder?: boolean }) {
  const picker = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false), [wrong, setWrong] = useState(false);
  const found = finder && inbox?.on ? inbox.waiting.filter((r) => !r.skip && r.looksLike).length : 0;
  const take = (f: File | undefined) => { if (!f) return; const ok = /^image\/|pdf$/.test(f.type) || /\.pdf$/i.test(f.name); setWrong(!ok); if (ok) onFile(f); };
  return (
    <div className="rp-btile rp-ex-drop" data-tone="sky" data-phone="" data-over={over || undefined}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}>
      <button type="button" className="rp-ex-dropbtn" onClick={() => picker.current?.click()}><span aria-hidden><Camera size={22} /></span><b>Drop a receipt here</b></button>
      {wrong ? <p role="alert">That isn’t a photo or a PDF.</p>
        : finder && inbox?.available ? <SecondaryButton size="sm" className="rp-ex-find" onClick={onEmail}>{found ? `${found} from your email to look at` : "Find receipts in my email"}</SecondaryButton>
        : inbox?.on ? <p>or forward it to <button type="button" className="rp-mo-link" onClick={onEmail}>{breakable(inbox.address)}</button></p>
          : inbox?.available ? <p>or <button type="button" className="rp-mo-link" onClick={onEmail}>get an address</button> to forward them to</p> : <p>A photo or a PDF. It’s kept with the cost.</p>}
      <input ref={picker} type="file" accept="image/*,application/pdf" hidden aria-label="Receipt photo or PDF" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}

export function MissingTile({ missing, worth, emailed, money, onGo, usual }: { /** A seller whose monthly receipt hasn't come. */ usual?: string; missing: number; worth: number; emailed: number; money: (n: number) => string; onGo?: () => void }) {
  const late = usual ? ` The usual one from ${usual} hasn’t come.` : "";
  if (!missing && !emailed && late) return <BoardTile title="A usual receipt hasn’t come" tone="apricot" className="rp-ex-missing" phone><p className="rp-btile-line">One from {usual} comes most months. Every cost you logged has its proof.</p></BoardTile>;
  if (!missing && !emailed) return <BoardTile title="Every receipt is here" tone="mint" className="rp-ex-missing"><p className="rp-btile-line">Each cost in this period has its proof.</p></BoardTile>;
  const mail = emailed === 1 ? "1 came by email and waits for a look." : `${emailed} came by email and wait for a look.`;
  return (
    <BoardTile title={missing ? `${missing} ${missing === 1 ? "receipt" : "receipts"} missing` : `${emailed} ${emailed === 1 ? "receipt" : "receipts"} to look at`} tone="apricot" className="rp-ex-missing" phone>
      <p className="rp-btile-line">{missing ? `Worth ${money(worth)}.` : ""}{emailed && missing ? ` ${emailed} more came by email and ${emailed === 1 ? "waits" : "wait"} for a look.` : emailed ? mail : ""}{late}</p>
      {onGo && <div className="rp-ex-foot"><PrimaryButton size="sm" onClick={onGo}>Go through them</PrimaryButton></div>}
    </BoardTile>
  );
}

/** One at a time: emailed receipts first, then each cost without its receipt. Skipping only passes it for now. */
export function GoThrough({ emails, missing, busy, base, itemWord, onCheck, onNotReceipt, onAttach, onNotNeeded, onProduct, onClose }: {
  emails: WaitingReceipt[]; missing: CostLine[]; busy: boolean; base: string; itemWord: string; onCheck: (r: WaitingReceipt) => void; onNotReceipt: (r: WaitingReceipt) => void;
  onAttach: (l: CostLine, file: File) => void; onNotNeeded: (l: CostLine) => void; onProduct?: (l: CostLine) => void; onClose: () => void;
}) {
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const deck = useMemo(() => [...emails.map((r) => ({ key: `mail:${r.id}`, mail: r, line: null })), ...missing.map((l) => ({ key: l.key, mail: null, line: l }))].filter((d) => !skipped.has(d.key)
    && (!query.trim() || (d.line ? `${d.line.desc} ${d.line.vendor}` : receiptTitle(d.mail!)).toLowerCase().includes(query.trim().toLowerCase()))), [emails, missing, skipped, query]);
  const now = deck[0], line = now?.line, mail = now?.mail;
  const skip = () => setSkipped((s) => new Set(s).add(now.key));
  return (
    <Dialog open onClose={onClose} title={emails.length ? "Receipts to look at" : "Receipts to find"} description={deck.length ? `${deck.length} to go` : undefined} footer={<SecondaryButton onClick={onClose}>{now ? "Stop here" : "Done"}</SecondaryButton>}
      footerStart={now ? <GhostButton onClick={skip}>Skip for now</GhostButton> : undefined}>
      <div className="rp-ex-go">
        {emails.length + missing.length > 8 && <TextField label="Find one" hideLabel placeholder="Find one by name" value={query} onChange={(e) => setQuery(e.target.value)} />}
        {!now ? <p className="rp-ex-godone">{query.trim() ? "Nothing with that name." : skipped.size ? "That’s the end. The ones you skipped are still on your list." : "Every receipt is here."}</p> : <>
          <span className="rp-ex-slip" data-missing={line ? "" : undefined} data-big="" aria-hidden><i /><i /><i /></span>
          <strong>{line ? fmt(line.amount, line.currency || base) : Number(mail!.facts?.total) > 0 ? fmt(Number(mail!.facts!.total), /^[A-Z]{3}$/.test(String(mail!.facts?.currency || "")) ? String(mail!.facts!.currency) : base) : "No amount read"}</strong>
          <b>{line ? line.desc : receiptTitle(mail!)}</b>
          <small>{line ? [line.vendor, shopShortDay(line.date), line.itemTitle].filter(Boolean).join(", ") : `Emailed by ${senderName(mail!.from) || "you"}, ${shopShortDay(mail!.receivedAt)}`}</small>
          {mail ? <div className="rp-ex-goacts"><PrimaryButton disabled={busy} onClick={() => onCheck(mail)}>Check it and add it</PrimaryButton><SecondaryButton disabled={busy} onClick={() => onNotReceipt(mail)}>Not a receipt</SecondaryButton></div>
            : line!.scope === "item" ? <div className="rp-ex-goacts">{onProduct && <PrimaryButton onClick={() => onProduct(line!)}>Open the {itemWord}</PrimaryButton>}<p>This cost is kept with the {itemWord}, so its receipt goes there.</p></div>
              : <div className="rp-ex-goacts"><PrimaryButton disabled={busy} onClick={() => picker.current?.click()}><FileUp size={16} aria-hidden /> {busy ? "Saving…" : "Add its receipt"}</PrimaryButton><SecondaryButton disabled={busy} onClick={() => onNotNeeded(line!)}>It needs none</SecondaryButton></div>}
          <input ref={picker} type="file" accept="image/*,application/pdf" hidden aria-label="Its receipt" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f && line) onAttach(line, f); }} />
        </>}
      </div>
    </Dialog>
  );
}
