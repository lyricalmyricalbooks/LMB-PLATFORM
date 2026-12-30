// Tax & Bookkeeping › Money in and out (round two, 24 December 2026, Julian's approved drawing): what is in the shop's
// accounts, the bank's lines to sort one at a time, and one dated list of everything that came in and went out. The bank's
// lines come from files any bank lets its customers download, or from the paid live connection. An accountant sees it all and
// changes nothing. Notes: docs/agent-notes/admin/2026-12-24-tax-bookkeeping-round-two.md.
import { ArrowDownLeft, ArrowRightLeft, BadgeCheck, CalendarDays, ChevronDown, Coins, FileSpreadsheet, HeartHandshake, Landmark, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fmt, getBookCurrencyCode } from "@stockroom/money.js";

import { hasPublisherTools } from "../../../shared/shopSells";
import { setPageCount } from "../pageCounts";
import { usePhotoFinder, type PhotoFinder } from "../productPhotos";
import { BoardTile, FilterTabs, ListCard, Photo, PhotoStack, RowPic } from "../riso/board";
import { ActionMenu, Drawer, EmptyState, GhostButton, PrimaryButton, SearchField, SecondaryButton, useConfirm } from "../riso/components";
import { useShopSells } from "../shopWords";
import { accountViews, cluesFor, ledgerDays, type AccountView, type Clue } from "./bankAccounts";
import { addOnPriceWords, nextBankWords, type AccountLine, type BankView } from "./bankFeedApi";
import { AccountDialog, BankFileDialog } from "./BankFileDialog";
import { BankHero, BooksHero, dayWords, moneyOf } from "./BankHero";
import { costsUsed, lineWords, makerPayments, sortedWords, suggestMatches, sureMatches } from "./bankMatch";
import { costIcon } from "./costIcon";
import { invoiceList } from "./invoiceMake";
import { LedgerLineActions } from "./LedgerLineActions";
import { openBills, openInvoices } from "./moneyDue";
import { byMonth, moneyEntries, monthName, saleLook, weekday, type MoneyEntry } from "./moneyList";
import { filterLedger } from "./moneyReports";
import { PlaidLogo } from "./PlaidLogo";
import { checkedAgo } from "./receiptInboxApi";
import { payoutChip, reconcileModel, type PayoutRow } from "./reconcileModel";
import type { SaveNote } from "./saveTaxCenter";
import type { StockroomRecords } from "./stockroomData";
import { isEditableLine } from "./taxLedger";
import { canUndo, useBank, type Bank, type BankDeps } from "./useBank";
import { WhatIsThis } from "./WhatIsThis";
import "./moneyInOut.css";

type Row = Record<string, any>;
type Show = "all" | "in" | "out" | "payouts";

export function MoneyInOut({ records, rows, orders, currency, span, spanText, today, onTaxCenter, onState, onOpen, notes, bankDeps }: {
  records: StockroomRecords; /** The ledger's lines for the picked period. */ rows: Row[]; orders: Row[] | "loading" | "failed"; currency: string;
  /** The picked period: "2026" or "2026-Q2". */ span: string; spanText: string; today: string;
  /** Missing for the accountant, who changes nothing. */ onTaxCenter?: (tc: Row) => void; onState?: (bookId: string, state: Record<string, unknown>) => void;
  onOpen?: (page: string) => void; /** One line above the tiles (missing exchange rates). */ notes?: ReactNode; bankDeps?: BankDeps;
}) {
  const tc = records.taxCenter as Row | null, canChange = !!onTaxCenter;
  const bank = useBank({ taxCenter: tc, onTaxCenter, onState, ...bankDeps });
  const { view } = bank;
  const sells = useShopSells(), photoOf = usePhotoFinder();
  const [account, setAccount] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<AccountView | null>(null);
  const [ask, confirmNode] = useConfirm();

  const accounts = useMemo(() => (view ? accountViews(view) : []), [view]);
  const names = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const paid = useMemo(() => reconcileModel(Array.isArray(orders) ? orders : []), [orders]);
  const bills = useMemo(() => openBills(records, today), [records, today]);
  const invoices = useMemo(() => invoiceList(records).filter((r) => r.status === "sent"), [records]);
  const makers = useMemo(() => makerPayments(records.books as Row[], records.states as Record<string, Row>, (b) => getBookCurrencyCode(b)), [records]);
  const sorting = useMemo(() => (view ? suggestMatches({ lines: view.waiting, payouts: paid.payouts, taxCenter: tc, matches: view.matches, currency: paid.currency, bills, invoices: openInvoices(records, today), makers }).filter((r) => !r.line.pending) : []), [view, paid, tc, bills, records, today, makers]);
  // What can be matched comes first; the rest follow, newest first.
  const deck = useMemo(() => [...sorting].sort((a, b) => Number(sure(b)) - Number(sure(a))), [sorting]);
  const all = useMemo(() => sureMatches(sorting), [sorting]);
  const used = useMemo(() => costsUsed(view?.matches || []), [view]);
  useEffect(() => { setPageCount("stockroom/reconcile", "bank", sorting.length); }, [sorting.length]);
  const items = useMemo(() => {
    const by = new Map<string, Row>((Array.isArray(orders) ? orders : []).map((o) => [String(o.id), o]));
    return (id: string) => ((by.get(id)?.items || []) as Row[]).filter((i) => i && !i.promoGift).map((i) => ({ id: String(i.id || ""), title: String(i.title || "") }));
  }, [orders]);

  const hasBank = !!view && (view.lines.length > 0 || view.waiting.length > 0 || accounts.length > 0);
  const connect = (bankId?: string) => bank.run("connect", () => bank.api.connect(bankId), bankId ? "Signed in again. Your bank is back." : "Bank connected. Its lines are on their way.");
  const another = async () => { const extra = view ? nextBankWords(view) : ""; if (!extra || await ask({ title: "Connect another bank?", message: extra, confirmLabel: "Connect a bank" })) { setAdding(false); void connect(); } };
  const live = canChange && view ? () => { if (view.addOn.on) void another(); else window.location.hash = "#settings/plan"; } : undefined;
  const stuck = view?.banks.find((b) => b.needsSignIn);
  const open = accounts.find((a) => a.id === account) || null;
  const came = rows.reduce((t, r) => (counts(r) && isIn(r) ? t + (Number(r.baseAmount) || 0) : t), 0), went = rows.reduce((t, r) => (counts(r) && !isIn(r) ? t + (r.refund ? -1 : 1) * (Number(r.baseAmount) || 0) : t), 0);
  const bookDays = useMemo(() => ledgerDays(rows, ...spanDays(span, today, rows)), [rows, span, today]);

  return (
    <>
      {notes}
      {stuck && <p className="rp-mo-notice" role="status"><span><b>{stuck.name}</b> wants you to sign in again, so new lines have stopped arriving.</span>
        {canChange && <SecondaryButton size="sm" busy={bank.busy === "connect"} onClick={() => void connect(stuck.id)}>Sign in again</SecondaryButton>}</p>}
      {!view ? <div className="rp-board rp-mo-top" aria-busy="true"><div className="rp-btile rp-mo-hero rp-mo-wait" data-tone="mint"><p className="rp-sr-only" role="status">Opening your accounts…</p></div><div className="rp-btile rp-mo-wait" /></div>
        : hasBank ? <div className="rp-board rp-mo-top">
          <BankHero accounts={accounts} currency={currency} today={today} picked={account} onPick={setAccount} canChange={canChange} />
          <WhatIsThis bank={bank} rows={deck} sure={all} taxCenter={tc} used={used} payouts={paid.payouts} bills={bills} invoices={invoices} makers={makers} hasMakers={makers.length > 0 || hasPublisherTools(sells)}
            accountName={(l) => names.get(l.accountId || "") || l.account} orderItems={items} photoOf={photoOf} canChange={canChange} />
        </div>
        : <div className="rp-board rp-mo-top">
          <BooksHero days={bookDays} came={came} went={went} currency={currency} span={spanText} />
          <NoBankYet view={view} bank={bank} canChange={canChange} onFile={() => setAdding(true)} onConnect={() => void connect()} />
        </div>}
      {open && view ? <AccountList key={open.id} account={open} view={view} bank={bank} taxCenter={tc} canChange={canChange} onBack={() => setAccount("")} onFile={() => setAdding(true)} onEdit={() => setEditing(open)} onConnect={() => void another()} ask={ask} />
        : <MoneyList rows={rows} records={records} currency={currency} payouts={paid.payouts} payCode={paid.currency} orders={orders} span={span} taxCenter={tc} onTaxCenter={onTaxCenter} onOpen={onOpen} photoOf={photoOf} itemsOf={items}
          onFile={canChange && hasBank ? () => setAdding(true) : undefined} />}
      {adding && view && <BankFileDialog api={bank.api} view={view} accounts={accounts} homeCurrency={currency} today={today} start={account} onClose={() => setAdding(false)} onConnect={live}
        onAdded={(next, words) => { bank.setView(next); bank.clearUndo(); bank.setNote({ tone: "ok", text: words }); setAdding(false); }} />}
      {editing && <AccountDialog account={editing} today={today} busy={bank.busy === "account"} onClose={() => setEditing(null)}
        onSave={(change) => void bank.run("account", () => bank.api.account(editing.id, change), "Saved.").then((v) => { if (v) setEditing(null); })} />}
      {confirmNode}
    </>
  );
}

const sure = ({ suggestion: s }: { suggestion: { kind: string } }) => s.kind !== "none" && s.kind !== "new";
/** A refund on a ticket or a rental is income below zero in the books, and money out here. */
const isIn = (r: Row) => !!r.isIncome && !r.refund;
const counts = (r: Row) => !r.voided && r.affectsCashFlow !== false && r.type !== "Transfer";
/** The days the books' own chart covers: the picked period up to today, at most its last three months with something in them. */
function spanDays(span: string, today: string, rows: Row[]): [string, string] {
  const [year, q] = span.split("-Q"), first = q ? (Number(q) - 1) * 3 + 1 : 1, last = q ? first + 2 : 12, two = (n: number) => String(n).padStart(2, "0");
  const end = [`${year}-${two(last)}-${new Date(Date.UTC(Number(year), last, 0)).getUTCDate()}`, today].sort()[0];
  const begun = rows.map((r) => String(r.date || "").slice(0, 10)).filter(Boolean).sort()[0] || end;
  return [[`${year}-${two(first)}-01`, `${begun.slice(0, 7)}-01`].sort()[1], end];
}

/** The second tile before the first bank line: what adding one brings, free first and the paid connection quietly under it. */
function NoBankYet({ view, bank, canChange, onFile, onConnect }: { view: BankView; bank: Bank; canChange: boolean; onFile: () => void; onConnect: () => void }) {
  const note = bank.note && <p className="rp-mo-said" data-tone={bank.note.tone} role={bank.note.tone === "error" ? "alert" : "status"}><span>{bank.note.text}</span></p>;
  if (!canChange) return <BoardTile title="The bank’s side" tone="sky" className="rp-mo-none" phone><p className="rp-btile-line">No bank lines yet. The shop’s owner adds them.</p></BoardTile>;
  const joined = view.banks.length > 0;
  return (
    <BoardTile title={joined ? "Your bank is connected" : "Check it against your bank"} tone="sky" className="rp-mo-none" phone art="sheet">
      <p className="rp-btile-line">{joined ? "Its first lines are on their way. You can also add a file from another bank." : "Add the file your bank lets you download. Each line finds its sale or cost, and you see at once if something is missing."}</p>
      <div className="rp-mo-go"><PrimaryButton onClick={onFile}><FileSpreadsheet size={16} aria-hidden /> Add a bank file</PrimaryButton></div>
      {note}
      {!joined && (view.available
        ? <p className="rp-mo-small">{view.addOn.on ? <>Or <button type="button" className="rp-mo-link" disabled={!!bank.busy} onClick={onConnect}>connect your bank</button> with <PlaidLogo /> and new lines arrive by themselves.</>
          : <>Or let lines arrive by themselves with <PlaidLogo />. {addOnPriceWords(view.addOn)} <a className="rp-mo-link" href="#settings/plan">See it</a></>}</p>
        : <p className="rp-mo-small">A live connection to your bank is opening soon.</p>)}
    </BoardTile>
  );
}

const INCOME_PIC: Record<string, { icon: LucideIcon; tone: "lilac" | "mint" | "sky" }> = {
  booking: { icon: CalendarDays, tone: "lilac" }, bookingTip: { icon: Coins, tone: "mint" }, gift: { icon: HeartHandshake, tone: "mint" }, membership: { icon: BadgeCheck, tone: "sky" },
};
function EntryPic({ e, photoOf }: { e: MoneyEntry; photoOf: PhotoFinder }) {
  if (e.pics.length > 1) return <PhotoStack items={e.pics.map((p) => ({ src: photoOf(p), name: p.title }))} size={40} />;
  if (e.pics.length) return <Photo src={photoOf(e.pics[0])} name={e.pics[0].title} size={40} />;
  if (e.way === "move") return <RowPic icon={ArrowRightLeft} />;
  return <RowPic icon={e.way === "in" ? INCOME_PIC[e.source]?.icon || ArrowDownLeft : costIcon(e.cat)} />;
}

/** How many finds a search draws at once: drawing years of them on every letter made typing slow. */
const FOUND = 40;
/** The month's heading with its two columns, then a row of days. */
function Months<T extends { day: string }>({ list, start = 1, menus, children, more }: { list: T[]; start?: number; /** Its rows end in a menu. */ menus?: boolean; children: (e: T) => ReactNode; /** False while searching: finds from every month, a screenful or two at a time. */ more?: boolean }) {
  const finding = more === false;
  const [shown, setShown] = useState(start), [found, setFound] = useState(FOUND);
  const months = useMemo(() => byMonth(finding ? list.slice(0, found) : list), [list, finding, found]);
  const own = finding ? months : months.slice(0, shown), next = finding ? undefined : months[shown];
  const years = new Set(months.map((m) => m.month.slice(0, 4))).size > 1;
  return (
    <>
      {own.map((m) => (
        <section key={m.month} className="rp-mo-month" data-menus={menus ? "" : undefined} aria-label={monthName(m.month, true)}>
          <header><h3>{monthName(m.month, years)}</h3><span>In</span><span>Out</span></header>
          <ul className="rp-mo-days">{m.days.map((d) => (
            <li key={d.day} className="rp-mo-day"><div className="rp-mo-date"><b>{Number(d.day.slice(8)) || "–"}</b> {weekday(d.day)}</div><ul>{d.list.map(children)}</ul></li>
          ))}</ul>
        </section>
      ))}
      {finding && list.length > found && <div className="rp-mo-next"><SecondaryButton size="sm" onClick={() => setFound((n) => n + FOUND)}>Show more</SecondaryButton></div>}
      {next && <div className="rp-mo-next"><SecondaryButton size="sm" onClick={() => setShown((n) => n + 1)}>Show {monthName(next.month, years)}</SecondaryButton></div>}
    </>
  );
}

function Line({ pic, title, note, cat, dot, way, amount, extra, onToggle, open, voided, children, end }: {
  pic: ReactNode; title: string; note?: ReactNode; cat: string; dot: string; way: "in" | "out" | "move"; amount: string; extra?: string; onToggle?: () => void; open?: boolean; voided?: boolean; children?: ReactNode; end?: ReactNode;
}) {
  const body = <>
    <span className="rp-mo-pic">{pic}</span>
    <span className="rp-mo-what"><b>{title}{onToggle && <ChevronDown size={14} aria-hidden />}</b>{note ? <small>{note}</small> : <small className="rp-mo-catphone">{cat}</small>}</span>
    <span className="rp-mo-cat" data-dot={dot}>{cat}</span>
    <span className="rp-mo-amount" data-way={way}>{amount}{extra && <small>{extra}</small>}</span>
  </>;
  return (
    <li className="rp-mo-entry" data-voided={voided || undefined} >
      {onToggle ? <button type="button" className="rp-mo-row" aria-expanded={!!open} onClick={onToggle}>{body}</button> : <div className="rp-mo-row">{body}</div>}
      {end}
      {open && children}
    </li>
  );
}

function MoneyList({ rows, records, currency, payouts, payCode, orders, span, taxCenter, onTaxCenter, onOpen, photoOf, itemsOf, onFile }: {
  rows: Row[]; records: StockroomRecords; currency: string; payouts: PayoutRow[]; payCode: string; orders: Row[] | "loading" | "failed"; span: string; taxCenter: Row | null;
  onTaxCenter?: (tc: Row) => void; onOpen?: (page: string) => void; photoOf: PhotoFinder; itemsOf: (id: string) => Array<{ id: string; title: string }>; onFile?: () => void;
}) {
  const [show, setShow] = useState<Show>("all"), [query, setQuery] = useState(""), [open, setOpen] = useState(""), [note, setNote] = useState<SaveNote | null>(null);
  const [payout, setPayout] = useState<PayoutRow | null>(null);
  const look = useMemo(() => saleLook(records), [records]);
  const list = useMemo(() => (show === "payouts" ? [] : moneyEntries(filterLedger(rows, { type: show === "in" ? "sales" : show === "out" ? "expenses" : "all", query }), look, currency)), [rows, show, query, look, currency]);
  const [year, q] = span.split("-Q");
  const paid = useMemo(() => payouts.filter((p) => (!p.date ? !query : p.date.startsWith(year) && (!q || Math.ceil(Number(p.date.slice(5, 7)) / 3) === Number(q))) && (!query.trim() || p.orders.some((o) => o.num.toLowerCase().includes(query.trim().toLowerCase())) || String(p.netCents / 100).includes(query.trim())))
    .map((p) => ({ ...p, day: p.date })), [payouts, year, q, query]);
  const looking = !!query.trim(), empty = show === "payouts" ? !paid.length : !list.length;
  const reading = show === "payouts" && !Array.isArray(orders);
  return (
    <ListCard label="Money in and out" head={<>
      <FilterTabs label="Show" value={show} onChange={(s) => { setShow(s); setOpen(""); }} tabs={[{ id: "all", label: "Everything" }, { id: "in", label: "In" }, { id: "out", label: "Out" }, ...(payouts.length || reading ? [{ id: "payouts" as const, label: "Card payouts" }] : [])]} />
      <SearchField label="Search money in and out" placeholder={show === "payouts" ? "Search by order" : "Search"} value={query} onChange={(e) => setQuery(e.target.value)} />
      {onFile && <SecondaryButton size="sm" className="rp-mo-add" onClick={onFile}>Add a bank file</SecondaryButton>}
    </>}>
      {note && <p className="rp-sr-save rp-mo-note" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
      {reading ? <p className="rp-money-note rp-mo-note" role={orders === "failed" ? "alert" : "status"}>{orders === "failed" ? "Couldn't read your payouts. Open the page again in a minute." : "Reading your payouts…"}</p>
        : empty ? <EmptyState inline title={looking ? "Nothing matches that search" : show === "payouts" ? "No card payouts in this period" : show === "all" ? "Nothing came in or went out yet" : show === "in" ? "Nothing came in" : "Nothing went out"}
          description={looking ? "Try another word, or part of an amount." : show === "all" ? "Sales arrive here by themselves. Add what you spend with Log a cost." : undefined} />
        : show === "payouts" ? <Months key={`p${span}`} list={paid} more={!looking}>{(p) => {
          const c = payoutChip(p), photos = [...new Map(p.orders.flatMap((o) => itemsOf(o.id)).map((i) => [i.title, { src: photoOf(i), name: i.title }])).values()].slice(0, 3);
          return <Line key={p.payoutId} pic={photos.length ? <PhotoStack items={photos} size={40} /> : <RowPic icon={Landmark} />} title={p.date ? "Card payout" : "Card sales on their way"} note={`${p.orders.length} ${p.orders.length === 1 ? "order" : "orders"}, fees ${moneyOf(p.feesCents, payCode)}`}
            cat={!p.date ? "On its way" : c.label} dot={p.date && c.tone === "success" ? "mint" : p.date ? "apricot" : "sky"} way="in" amount={moneyOf(p.netCents, payCode)} onToggle={() => setPayout(p)} />;
        }}</Months>
        : <Months key={`${show}${span}`} list={list.map((e) => ({ ...e }))} more={!looking}>{(e) => {
          const line = e.row && onTaxCenter && isEditableLine(e.row) ? e.row : null, can = !!e.items || !!line;
          return <Line key={e.key} pic={<EntryPic e={e} photoOf={photoOf} />} title={e.title} note={e.note} cat={e.cat} dot={e.dot} way={e.way} voided={e.voided} amount={fmt(e.amount, currency)} extra={e.orig ? fmt(e.orig.amount, e.orig.code) : undefined}
            open={open === e.key} onToggle={can ? () => setOpen((k) => (k === e.key ? "" : e.key)) : e.source === "artistPayout" && onOpen ? () => onOpen("artists") : undefined}>
            {e.items ? <ul className="rp-mo-inside">{e.items.map((i) => <li key={i.key} data-voided={i.voided || undefined}>{i.bookId ? <Photo src={photoOf({ id: i.bookId, title: i.title })} name={i.title} size={28} /> : null}<span><b>{i.title}</b> {i.note}</span><em>{fmt(i.amount, currency)}</em></li>)}</ul>
              : line ? <div className="rp-mo-change"><LedgerLineActions line={line} taxCenter={taxCenter} onSaved={onTaxCenter!} onNote={setNote} /></div> : null}
          </Line>;
        }}</Months>}
      <Drawer open={!!payout} onClose={() => setPayout(null)} title={payout?.date ? `Card payout, ${dayWords(payout.date)}` : "Card sales on their way"} description={payout ? `${moneyOf(payout.netCents, payCode)} to your bank` : undefined}>
        {payout && <ul className="rp-sr-lines">{payout.orders.map((o) => (
          <li key={o.id}><span>Order {o.num}</span>
            <span className="rp-sr-line-meta">{moneyOf(o.salesCents, payCode)} less {moneyOf(o.feesCents, payCode)} fee{o.differenceCents ? `, ${moneyOf(Math.abs(o.differenceCents), payCode)} ${o.differenceCents > 0 ? "refunded" : "extra"}` : ""}</span>
            <span className="rp-sr-line-amount">{moneyOf(o.netCents, payCode)}</span></li>))}</ul>}
      </Drawer>
    </ListCard>
  );
}

/** One account's own lines, what each was sorted as, and (when it doesn't agree with the bank) where to look. */
function AccountList({ account: a, view, bank, taxCenter, canChange, onBack, onFile, onEdit, onConnect, ask }: {
  account: AccountView; view: BankView; bank: Bank; taxCenter: Row | null; canChange: boolean; onBack: () => void; onFile: () => void; onEdit: () => void; onConnect: () => void; ask: (o: { title: string; message: string; confirmLabel?: string }) => Promise<boolean>;
}) {
  const [show, setShow] = useState<"all" | "in" | "out">("all"), [query, setQuery] = useState("");
  const costs = useMemo(() => new Map(((taxCenter?.businessExpenses || []) as Row[]).filter(Boolean).map((e) => [String(e.id), e])), [taxCenter]);
  const clues = useMemo(() => cluesFor(a, taxCenter), [a, taxCenter]);
  const q = query.trim().toLowerCase();
  // Picked from the tile above: bring its lines into sight when they start below the screen.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = top.current;
    if (box && box.getBoundingClientRect().top > window.innerHeight * 0.7) box.scrollIntoView({ block: "center", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);
  const list = useMemo(() => a.lines.filter((l) => (show === "all" || (show === "in") === (l.cents > 0)) && (!q || l.name.toLowerCase().includes(q) || (Math.abs(l.cents) / 100).toFixed(2).includes(q))).map((l) => ({ ...l, day: l.date })), [a.lines, show, q]);
  const from = view.banks.find((b) => b.id === a.bankId);
  const remove = async (l: AccountLine) => { if (await ask({ title: "Remove this line?", message: `${lineWords(l.name)}, ${moneyOf(l.cents, a.currency)}. Your sales and costs stay as they are.`, confirmLabel: "Remove line" })) void bank.run("remove", () => bank.api.removeLine(l.id), "Line removed."); };
  const removeAll = async () => { if (await ask({ title: `Remove ${a.name}?`, message: "The account and all its bank lines go. Your sales and costs stay as they are.", confirmLabel: "Remove account" })) void bank.run("remove", () => bank.api.removeAccount(a.id), `${a.name} is removed.`).then((v) => { if (v) onBack(); }); };
  const unplug = async () => { if (from && await ask({ title: `Disconnect ${from.name}?`, message: "New lines stop arriving. What you already sorted stays in your records.", confirmLabel: "Disconnect" })) void bank.run("disconnect", () => bank.api.disconnect(from.id), `${from.name} is disconnected.`); };
  const actions = [
    { label: "Change what the bank says", onSelect: onEdit },
    ...(a.file ? [{ label: "Remove this account", tone: "danger" as const, onSelect: () => void removeAll() }]
      : from ? [{ label: "Check for new lines now", onSelect: () => void bank.run("check", bank.api.check, "Checked just now.") }, { label: "Connect another bank", onSelect: onConnect }, { label: `Disconnect ${from.name}`, tone: "danger" as const, onSelect: () => void unplug() }] : []),
  ];
  return (
    <ListCard label={`Lines in ${a.name}`} head={<>
      <FilterTabs label="Show" value={show} onChange={setShow} tabs={[{ id: "all", label: "Everything" }, { id: "in", label: "In" }, { id: "out", label: "Out" }]} />
      <SearchField label={`Search ${a.name}`} placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
      {canChange && a.file && <SecondaryButton size="sm" className="rp-mo-add" onClick={onFile}>Add a bank file</SecondaryButton>}
      {canChange && <ActionMenu label={`More for ${a.name}`} actions={actions} />}
    </>}>
      <div className="rp-mo-account" ref={top}>
        <p><b>{a.name} only.</b> {a.balance === null ? "What’s in it isn’t written down yet." : a.off ? `Your bank says ${moneyOf(a.said!.cents, a.currency)} on ${dayWords(a.said!.date)}. These lines come to ${moneyOf(a.said!.cents - a.off, a.currency)}.` : a.off === 0 ? `Agrees with the bank up to ${dayWords(a.said!.date)}.` : ""} {from && view.checkedAt ? checkedAgo(view.checkedAt) : ""}</p>
        {canChange && a.balance === null && <SecondaryButton size="sm" onClick={onEdit}>Add what’s in it</SecondaryButton>}
        <GhostButton size="sm" onClick={onBack}>Show all accounts</GhostButton>
      </div>
      {!!a.off && <div className="rp-mo-off">
        <b>{moneyOf(Math.abs(a.off), a.currency)} {a.off > 0 ? "more at the bank than in these lines" : "less at the bank than in these lines"}</b>
        <ul>{clues.length ? clues.map((c, i) => <li key={i}><span>{clueWords(c, a)}</span>
          {canChange && a.file && (c.kind === "twice" || c.kind === "line") && <SecondaryButton size="sm" disabled={!!bank.busy} onClick={() => void remove(c.line)}>Remove one</SecondaryButton>}
          {canChange && a.file && c.kind === "gap" && <SecondaryButton size="sm" onClick={onFile}>Add a file</SecondaryButton>}</li>)
          : <li><span>Nothing stands out. {a.file ? "Check that your last file reaches the day of the bank’s figure, and that the figure is right." : "Check that the bank’s figure is right."}</span></li>}
          {canChange && <li><span>Or the bank’s figure was typed wrong.</span><SecondaryButton size="sm" onClick={onEdit}>Change it</SecondaryButton></li>}</ul>
      </div>}
      {bank.note && <p className="rp-sr-save rp-mo-note" data-tone={bank.note.tone} role={bank.note.tone === "error" ? "alert" : "status"}>{bank.note.text}</p>}
      {!list.length ? <EmptyState inline title={q ? "Nothing matches that search" : "No lines here yet"} description={q ? undefined : "Add the next file from your bank and its lines show here."} />
        : <Months key={show} list={list} more={!q} menus={canChange}>{(l) => {
          const waiting = l.state === "waiting", ref = l.ref || "", cost = costs.get(ref.split(",")[0]);
          const acts = [...(!waiting && canUndo(l.state) ? [{ label: "Sort it again", onSelect: () => void bank.undo([{ lineId: l.id, kind: l.state as never, ref }]) }] : []), ...(a.file ? [{ label: "Remove this line", tone: "danger" as const, onSelect: () => void remove(l) }] : [])];
          return <Line key={l.id} pic={<RowPic icon={l.state === "transfer" ? ArrowRightLeft : l.cents > 0 ? ArrowDownLeft : costIcon(cost?.cat || l.name)} />} title={lineWords(l.name)} note={l.pending ? "Still going through at your bank" : undefined}
            cat={l.pending ? "Not settled" : waiting ? "To sort" : sortedWords(l.state, ref, { cost: (id) => String(costs.get(id)?.cat || "") || undefined })} dot={waiting ? "apricot" : l.state === "transfer" ? "sky" : l.cents > 0 ? "mint" : "lilac"}
            way={l.cents > 0 ? "in" : "out"} amount={fmt(Math.abs(l.cents) / 100, a.currency)} end={canChange && acts.length ? <ActionMenu label={`More for ${lineWords(l.name)}`} actions={acts} /> : undefined} />;
        }}</Months>}
    </ListCard>
  );
}

function clueWords(c: Clue, a: AccountView): string {
  const size = moneyOf(Math.abs(a.off || 0), a.currency);
  if (c.kind === "twice") return `${lineWords(c.line.name)}, ${size}, is here twice on ${dayWords(c.line.date)}.`;
  if (c.kind === "line") return `${lineWords(c.line.name)} on ${dayWords(c.line.date)} is exactly ${size}. Is it on your statement?`;
  if (c.kind === "cost") return `${c.desc}, ${size}, is in your books on ${dayWords(c.date)} and never shows here.`;
  return `No lines between ${dayWords(c.from)} and ${dayWords(c.to)}. A file may be missing.`;
}
