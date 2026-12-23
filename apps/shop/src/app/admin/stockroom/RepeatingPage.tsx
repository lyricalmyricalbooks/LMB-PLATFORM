// Stockroom › Invoices › Repeating: invoices made for you on a schedule (a stockist billed every month). Set one up here
// or from an invoice (Repeat it). The admin makes each invoice when its day comes and, if asked, emails it; from then on
// it is an ordinary invoice under Invoices. Rules in recurringInvoices.ts, the run in AutoReminders.tsx.
import { useMemo, useState } from "react";
import { fmt, fmtD } from "@stockroom/money.js";

import { Bars, Board, BoardTile, Initials, InitialsStack, ListCard, TileList, TileRow, type Bar } from "../riso/board";
import { ActionMenu, EmptyState, PageActions, PrimaryButton, SecondaryButton, StatusBadge, useConfirm } from "../riso/components";
import { useShopWords } from "../shopWords";
import { InvoiceEditor, invoiceSettingsOf, useShopNameForInvoices, type InvoiceNotice } from "./InvoiceDialogs";
import { blankForm, stockistNames, todayText, type InvoiceForm } from "./invoiceMake";
import type { NativePageProps } from "./nativePages";
import {
  blankSchedule, deleteRepeatChange, everyWord, formFromRepeat, pauseRepeatChange, repeatAmount, repeatList, upcomingRepeats, type RepeatRow, type Schedule,
} from "./recurringInvoices";
import { RecordsGate } from "./RecordsGate";
import type { StockroomRecords } from "./stockroomData";
import { addMoney, moneyText, type Owed } from "./stockists";

/** How each invoice goes out, said under the customer's name (its own column crowded the table on a laptop). */
const sendingWords = (r: RepeatRow) => (r.autoEmail ? (r.email ? "Emailed for you" : "No email: waits as a draft") : "Waits as a draft");
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import "./money.css";
import "./sales.css";
import "./stockroom.css";
import "./stockists.css";
import "./boards.css";

type Rec = Record<string, any>;

export function RepeatingPage({ load }: Partial<NativePageProps> & { load?: () => Promise<StockroomRecords> }) {
  return <RecordsGate what="repeating invoices" load={load}>{(records) => <RepeatingBoard initial={records} />}</RecordsGate>;
}

function Note({ notice }: { notice: InvoiceNotice }) {
  return <div className="rp-sk-notice" data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>{notice.lines.map((l) => <p key={l}>{l}</p>)}</div>;
}

/** What one month of the active patterns bills, per currency (a weekly one counts about 4⅓ times, a yearly one a twelfth). */
export function monthlyValue(rows: RepeatRow[]): Owed[] {
  const out: Owed[] = [];
  const per = { week: 52 / 12, month: 1, quarter: 1 / 3, year: 1 / 12 } as const;
  for (const r of rows) if (r.status === "active") addMoney(out, r.code, Math.round(r.total * per[r.every] * 100) / 100);
  return out;
}

/** What the schedules bill in each of the next six months, in the currency most of them use. Empty when nothing is due. */
export function monthsAhead(records: StockroomRecords, now = new Date()): Bar[] {
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const months = Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  const end = new Date(now.getFullYear(), now.getMonth() + 6, 0);
  const all = upcomingRepeats(records, todayText(now), `${key(end)}-${end.getDate()}`);
  const sums = new Map<string, number>();
  for (const u of all) sums.set(u.code, (sums.get(u.code) || 0) + u.total);
  const code = [...sums].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!code) return [];
  return months.map((m) => {
    const value = Math.round(all.filter((u) => u.code === code && u.date.startsWith(key(m))).reduce((n, u) => n + u.total, 0) * 100) / 100;
    return { key: key(m), value, axis: m.toLocaleDateString("en-CA", { month: "short" }).replace(".", ""), tip: `${m.toLocaleDateString("en-CA", { month: "long" })}: ${fmt(value, code)}` };
  });
}

export function RepeatingBoard({ initial }: { initial: StockroomRecords }) {
  const w = useShopWords();
  const [records, setRecords] = useState(initial);
  const shopName = useShopNameForInvoices();
  const settings = invoiceSettingsOf(records, shopName);
  const rows = useMemo(() => repeatList(records), [records]);
  const [editing, setEditing] = useState<{ form: InvoiceForm; schedule: Schedule } | null>(null);
  const [notice, setNotice] = useState<InvoiceNotice | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [ask, confirmNode] = useConfirm();
  const stateSaved = (bookId: string, state: Rec) => setRecords((r) => ({ ...r, states: { ...r.states, [bookId]: state } }));
  const active = rows.filter((r) => r.status === "active");
  const canMake = records.books.length > 0;

  const run = async (r: RepeatRow, mutate: (s: Rec) => Rec, done: string) => {
    if (acting) return;
    setActing(r.id); setNotice(null);
    try {
      const result = await stockroomWriteApi.saveBookState(r.ownerBookId, mutate);
      const said = describeResult(result);
      if (result.status === "refused" || result.status === "failed") setNotice({ tone: "error", lines: [said.text, "Nothing was changed."] });
      else { stateSaved(r.ownerBookId, result.state as Rec); setNotice({ tone: said.tone, lines: said.tone === "ok" ? [done] : [done, said.text] }); }
    } catch (e) {
      setNotice({ tone: "error", lines: [e instanceof Error ? e.message : "That didn't save.", "Nothing was changed."] });
    } finally { setActing(null); }
  };
  const remove = async (r: RepeatRow) => {
    if (!(await ask({ title: `Stop billing ${r.billedTo}?`, message: "No more invoices are made from it. The invoices it already made stay.", confirmLabel: "Delete it" }))) return;
    await run(r, deleteRepeatChange(r.id), `The repeating invoice for ${r.billedTo} is deleted.`);
  };

  const statusCell = (r: RepeatRow) => r.problem ? <StatusBadge tone="danger">Needs a look</StatusBadge>
    : r.status === "active" ? <StatusBadge tone="success" glyph={false}>On</StatusBadge>
      : <StatusBadge tone="neutral" glyph={false}>{r.status === "paused" ? "Paused" : "Ended"}</StatusBadge>;
  const edit = (r: RepeatRow) => { setNotice(null); setEditing(formFromRepeat(records, r)); };
  const pause = (r: RepeatRow) => run(r, pauseRepeatChange(r.id, r.status === "active", todayText(), Date.now()), r.status === "active" ? `Paused. Nothing more is billed to ${r.billedTo} until you start it again.` : `Started again. The next invoice is made on ${fmtD(r.nextDate < todayText() ? todayText() : r.nextDate)}.`);
  const soon = active.filter((r) => r.nextDate).sort((a, b) => a.nextDate.localeCompare(b.nextDate)).slice(0, 3);
  const trouble = rows.find((r) => r.problem);
  const ahead = useMemo(() => monthsAhead(records), [records]);

  if (editing) {
    return <InvoiceEditor kind="repeat" records={records} settings={settings} start={editing.form} startSchedule={editing.schedule} onClose={() => setEditing(null)}
      onSaved={(bookId, state, n) => { stateSaved(bookId, state); setNotice(n); setEditing(null); }}
      onDeleted={(bookId, state, n) => { stateSaved(bookId, state); setNotice(n); setEditing(null); }} />;
  }
  return (
    <div className="rp-sk">
      <PageActions>
        {canMake && <PrimaryButton onClick={() => { setNotice(null); setEditing({ form: blankForm(records, settings, { person: !stockistNames(records).length }), schedule: blankSchedule() }); }}>Set up a repeating invoice</PrimaryButton>}
      </PageActions>
      {notice && <Note notice={notice} />}
      {rows.length ? <>
        {/* Restyle, 23 December 2026: what the schedules bring in, month by month, and who is billed next. */}
        <Board label="Repeating invoices at a glance">
          <BoardTile title="Billed each month" aside={ahead.length ? "The next 6 months" : undefined} tone="mint">
            <p className="rp-btile-big">{moneyText(monthlyValue(rows)) || "Nothing"}</p>
            {ahead.length > 0 && <Bars tone="ink" label="Billed for you, month by month" bars={ahead} />}
          </BoardTile>
          <BoardTile title="Next to go out" chart="sky">
            {soon.length ? <TileList label="Next to go out">{soon.map((r) => <TileRow key={r.id} media={<Initials name={r.billedTo} />} name={r.billedTo} note={`${repeatAmount(r)}, ${fmtD(r.nextDate)}`} onOpen={() => edit(r)} />)}</TileList>
              : <p className="rp-btile-empty">Nothing is scheduled. Start one again to bill it.</p>}
          </BoardTile>
          {trouble ? (
            <BoardTile title="Needs a look" art="receipt" tone="apricot" phone>
              <p className="rp-btile-big" data-size="name">{trouble.billedTo}</p>
              <p className="rp-btile-note">{trouble.problem}</p>
              <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => edit(trouble)}>Open it</SecondaryButton></div>
            </BoardTile>
          ) : (
            <BoardTile title="Made for you so far" chart="lilac">
              <p className="rp-btile-big">{rows.reduce((n, r) => n + r.madeCount, 0)}</p>
              <p className="rp-btile-note">Each one is under Invoices.</p>
              <div className="rp-btile-foot"><InitialsStack names={[...new Set(rows.filter((r) => r.madeCount).map((r) => r.billedTo))]} /></div>
            </BoardTile>
          )}
        </Board>
        <ListCard label="Repeating invoices">
          <table className="rp-listtable">
            <caption className="rp-sr-only">Repeating invoices</caption>
            <thead><tr>
              <th scope="col" colSpan={2}>Customer</th>
              <th scope="col" className="rp-wide">Next</th>
              <th scope="col" className="rp-wide">Last made</th>
              <th scope="col" className="rp-wide">Status</th>
              <th scope="col" className="rp-num">Amount</th>
              <th scope="col"><span className="rp-sr-only">What to do</span></th>
            </tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} data-open="" onClick={() => edit(r)}>
                <td className="sb-pic"><Initials name={r.billedTo} /></td>
                <td><button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); edit(r); }} aria-label={`Edit the repeating invoice for ${r.billedTo}`}>{r.billedTo}</button>
                  <span className="rp-row-sub">{sendingWords(r)}</span></td>
                <td className="rp-wide">{r.status === "active" && r.nextDate ? fmtD(r.nextDate) : "—"}</td>
                <td className="rp-wide">{r.lastMade ? <>{r.lastMade.num || "—"}<span className="rp-row-sub">{fmtD(r.lastMade.date)}</span></> : "Not yet"}</td>
                <td className="rp-wide">{statusCell(r)}</td>
                <td className="rp-num">{repeatAmount(r)}<span className="rp-row-sub">{everyWord(r.every)}</span></td>
                <td className="sb-acts" onClick={(e) => e.stopPropagation()}>
                  <ActionMenu size="sm" label={`Change the repeating invoice for ${r.billedTo}`} actions={[
                    ...(r.status !== "ended" ? [{ label: r.status === "active" ? "Pause" : "Start again", onSelect: () => void pause(r) }] : []),
                    { label: "Delete", onSelect: () => void remove(r) },
                  ]} />
                </td>
              </tr>
            ))}</tbody>
          </table>
        </ListCard>
        <p className="rp-hint">Invoices are made when their day comes, while your admin is open on a weekday between 9 and 6. Each one then shows under Invoices, and late ones get your usual reminders.</p>
      </> : <section className="rp-card rp-reorder-card"><EmptyState sketch="rows" icon="🔁" title="No repeating invoices yet" description={w(canMake ? "Bill a stockist or a subscriber on a schedule. Each invoice is made and emailed for you." : "Add a title first, then set up repeating invoices here.")} /></section>}
      {confirmNode}
    </div>
  );
}
