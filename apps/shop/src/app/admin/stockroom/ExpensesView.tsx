// Tax & Bookkeeping › Expenses and receipts (round two, 24 December 2026, Julian's approved drawing): where the money goes
// beside the year's limits, receipts dropped in or missing, and one card with Costs, Bills to pay, Repeating, Drives and home
// and Big purchases. Everything rarer (sorting rules, trips, costs to come, costs that may be missing) is behind More. An
// accountant sees it all and changes nothing. Notes: docs/agent-notes/admin/2026-12-24-tax-bookkeeping-round-two.md.
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { FilterTabs, ListCard } from "../riso/board";
import { ActionMenu, CardInWidget, Drawer, EmptyState, PrimaryButton, SearchField, useConfirm } from "../riso/components";
import { BigDialog, BigPurchasesTab } from "./BigPurchasesTab";
import { bigRows } from "./bigPurchases";
import { BillPage, BillsBoard, type BillStart } from "./BillsPage";
import { categoryBars, costLines, limitsOf, type CostLine } from "./costLines";
import { CostsList, OnlyChip, TwiceRow } from "./CostsList";
import { EmailReceipts } from "./EmailReceipts";
import { useReceiptFinder } from "../featuresApi";
import { useHandOver } from "../helper/handOver";
import { DropTile, GoThrough, LimitsDialog, MissingTile, MoneyGoes } from "./ExpensesTop";
import { GapsCard } from "./GapsCard";
import { HomeCard } from "./HomeCard";
import { EditExpenseDialog } from "./LedgerLineActions";
import { defaultUpload, useLineSave } from "./lineSave";
import type { Prefill } from "./LogExpense";
import { bothRight, loggedTwice, putBack, removeTwin, rowsOf, type Twin } from "./loggedTwice";
import { MileageCard } from "./MileageCard";
import { openBills } from "./moneyDue";
import { expensesModel, taxCenterModel } from "./moneyReports";
import { PendingExpensesCard } from "./PendingExpenses";
import { ReceiptFinder } from "./ReceiptFinder";
import { usualMissing } from "./receiptSort";
import { receiptInboxApi, type InboxView, type ReceiptInboxApi, type WaitingReceipt } from "./receiptInboxApi";
import { RecurringSubscriptionsCard } from "./RecurringSubscriptions";
import type { SaveNote } from "./saveTaxCenter";
import { SortingRulesCard } from "./SortingRules";
import type { StockroomRecords } from "./stockroomData";
import { usePublicSettings } from "./shopSettingsHook";
import { removeExpense, setNoReceiptNeeded } from "./taxLedger";
import { sortedPending } from "./taxPending";
import { TripsCard, type TripRow } from "./TripsCard";
import { useShopWords } from "../shopWords";
import "./moneyInOut.css";
import "./expenses.css";

type Row = Record<string, any>;
type Tab = "costs" | "bills" | "repeating" | "drives" | "big";
type Side = "" | "rules" | "trips" | "coming" | "gaps" | "email";

export function ExpensesView({ records, model, allRows, books, states, span, spanText, year, today, now, currency, money, stockists, onTaxCenter, onOpen, onReceipt, onEmailed, onConfirm, onLog, onSeveral, onExport, onFull, note: rateNote, inbox = receiptInboxApi }: {
  records: StockroomRecords; /** The picked period's figures, and every year's ledger rows. */ model: ReturnType<typeof taxCenterModel>; allRows: Row[];
  books: Record<string, Row>; states: Record<string, Row>; span: string; spanText: string; year: string; today: string; now?: Date; currency: string; money: (n: number) => string; stockists: string[];
  /** Missing for the accountant, who changes nothing. */ onTaxCenter?: (tc: Row) => void; onOpen?: (page: string, opts?: { bookId?: string }) => void;
  onReceipt: (file: File) => void; onEmailed: (r: WaitingReceipt) => void; onConfirm: (p: Prefill) => void; onLog: () => void; onSeveral: () => void; onExport?: () => void;
  /** A bill opened as a page of its own. */ onFull: (open: boolean) => void; note?: ReactNode; inbox?: ReceiptInboxApi;
}) {
  const w = useShopWords(), tc = records.taxCenter as Row | null, canChange = !!onTaxCenter;
  const setup = usePublicSettings()?.taxes?.setup;
  const claims = setup?.country === "CA" && setup?.registered === true && setup?.method !== "quick";
  const [tab, setTab] = useState<Tab>("costs"), [query, setQuery] = useState(""), [cat, setCat] = useState(""), [missingOnly, setMissingOnly] = useState(false);
  const [side, setSide] = useState<Side>(""), [limits, setLimits] = useState(false), [going, setGoing] = useState(false), [bill, setBill] = useState<BillStart | null>(null);
  const [editing, setEditing] = useState(""), [big, setBig] = useState(""), [noteAsk, setNoteAsk] = useState(0);
  const [note, setNote] = useState<SaveNote | null>(null), [undo, setUndo] = useState<{ after: string; back: (tc: Row | null) => Row } | null>(null);
  const [ask, confirmNode] = useConfirm();
  const { busy, run: save, attach } = useLineSave((next) => onTaxCenter?.(next), setNote);
  const run = async (mutate: (tc: Row | null) => Row, done: string) => { setUndo(null); await save(mutate, done); };

  const [mail, setMail] = useState<InboxView | null>(null);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const first = await inbox.status().catch(() => null);
      if (!alive || !first) return;
      setMail(first);
      if (first.on) { const fresh = await inbox.check().catch(() => null); if (alive && fresh) setMail(fresh); }
    })();
    return () => { alive = false; };
  }, [inbox, side]);
  // The receipt finder (28 December 2026), where the control room gives it: its own page, and the emailed ones wait there.
  const finder = useReceiptFinder() && canChange, [finding, setFinding] = useState(false), [asked, setAsked] = useState(false);
  const openEmail = () => { if (finder) { setNote(null); setFinding(true); onFull(true); } else setSide("email"); };
  // The helper or Search asked for it. Which one the shop has is known a moment after the page opens.
  useHandOver<boolean>("receipt-finder", () => setAsked(true));
  useEffect(() => { if (asked && canChange && mail) { setAsked(false); openEmail(); } }, [asked, mail, finder]); // eslint-disable-line react-hooks/exhaustive-deps
  const emails = mail?.on && !finder ? mail.waiting : [];

  const receiptLines = useMemo(() => expensesModel(records).lines, [records]);
  const lines = useMemo(() => costLines(model.rows, receiptLines, tc, states), [model.rows, receiptLines, tc, states]);
  const before = useMemo(() => { const last = String(Number(year) - 1), by = new Map<string, number>(); for (const b of categoryBars(costLines(allRows.filter((r) => String(r.date || "").startsWith(last)), receiptLines, tc, states), {})) by.set(b.name, b.spent); return by; }, [allRows, receiptLines, tc, states, year]);
  const wholeYear = span === year;
  const bars = useMemo(() => categoryBars(lines, wholeYear ? limitsOf(tc, year) : {}), [lines, tc, year, wholeYear]);
  const missing = useMemo(() => lines.filter((l) => l.receipt === "missing"), [lines]);
  const twins = useMemo(() => (canChange ? loggedTwice(lines, tc, records.books as Row[]) : []), [lines, tc, records.books, canChange]);
  const bigs = useMemo(() => bigRows(tc, year).rows.length, [tc, year]);
  const listed = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lines.filter((l) => (!cat || l.cat === cat) && (!missingOnly || l.receipt === "missing") && (!q || `${l.desc} ${l.vendor} ${l.cat} ${l.itemTitle} ${l.trip} ${l.ref} ${l.amount.toFixed(2)} ${l.date}`.toLowerCase().includes(q)));
  }, [lines, query, cat, missingOnly]);
  const rowOf = (id: string) => (Array.isArray(tc?.businessExpenses) ? (tc!.businessExpenses as Row[]) : []).find((e) => String(e?.id) === id);
  const openProduct = onOpen ? (l: CostLine) => onOpen("dashboard", { bookId: l.itemId }) : undefined;

  const remove = async (l: CostLine) => {
    if (!(await ask({ title: "Remove this cost?", message: `“${l.desc || "This cost"}” comes out of your books and your totals.`, confirmLabel: "Remove cost" }))) return;
    const row = rowOf(l.id);
    await run((c) => removeExpense(c, l.id), "Cost removed.");
    if (row) setUndo({ after: "Cost removed.", back: (c) => putBack(c, [row]) });
  };
  const removeTwo = async (t: Twin) => { const rows = rowsOf(tc, t); await run((c) => removeTwin(c, t), "Removed. The other one stays."); setUndo({ after: "Removed. The other one stays.", back: (c) => putBack(c, rows) }); };
  const actions = canChange ? {
    onAttach: (l: CostLine, file: File) => { setUndo(null); void attach(l.id, file, defaultUpload); },
    menu: (l: CostLine) => (l.scope === "item" ? (openProduct ? [{ label: `Open the ${w("book")}`, onSelect: () => openProduct(l) }] : []) : [
      { label: "Edit", onSelect: () => setEditing(l.id) },
      ...(l.receipt === "missing" ? [{ label: "It needs no receipt", onSelect: () => void run((c) => setNoReceiptNeeded(c, l.id, true), "Marked as needing no receipt.") }] : []),
      { label: l.big ? "How it’s claimed" : "It’s a big purchase", hint: l.big ? undefined : "Something you keep for years", onSelect: () => setBig(l.id) },
      { label: "Remove", tone: "danger" as const, onSelect: () => void remove(l) },
    ]),
  } : undefined;

  const everyLine = useMemo(() => (finder ? costLines(allRows, receiptLines, tc, states) : []), [finder, allRows, receiptLines, tc, states]);
  const usual = useMemo(() => usualMissing(everyLine, today, tc)[0]?.name, [everyLine, today, tc]);
  const gaps = model.gaps.gaps.length, coming = sortedPending(tc, today).length;
  const more = [
    ...(missing.length ? [{ label: "Only costs missing a receipt", checked: missingOnly, onSelect: () => { setTab("costs"); setMissingOnly((v) => !v); } }] : []),
    { label: "Costs that may be missing", hint: gaps ? String(gaps) : undefined, onSelect: () => setSide("gaps") },
    ...(canChange ? [{ label: "Costs to come", hint: coming ? String(coming) : undefined, onSelect: () => setSide("coming") }, { label: "Log several at once", onSelect: onSeveral }] : []),
    { label: "Trips and events", onSelect: () => setSide("trips") },
    ...(canChange ? [{ label: "Sorting rules", onSelect: () => setSide("rules") }, ...(mail?.available ? [{ label: finder ? "Receipt finder" : "Receipts by email", onSelect: openEmail }] : [])] : []),
    ...(onExport ? [{ label: "Export for accountant", onSelect: onExport }] : []),
  ];
  const tabs: Array<{ id: Tab; label: string; count?: ReactNode }> = [
    { id: "costs", label: "Costs", count: lines.length || undefined }, { id: "bills", label: "Bills to pay", count: openBills(records, today).length || undefined },
    { id: "repeating", label: "Repeating", count: model.recurring.filter((r) => r.status === "active").length || undefined }, { id: "drives", label: "Drives and home" }, { id: "big", label: "Big purchases", count: bigs || undefined },
  ];
  const filtered = !!(query.trim() || cat || missingOnly);
  const editRow = editing ? rowOf(editing) : undefined, bigRow = big ? rowOf(big) : undefined;
  const openBill = (start: BillStart | null) => { setNote(null); setBill(start); onFull(!!start); };
  if (bill) return <BillPage start={bill} taxCenter={tc} onClose={() => openBill(null)} onChanged={(next, text) => { onTaxCenter?.(next); openBill(null); setNote({ tone: "ok", text }); }} />;

  if (finding) return <ReceiptFinder api={inbox} initial={mail} lines={everyLine} taxCenter={tc} base={currency} today={today} claims={claims} onTaxCenter={(next) => onTaxCenter?.(next)} onView={setMail} onClose={() => { setFinding(false); onFull(false); }} />;

  return (
    <>
      {rateNote}
      <section className="rp-board rp-mo-top rp-ex-top" aria-label="What you spend">
        <MoneyGoes bars={bars} total={bars.reduce((n, b) => n + b.spent, 0)} spanText={spanText} money={money} limited={wholeYear} picked={cat} onPick={(c) => { setCat(c); setTab("costs"); }} onLimits={canChange ? () => setLimits(true) : undefined} />
        <div className="rp-ex-side" data-phone="">
          {canChange && <DropTile inbox={mail} onFile={onReceipt} onEmail={openEmail} finder={finder} />}
          {(lines.length > 0 || emails.length > 0) && <MissingTile missing={missing.length} worth={missing.reduce((n, l) => n + l.base, 0)} emailed={canChange ? emails.length : 0} usual={usual} money={money} onGo={canChange ? () => setGoing(true) : undefined} />}
        </div>
      </section>
      <ListCard label="Expenses" head={<>
        <FilterTabs<Tab> label="Show" value={tab} onChange={setTab} tabs={tabs} />
        <SearchField label="Search your costs" placeholder="Search" value={query} onChange={(e) => { setQuery(e.target.value); if (e.target.value) setTab("costs"); }} />
        <ActionMenu label="More for expenses" text="More" pressed={missingOnly} actions={more} />
      </>}>
        {note && <p className="rp-sr-save rp-mo-note" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}{undo && note.tone !== "busy" && note.text === undo.after && <> <button type="button" className="rp-mo-link" onClick={() => void run(undo.back, "Put back.")}>Undo</button></>}</p>}
        {tab === "costs" && <>
          {!filtered && <TwiceRow twins={twins} currency={currency} busy={busy} onRemove={(t) => void removeTwo(t)} onRight={(t) => void run((c) => bothRight(c, t.id, today), "Good. We won’t ask about those two again.")} />}
          {cat && <OnlyChip text={cat} onClear={() => setCat("")} />}{missingOnly && <OnlyChip text="Missing a receipt" onClear={() => setMissingOnly(false)} />}
          <CostsList key={`${span}|${cat}|${missingOnly}|${query}`} lines={listed} currency={currency} claims={claims} busy={busy} actions={actions} years={false}
            empty={filtered ? <EmptyState inline title="Nothing matches" description="Try another word, or part of an amount." /> : <EmptyState inline sketch="rows" title={`No costs in ${spanText}`} description="Drop a receipt above, or add one with Log a cost." />} />
        </>}
        <CardInWidget.Provider value={true}><div className="rp-ex-panel">
          {tab === "bills" && <BillsBoard embedded readOnly={!canChange} initial={tc} onSaved={onTaxCenter} onOpenBill={openBill} />}
          {tab === "repeating" && <RecurringSubscriptionsCard look="row" taxCenter={tc} onSaved={onTaxCenter} now={now} />}
          {tab === "drives" && <ul className="rp-ex-list">
            <MileageCard look="row" taxCenter={tc} year={year} money={money} baseCurrency={currency} stockists={stockists} onSaved={onTaxCenter} />
            <HomeCard taxCenter={tc} year={year} money={money} busy={busy} run={canChange ? run : undefined} />
          </ul>}
          {tab === "big" && <BigPurchasesTab taxCenter={tc} year={year} money={money} busy={busy} run={canChange ? run : undefined} onEdit={setBig} />}
        </div></CardInWidget.Provider>
      </ListCard>

      {limits && <LimitsDialog taxCenter={tc} year={year} spent={new Map(bars.map((b) => [b.name, b.spent]))} before={before} money={money} currency={currency} busy={busy} onClose={() => setLimits(false)} onSave={(m) => { setLimits(false); void run(m, "Limits saved."); }} />}
      {going && <GoThrough emails={emails} missing={missing} busy={busy} base={currency} itemWord={w("book")} onClose={() => setGoing(false)} onProduct={openProduct}
        onCheck={(r) => { setGoing(false); onEmailed(r); }} onNotReceipt={(r) => { setMail((v) => (v ? { ...v, waiting: v.waiting.filter((x) => x.id !== r.id) } : v)); inbox.done(r.id).catch(() => { setMail((v) => (v ? { ...v, waiting: [r, ...v.waiting] } : v)); setNote({ tone: "error", text: "That email couldn’t be cleared just now. Try again in a minute." }); }); }}
        onAttach={(l, file) => void attach(l.id, file, defaultUpload)} onNotNeeded={(l) => void run((c) => setNoReceiptNeeded(c, l.id, true), "Marked as needing no receipt.")} />}
      {editRow && <EditExpenseDialog key={editing} row={editRow} taxCenter={tc || {}} run={run} askTax={claims} onClose={() => setEditing("")} />}
      {bigRow && <BigDialog key={big} row={bigRow} year={year} currency={currency} money={money} busy={busy} run={run} onClose={() => setBig("")} />}
      {confirmNode}

      <Drawer open={side === "gaps"} onClose={() => setSide("")} title="Costs that may be missing" description="Worked out from what you sold, sent and paid before.">
        <CardInWidget.Provider value={true}><div className="rp-ex-panel"><GapsCard gaps={model.gaps.gaps} hidden={model.gaps.hidden} books={books} states={states} taxCenter={tc} today={today} money={money} onSaved={onTaxCenter} onAdd={canChange ? onLog : undefined} /></div></CardInWidget.Provider>
      </Drawer>
      <Drawer open={side === "coming"} onClose={() => setSide("")} title="Costs to come" description="Costs you know about but haven’t paid. Each waits here until you say it’s real."
        footer={<PrimaryButton onClick={() => setNoteAsk((n) => n + 1)}>Note a cost to come</PrimaryButton>}>
        {canChange && <div className="rp-wait-list" role="list"><PendingExpensesCard variant="waiting" noteRequest={noteAsk} taxCenter={tc} onSaved={onTaxCenter!} onConfirm={onConfirm} /></div>}
        {coming === 0 && <EmptyState inline title="Nothing noted" description="Note a cost you know is coming, and you’re reminded on its day." />}
      </Drawer>
      <Drawer open={side === "trips"} onClose={() => setSide("")} title="Trips and events" description="What each fair or trip cost, all together.">
        <TripsCard look="row" trips={model.trips as TripRow[]} taxCenter={tc} money={money} baseCurrency={currency} onSaved={onTaxCenter} />
      </Drawer>
      <Drawer open={side === "rules"} onClose={() => setSide("")} title="Sorting rules" description="Costs from the same place go in the same category every time.">
        {canChange && <CardInWidget.Provider value={true}><div className="rp-ex-panel"><SortingRulesCard taxCenter={tc} onSaved={onTaxCenter!} /></div></CardInWidget.Provider>}
      </Drawer>
      <Drawer open={side === "email"} onClose={() => setSide("")} title="Receipts by email" description="Your own address. Forward a receipt and it waits here, already read.">
        <div className="rp-wait-list" role="list"><EmailReceipts variant="waiting" api={inbox} baseCurrency={currency} onReview={canChange ? (r) => { setSide(""); onEmailed(r); } : undefined} /></div>
      </Drawer>
    </>
  );
}
