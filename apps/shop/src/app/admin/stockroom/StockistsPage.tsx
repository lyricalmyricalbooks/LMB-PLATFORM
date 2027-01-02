// Stockroom › Stockists, drawn by the admin itself (no frame): the shops holding your copies on consignment, what each
// owes, which invoices are overdue, and a drawer with one stockist's titles, invoices and ledger. Writes (through
// stockroomWrite.ts, WRITING.md): Mark paid on an invoice, with an optional emailed receipt, and the Invoices card
// (InvoiceDialogs.tsx): make, edit, send, delete and print invoices, and the invoice details they print with.
import { useCallback, useEffect, useMemo, useState } from "react";
import { LEDGER_TYPE_FILTERS } from "@stockroom/consignment-ledger-filter.js";
import { fmt } from "@stockroom/money.js";
import { shopShortDay } from "../shopMoments";

import { shopProfile } from "../../../lib/shopProfile";
import { dayOf } from "../../../shared/bookingTimes";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { Heads } from "../riso/popup";
import { stockistIdeas, stockistMonths, stockistNext } from "./moneyStories";
import { WriteNote } from "./WriteNote";

import { usePhotoFinder } from "../productPhotos";
import { BigFigure, Bars, Board, BoardTile, FilterTabs, Initials, ListCard, PartBar, Photo, PhotoStack, RankBars, TileList, TileRow } from "../riso/board";
import { Drawer, EmptyState, InkButton, PageActions, SearchField, SecondaryButton, StatusBadge, type BadgeTone } from "../riso/components";
import { copyWord, useShopWords } from "../shopWords";
import type { NativePageProps } from "./nativePages";
import { StockistMoveDialog, type MoveKind } from "./StockistMoveDialog";
import { StockistDetailsDialog } from "./StockistDetailsDialog";
import { stockistLedgerRows, storeIn } from "./stockistMoves";
import { toCsv } from "@stockroom/csv.js";
import { downloadCsv } from "@stockroom/download.js";
import { RecordsGate } from "./RecordsGate";
import type { StockroomRecords } from "./stockroomData";
import { CountTile, MoreTile, StockistPagesView, type PagesState } from "./StockistPages";
import { stockistPagesApi, type StockistPageLink } from "./stockistPagesApi";
import { MarkPaidDialog } from "./MarkPaid";
import { addMoney, buildStockists, moneyText, stockistsSummary, type Stockist, type StockistInvoice, type StockistLedgerRow, type StockistsView, type Owed } from "./stockists";
import "./money.css";
import "./stockroom.css";
import "./stockists.css";
import "./stock.css";
import "../lists.css";
import { GoToProducts } from "../GoToProducts";

const STATE_BADGE: Record<Stockist["state"], { tone: BadgeTone; words: string }> = {
  overdue: { tone: "danger", words: "Invoice overdue" },
  mismatch: { tone: "danger", words: "Doesn't match the ledger" },
  owes: { tone: "warning", words: "Payment due" },
  settled: { tone: "neutral", words: "Settled" },
  holding: { tone: "success", words: "Holding copies" },
  new: { tone: "neutral", words: "No copies yet" },
};

const where = (s: Stockist) => [s.city, s.region, s.country].filter(Boolean).join(", ");

function InvoiceRows({ invoices, onPay }: { invoices: StockistInvoice[]; onPay?: (i: StockistInvoice) => void }) {
  if (!invoices.length) return <p className="rp-sk-none">No invoices for this stockist.</p>;
  return (
    <ul className="rp-sk-list">
      {invoices.map((i) => (
        <li key={i.id} className="rp-sk-row">
          <div className="rp-sk-row-main"><strong>{i.num || "Invoice"}</strong><span className="rp-sk-meta">{i.dueDate ? `Due ${shopShortDay(i.dueDate)}` : "No due date"}{i.chased ? ` · reminded ${i.chased === 1 ? "once" : `${i.chased} times`}` : ""}{i.promisedUntil ? ` · promised by ${shopShortDay(i.promisedUntil)}` : ""}{i.reminderFailed ? " · last reminder didn't send" : ""}</span></div>
          <div className="rp-sk-row-end"><span className="rp-sk-amount">{fmt(i.total, i.code)}</span>
            {i.overdue ? <StatusBadge tone="danger">{i.daysLate ?? 0} days overdue</StatusBadge> : <StatusBadge tone={i.status === "paid" ? "success" : "neutral"} glyph={false}>{i.status[0].toUpperCase() + i.status.slice(1)}</StatusBadge>}
            {onPay && i.payable && <SecondaryButton size="sm" className="rp-skd-btn" onClick={() => onPay(i)} aria-label={`Mark ${i.num || "this invoice"} paid`}>Mark paid</SecondaryButton>}</div>
        </li>
      ))}
    </ul>
  );
}

function ledgerBadge(r: StockistLedgerRow) {
  if (r.voided) return <StatusBadge tone="neutral" glyph={false}>Void</StatusBadge>;
  if (r.type === "Shipment") return <StatusBadge tone="info" glyph={false}>Sent</StatusBadge>;
  if (r.status === "paid") return <StatusBadge tone="success" glyph={false}>Paid</StatusBadge>;
  if (r.status === "pending") return <StatusBadge tone="warning" glyph={false}>Pending</StatusBadge>;
  return <StatusBadge tone="neutral" glyph={false}>{r.status ? r.status[0].toUpperCase() + r.status.slice(1) : r.type}</StatusBadge>;
}

function Ledger({ rows }: { rows: StockistLedgerRow[] }) {
  const w = useShopWords();
  const [type, setType] = useState<string | null>(null);
  const shown = type ? rows.filter((r) => r.type === type) : rows;
  const chip = (key: string | null, label: string) => {
    return <button key={label} type="button" className="rp-page-tab rp-skd-pill" aria-pressed={type === key} onClick={() => setType(key)}>{label}</button>;
  };
  return (
    <>
      <div className="rp-sk-chips" role="group" aria-label="Show ledger entries">{chip(null, `All ${rows.length}`)}{LEDGER_TYPE_FILTERS.map((f) => chip(f.key, f.label))}</div>
      {!shown.length ? <p className="rp-sk-none">Nothing to show for this filter.</p> : (
        <ul className="rp-sk-list">
          {shown.map((r) => (
            <li key={r.key} className="rp-sk-row" data-voided={r.voided || undefined}>
              <div className="rp-sk-row-main"><strong>{r.type === "Shipment" ? "Sent out" : r.type === "Sale" ? "Sold" : r.type === "Return" ? "Returned" : r.type} · {r.qty} {copyWord(w, r.qty)}</strong>
                <span className="rp-sk-meta">{[shopShortDay(r.date), r.bookTitle, r.rate != null ? `${r.rate}% to the stockist` : "", r.invoiceNum, r.notes].filter(Boolean).join(" · ")}</span></div>
              <div className="rp-sk-row-end"><span className="rp-sk-amount">{r.amountDue > 0 ? fmt(r.amountDue, r.code) : "Nothing to pay"}</span>{ledgerBadge(r)}</div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Detail({ s, onPay, notice, onNewInvoice, onMove, onEdit, onWrite }: { s: Stockist; onWrite?: () => void; onPay?: (i: StockistInvoice) => void; notice?: Notice | null; onNewInvoice?: () => void; onMove?: (bookId: string, kind: MoveKind) => void; onEdit?: () => void }) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const today = dayOf(Date.now(), shopTimeZone());
  const next = stockistNext(s, today);
  const months = stockistMonths(s, today);
  const nextStep = () => {
    if (!next) return null;
    const late = next.kind === "late" ? s.invoices.find((i) => i.id === next.invoiceId) : undefined;
    const press = late && onPay ? { label: "Mark paid", go: () => onPay(late) }
      : next.kind === "bill" && onNewInvoice ? { label: "Bill them", go: onNewInvoice }
        : next.kind === "send" && onMove ? { label: "Send more", go: () => onMove(next.bookId, "send") }
          : next.kind === "ask" && onWrite ? { label: "Ask them", go: onWrite } : null;
    return <Heads title={next.title} action={press ? <SecondaryButton size="sm" onClick={press.go}>{press.label}</SecondaryButton> : undefined}>{next.words}</Heads>;
  };
  const monthName = (month: string, how: "short" | "long") => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: how });
  const contact = [s.contact, s.email, s.phone, s.website].filter(Boolean);
  const facts = [where(s), `${s.rate}% commission`, s.terms].filter(Boolean);
  const owedText = s.owed.length ? moneyText(s.owed) : "Nothing";
  const download = () => downloadCsv(toCsv(stockistLedgerRows(s.name, s.ledger)), `consignment-ledger-${s.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${new Date().toLocaleDateString("en-CA")}.csv`);
  return (
    <div className="rp-sk-detail rp-skd">
      {nextStep()}
      <section className="rp-skd-card rp-skd-about" aria-label="Details">
        <div className="rp-skd-facts">
          {facts.map((f) => <span key={f} className="rp-skd-fact">{f}</span>)}
        </div>
        {contact.length > 0 && <p className="rp-sk-meta">{contact.join(" · ")}</p>}
        {s.notes && <p className="rp-sk-meta">{s.notes}</p>}
        {(onEdit || onWrite) && <div className="rp-skd-moves">
          {onWrite && <SecondaryButton size="sm" className="rp-skd-btn" onClick={onWrite}>Write to them</SecondaryButton>}
          {onEdit && <SecondaryButton size="sm" className="rp-skd-btn" onClick={onEdit}>{s.email ? "Edit details" : "Add their email"}</SecondaryButton>}
        </div>}
      </section>
      <ul className="rp-sk-tiles rp-skd-tiles" aria-label="Where things stand">
        <li className="rp-sk-tile" data-tone="sky"><span>On their shelf</span><strong>{s.onShelf}</strong><small>{s.sent} sent · {s.sold} sold</small></li>
        <li className="rp-sk-tile" data-tone="apricot"><span>They owe you</span><strong>{owedText}</strong><small>{s.overdue.length ? `${s.overdue.length} overdue` : "Nothing overdue"}</small></li>
        <li className="rp-sk-tile" data-tone="mint"><span>Paid so far</span><strong>{s.paid.length ? moneyText(s.paid) : "Nothing"}</strong><small>{s.returned} returned</small></li>
      </ul>
      {(s.mismatch || s.owedMismatch) && (
        <p className="rp-sk-alert" role="status">{w("The running totals saved for this stockist don't match what the ledger adds up to. The ledger is the one to trust; the balance below shows which figure differs.")}</p>
      )}
      {notice && <NoticeLine notice={notice} />}
      {s.sold > 0 && months.some((m) => m.qty) && (
        <section className="rp-skd-card">
          <h3 className="rp-skd-h">Sold there each month</h3>
          <div className="rp-skd-bars"><Bars tone="ink" label={`Sold at ${s.name} each month`} bars={months.map((m, i) => ({ key: m.month, value: m.qty, tip: `${monthName(m.month, "long")}: ${m.qty}`, axis: monthName(m.month, "short"), label: m.qty ? String(m.qty) : undefined, strong: i === months.length - 1 }))} /></div>
        </section>
      )}
      <section className="rp-skd-card">
        <h3 className="rp-skd-h">{w("Books with them")}</h3>
        {s.titles.length ? (
          <ul className="rp-sk-list">
            {s.titles.map((t) => (
              <li key={t.bookId} className="rp-skd-book">
                <div className="rp-skd-book-top">
                  <Photo src={photoOf({ id: t.bookId, title: t.bookTitle })} name={t.bookTitle} size={44} />
                  <strong>{t.bookTitle}</strong>
                  <span className="rp-sk-amount">{t.owed > 0 ? fmt(t.owed, t.code) : "Nothing owed"}</span>
                </div>
                <dl className="rp-skd-nums">
                  <div><dt>Sent</dt><dd>{t.sent}</dd></div><div><dt>Sold</dt><dd>{t.sold}</dd></div>
                  <div><dt>Returned</dt><dd>{t.returned}</dd></div><div><dt>On shelf</dt><dd>{t.onShelf}</dd></div>
                </dl>
                {t.mismatch && <span className="rp-sk-meta rp-sk-warn">{t.figures.filter((f) => f.off).map((f) => `${f.label}: card ${f.card}, ledger ${f.ledger}`).join(" · ")}</span>}
                {onMove && <div className="rp-skd-moves" role="group" aria-label={`Record for ${t.bookTitle}`}>
                  <SecondaryButton size="sm" className="rp-skd-btn" onClick={() => onMove(t.bookId, "send")}>{w("Send copies")}</SecondaryButton>
                  <SecondaryButton size="sm" className="rp-skd-btn" disabled={!t.onShelf} onClick={() => onMove(t.bookId, "sale")}>Record sale</SecondaryButton>
                  <SecondaryButton size="sm" className="rp-skd-btn" disabled={!t.onShelf} onClick={() => onMove(t.bookId, "return")}>Return</SecondaryButton>
                </div>}
              </li>
            ))}
          </ul>
        ) : <p className="rp-sk-none">{w("No books with this stockist yet.")}</p>}
      </section>
      <section className="rp-skd-card">
        <div className="rp-skd-head"><h3 className="rp-skd-h">Invoices</h3>{onNewInvoice && <InkButton size="sm" onClick={onNewInvoice}>New invoice</InkButton>}</div>
        <InvoiceRows invoices={s.invoices} onPay={onPay} />
      </section>
      <section className="rp-skd-card">
        <div className="rp-skd-head"><h3 className="rp-skd-h">Ledger</h3>{s.ledger.length > 0 && <SecondaryButton size="sm" className="rp-skd-btn" onClick={download}>Download</SecondaryButton>}</div>
        {s.ledger.length ? <Ledger rows={s.ledger} /> : <p className="rp-sk-none">Nothing in the ledger for this stockist yet.</p>}
      </section>
    </div>
  );
}

type Notice = { tone: "ok" | "warn" | "error"; lines: string[] };

function NoticeLine({ notice }: { notice: Notice }) {
  return <div className="rp-sk-notice" data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>{notice.lines.map((l) => <p key={l}>{l}</p>)}</div>;
}

export function StockistsList({ view, onSaved, onNewInvoice, books, states, pages = "loading", onPages, onRetryPages }: { view: StockistsView; pages?: PagesState; onPages?: (change: (list: StockistPageLink[]) => StockistPageLink[]) => void; onRetryPages?: () => void; onSaved?: (bookId: string, state: Record<string, any>) => void; onNewInvoice?: (stockist: string) => void; books?: Record<string, any>[]; states?: Record<string, any> }) {
  const w = useShopWords();
  const [open, setOpen] = useState<string | null>(null);
  const [paying, setPaying] = useState<StockistInvoice | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [move, setMove] = useState<{ bookId: string; kind: MoveKind } | null>(null);
  const [writing, setWriting] = useState(false);
  const [details, setDetails] = useState<"add" | "edit" | null>(null);
  const canWrite = !!(onSaved && books && books.length);
  const moveBook = move && books ? books.find((b) => b.id === move.bookId) : undefined;
  const current = view.stockists.find((s) => s.key === open) || null;
  const summary = useMemo(() => stockistsSummary(view), [view]);
  // v4: one action per row. Settle marks their one open invoice paid (or opens them when there are several); money
  // owed with no invoice yet asks for one; anything else is up to date.
  const settle = (s: Stockist) => {
    const open = s.invoices.filter((i) => i.payable);
    setNotice(null); setOpen(s.key);
    if (open.length === 1) setPaying(open[0]);
  };
  const action = (s: Stockist) => {
    if (s.invoices.some((i) => i.payable)) return <SecondaryButton size="sm" onClick={() => settle(s)} aria-label={`Settle with ${s.name}`}>Settle</SecondaryButton>;
    if (s.owed.length && onNewInvoice) return <SecondaryButton size="sm" onClick={() => { setNotice(null); onNewInvoice(s.name); }} aria-label={`Bill ${s.name}`}>Bill them</SecondaryButton>;
    return null;
  };
  const photoOf = usePhotoFinder();
  const [theirPages, setTheirPages] = useState(false);
  const known = Array.isArray(pages) ? pages : [];
  const shopOf = (key: string) => view.stockists.find((s) => s.key === key);
  // One count and one ask at a time, the oldest first: the next one takes its place.
  const counted = onSaved && onPages && books ? known.filter((p) => p.count && shopOf(p.key)).sort((a, b) => a.count!.id - b.count!.id) : [];
  const asking = onSaved && onPages && books ? known.filter((p) => p.more && shopOf(p.key)).sort((a, b) => a.more!.at.localeCompare(b.more!.at)) : [];
  const [show, setShow] = useState<"all" | "owes" | "overdue">("all");
  const [query, setQuery] = useState("");
  const owing = useMemo(() => view.stockists.filter((s) => s.owed.length).sort((a, b) => b.overdue.length - a.overdue.length || (b.owed[0]?.amount || 0) - (a.owed[0]?.amount || 0)), [view]);
  const late = view.stockists.filter((s) => s.overdue.length);
  const lateNote = (s: Stockist) => s.overdue.length ? `invoice ${Math.max(...s.overdue.map((i) => i.daysLate ?? 0))} days late` : summary.pendingByStockist[s.key] ? `${summary.pendingByStockist[s.key]} ${copyWord(w, summary.pendingByStockist[s.key])} sold` : "";
  const onShelves = useMemo(() => {
    const out = new Map<string, { id: string; title: string; n: number }>();
    for (const s of view.stockists) for (const t of s.titles) if (t.onShelf > 0) out.set(t.bookId, { id: t.bookId, title: t.bookTitle, n: (out.get(t.bookId)?.n || 0) + t.onShelf });
    return [...out.values()].sort((a, b) => b.n - a.n);
  }, [view]);
  const shown = [...owing, ...view.stockists.filter((s) => !s.owed.length)].filter((s) => (show === "all" || (show === "owes" ? s.owed.length > 0 : s.overdue.length > 0)) && `${s.name} ${where(s)}`.toLowerCase().includes(query.trim().toLowerCase()));
  const openShop = (s: Stockist) => { setNotice(null); setOpen(s.key); };
  const settledOn = (s: Stockist) => summary.lastSettled[s.key] ? `Last settled ${shopShortDay(summary.lastSettled[s.key]!)}` : "Never settled";
  // v4: Add a stockist and Edit details are their own page (Back returns to the list).
  if (details && onSaved && books && (details === "add" || current)) return (
    <StockistDetailsDialog books={books} shop={details === "edit" ? current!.name : undefined}
      bookIds={details === "edit" ? current!.titles.map((t) => t.bookId) : undefined}
      store={details === "edit" ? firstStore(states, current!) : null}
      onClose={() => setDetails(null)} onBookSaved={onSaved}
      onDone={(text) => { if (details === "edit") setOpen(null); setDetails(null); setNotice({ tone: "ok", lines: [text] }); }} />
  );
  if (theirPages && onPages) return <StockistPagesView stockists={view.stockists} pages={pages} onPages={onPages} onRetry={onRetryPages} onBack={() => setTheirPages(false)} />;
  const owedTile = owing.length ? (
    <BoardTile title="They owe you" tone="apricot">
      <BigFigure text={moneyText(summary.owed)} />
      <TileList label="Who owes you">{owing.slice(0, 3).map((s) => <TileRow key={s.key} media={<Initials name={s.name} plain />} name={s.name} note={[moneyText(s.owed), lateNote(s)].filter(Boolean).join(", ")} warn={s.overdue.length > 0} onOpen={() => openShop(s)} />)}</TileList>
    </BoardTile>
  ) : (
    <BoardTile title="They owe you" art="store" tone="mint">
      <p className="rp-btile-big" data-size="words">Every stockist is paid up</p>
      <p className="rp-btile-note">When a shop sells something of yours, what it owes shows here.</p>
    </BoardTile>
  );
  // Who has paid this year, the three biggest. One currency only: bars in two can't be compared.
  const code = summary.settledThisYear.length === 1 ? summary.settledThisYear[0].code : "";
  const settlers = !code ? [] : view.stockists.map((x) => ({ key: x.key, name: x.name, total: x.invoices.reduce((n, i) => (i.paidAt != null && new Date(i.paidAt).getFullYear() === new Date().getFullYear() ? n + i.total : n), 0) }))
    .filter((x) => x.total > 0).sort((p, q) => q.total - p.total).slice(0, 3);
  const said = (text: string) => setNotice({ tone: "ok", lines: [text] });
  return (
    <div className="rp-sk">
      {canWrite && view.stockists.length > 0 && <PageActions><InkButton onClick={() => { setNotice(null); setDetails("add"); }}>Add a stockist</InkButton></PageActions>}
      {view.stockists.length ? (<>
        <Board label="Stockists at a glance">
          {counted[0] ? <CountTile key={`${counted[0].key}:${counted[0].count!.id}`} shop={shopOf(counted[0].key)!} count={counted[0].count!} waiting={counted.length - 1} books={books!} photoOf={photoOf} onSaved={onSaved!}
            onDone={(text) => { onPages!((list) => list.map((p) => (p.key === counted[0].key ? { ...p, count: null } : p))); said(text); }} /> : owedTile}
          {asking[0] ? <MoreTile key={`${asking[0].key}:${asking[0].more!.at}`} shop={shopOf(asking[0].key)!} more={asking[0].more!} waiting={asking.length - 1} books={books!} states={states || {}} photoOf={photoOf} onSaved={onSaved!}
            onDone={(text) => { onPages!((list) => list.map((p) => (p.key === asking[0].key ? { ...p, more: null } : p))); said(text); }} /> : counted[0] ? owedTile : null}
          <BoardTile title="On their shelves" tone="sky" phone={canWrite && !!onPages}>
            <p className="rp-btile-big">{summary.unitsOut} <small>{copyWord(w, summary.unitsOut)}</small></p>
            <p className="rp-btile-note">{view.stockists.length === 1 ? "at 1 shop" : `at ${view.stockists.length} shops`}</p>
            {canWrite && onPages
              ? <div className="rp-btile-foot"><SecondaryButton onClick={() => { setNotice(null); setTheirPages(true); }}>Their pages</SecondaryButton></div>
              : <PhotoStack items={onShelves.map((t) => ({ src: photoOf(t), name: t.title }))} />}
          </BoardTile>
          {!counted.length && !asking.length && <BoardTile title="Settled this year" chart="mint" art={settlers.length > 1 ? undefined : "coins"}>
            <p className="rp-btile-big" data-size="money">{moneyText(summary.settledThisYear) || "Nothing yet"}</p>
            {summary.settledCount > 0 && <p className="rp-btile-note">{summary.settledCount === 1 ? "1 invoice paid" : `${summary.settledCount} invoices paid`}</p>}
            {settlers.length > 1 && <RankBars label="Settled this year, by stockist" rows={settlers.map((x) => ({ key: x.key, name: x.name, value: x.total, text: moneyText([{ code, amount: x.total }]) }))} />}
          </BoardTile>}
        </Board>
        {view.otherOverdue > 0 && (
          <p className="rp-notes-line" role="status">{view.otherOverdue === 1 ? "1 more late invoice is" : `${view.otherOverdue} more late invoices are`} for people, not stockists: see Invoices.</p>
        )}
        <ListCard label="Stockists" head={<>
          <FilterTabs label="Show" value={show} onChange={setShow} tabs={[
            { id: "all" as const, label: "All", count: view.stockists.length },
            { id: "owes" as const, label: "Owe you", count: owing.length },
            ...(late.length || show === "overdue" ? [{ id: "overdue" as const, label: "Late", count: late.length }] : []),
          ]} />
          {view.stockists.length > 5 && <SearchField label="Search stockists" placeholder="Shop or town" value={query} onChange={(e) => setQuery(e.target.value)} />}
        </>}>
          {shown.length ? (
            <table className="rp-listtable">
              <caption className="rp-sr-only">Stockists</caption>
              <thead><tr>
                <th scope="col" colSpan={2}>Shop</th>
                <th scope="col" className="rp-wide"><span className="rp-stock-legend"><span data-look="ink">On their shelf</span><span data-look="soft">Sold</span></span></th>
                <th scope="col">Owes you</th>
                {onSaved && <th scope="col"><span className="rp-sr-only">What to do</span></th>}
              </tr></thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.key} data-open="" onClick={() => openShop(s)}>
                    <td className="ls-pic"><Initials name={s.name} /></td>
                    <td><button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); openShop(s); }} aria-label={`Open ${s.name}: balance, invoices and ledger`}>{s.name}</button>
                      <span className="rp-row-sub">{s.city || where(s)}<span className="rp-wide-only">{`${s.city && (s.region || s.country) ? `, ${[s.region, s.country].filter(Boolean).join(", ")}` : ""}${where(s) ? ", " : ""}${s.rate}% commission`}</span></span></td>
                    <td className="rp-wide rp-stock-parts"><PartBar parts={[{ key: "shelf", value: s.onShelf, name: "On their shelf", look: "ink" }, { key: "sold", value: s.sold, name: "Sold", look: "soft" }]} />
                      <span className="rp-row-sub">{[`${s.onShelf} on their shelf`, `${s.sold} sold`, s.returned ? `${s.returned} returned` : ""].filter(Boolean).join(", ")}</span></td>
                    <td>{s.owed.length ? <strong>{moneyText(s.owed)}</strong> : <span className="ls-quiet">Nothing</span>}
                      <span className="rp-row-sub">{s.overdue.length ? lateNote(s).replace("invoice", "Invoice") : settledOn(s)}</span>
                      {s.state === "mismatch" && <StatusBadge glyph={false} tone={STATE_BADGE.mismatch.tone}>{STATE_BADGE.mismatch.words}</StatusBadge>}</td>
                    {onSaved && <td className="ls-acts" onClick={(e) => e.stopPropagation()}>{action(s)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <EmptyState inline title="No stockists match" description="Nothing here fits this filter." action={<SecondaryButton onClick={() => { setShow("all"); setQuery(""); }}>Show every stockist</SecondaryButton>} />}
        </ListCard>
      </>) : <EmptyState sketch="rows" icon="🏪" title="No stockists yet" description={w(books?.length === 0 ? "Add a book first, then the shops that hold your copies go here, with what they owe you." : "Shops that hold your books on consignment appear here, with what they owe you.")} action={canWrite ? <InkButton onClick={() => { setNotice(null); setDetails("add"); }}>Add a stockist</InkButton> : books?.length === 0 ? <GoToProducts /> : undefined} />}
      <Drawer open={!!current} onClose={() => { setOpen(null); setNotice(null); }} title={current?.name || ""} description={onSaved ? undefined : "Read-only."}>
        {current && <Detail s={current} notice={notice} onPay={onSaved ? (i) => { setNotice(null); setPaying(i); } : undefined}
          onMove={onSaved && books ? (bookId, kind) => { setNotice(null); setMove({ bookId, kind }); } : undefined}
          onWrite={onSaved && current.email ? () => { setNotice(null); setWriting(true); } : undefined}
          onEdit={canWrite && current.titles.length ? () => { setNotice(null); setDetails("edit"); } : undefined}
          onNewInvoice={onSaved && onNewInvoice ? () => { const name = current.name; setOpen(null); setNotice(null); onNewInvoice(name); } : undefined} />}
      </Drawer>
      {current && writing && current.email && <WriteNote title={`Write to ${current.name}`} name={current.contact || current.name} to={current.email} about={current.email} ideas={stockistIdeas(current, shopProfile.name || "")}
        start={stockistNext(current, dayOf(Date.now(), shopTimeZone()))?.kind === "ask" ? stockistIdeas(current, shopProfile.name || "")[0] : undefined} onClose={() => setWriting(false)} />}
      {current && move && moveBook && onSaved && (
        <StockistMoveDialog kind={move.kind} shop={current.name} rate={current.rate} bookId={move.bookId} book={moveBook} onClose={() => setMove(null)}
          onSaved={(bookId, state, text) => { onSaved(bookId, state); setNotice({ tone: "ok", lines: [text] }); setMove(null); }} />
      )}
      {!current && notice && <NoticeLine notice={notice} />}
      {current && paying && onSaved && (
        <MarkPaidDialog invoice={{ ...paying, from: current.name, email: paying.email || current.email }}
          others={current.invoices.filter((i) => i.payable && i.id !== paying.id).reduce((all: Owed[], i) => { addMoney(all, i.code, i.total); return all; }, [])} onClose={() => setPaying(null)}
          onSaved={(bookId, state, n) => { onSaved(bookId, state); setNotice(n); setPaying(null); }} />
      )}
    </div>
  );
}

/** The shop's own record in its first title, for the Edit details form (it holds the street address and postal code). */
function firstStore(states: Record<string, any> | undefined, s: Stockist) {
  const st = states?.[s.titles[0]?.bookId];
  try { return st ? storeIn(st, s.name) : null; } catch { return null; }
}

export function StockistsPage({ load, onOpen }: Partial<NativePageProps> & { load?: () => Promise<StockroomRecords> }) {
  return <RecordsGate what="stockists" load={load}>{(records) => <StockistsBoard initial={records} onOpen={onOpen} />}</RecordsGate>;
}

/** Keeps the records on screen and swaps in a book's saved state (other devices' rows included, WRITING.md rule 5). */
// Invoices has its own page (v3): a stockist's "New invoice" opens it with that stockist.
function StockistsBoard({ initial, onOpen }: { initial: StockroomRecords; onOpen?: NativePageProps["onOpen"] }) {
  const [records, setRecords] = useState(initial);
  const view = useMemo(() => buildStockists(records), [records]);
  const [pages, setPages] = useState<PagesState>("loading");
  // Each page keeps to the titles its shop carries, so asking again after a title moves in or out keeps them right.
  const carried = JSON.stringify(view.stockists.map((s) => ({ name: s.name, bookIds: s.titles.map((t) => t.bookId) })));
  const loadPages = useCallback(() => {
    let live = true;
    stockistPagesApi.list(JSON.parse(carried)).then((list) => { if (live) setPages(list); }, () => { if (live) setPages((was) => (Array.isArray(was) ? was : "error")); });
    return () => { live = false; };
  }, [carried]);
  useEffect(loadPages, [loadPages]);
  const saved = (bookId: string, state: Record<string, any>) => setRecords((r) => ({ ...r, states: { ...r.states, [bookId]: state } }));
  return (
    <div className="rp-sk">
      <StockistsList view={view} onSaved={saved} onNewInvoice={(id) => onOpen?.("invoices", { bookId: id })} books={records.books as Record<string, any>[]} states={records.states as Record<string, any>}
        pages={pages} onPages={(change) => setPages((was) => change(Array.isArray(was) ? was : []))} onRetryPages={() => { setPages("loading"); loadPages(); }} />
    </div>
  );
}
