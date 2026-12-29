// Stockroom › Stockists › Invoices: the list of every invoice, the invoice details (name, address, terms, bank), and
// making, editing, sending, deleting and printing an invoice. Rules and saves are in invoiceMake.ts, the printed page in
// invoicePaper.ts. Every save goes through stockroomWrite.ts and its result is always shown (WRITING.md).
import { invoiceTaxFor, resaleCertificate } from "./invoiceTax";
import { usePublicSettings } from "./shopSettingsHook";
import { US_SHOP } from "../moneySign";
import { useEffect, useMemo, useRef, useState } from "react";
import { fmt, fmtD } from "@stockroom/money.js";

import { MoreMenu } from "../riso/calm";
import { BigFigure, Board, BoardTile, FilterTabs, Initials, InitialsStack, ListCard, TileList, TileRow } from "../riso/board";
import { ActionMenu, Dialog, EmptyState, IconButton, PageActions, PageHead, PrimaryButton, SecondaryButton, StatusBadge, TextArea, TextField, useConfirm } from "../riso/components";
import { FormMore, FormChoice, FormField, FormPage, FormReadOnly, FormRow, FormSection, FormToggle, StatusBar, SummaryRail, formStatus } from "../riso/FormKit";
import "../riso/story.css";
import "./sales.css";
import "../lists.css";
import { useHandOver } from "../helper/handOver";
import { useReplaceForm, useTellUnsaved, type Unsaved } from "../helper/replaceForm";
import { useShopWords } from "../shopWords";
import { invoiceReminderState } from "@stockroom/payment-reminders.js";
import { logReminder, promiseUntil, reminderMail, remindQuestion, remindRefusal } from "./invoiceRemind";
import { stockistReceiptApi } from "./stockistReceipt";
import { shopProfile } from "../../../lib/shopProfile";
import { shopNameFromSettings } from "../../../shared/shopIdentity";
import { adminApi } from "../api";
import {
  blankForm, blankLine, cleanInvoiceSettings, copyForm, invoiceEmail, deleteInvoiceChange, formBookIds, formFromInvoice, formTotals, INVOICE_SETTINGS_KEY, invoiceList,
  invoiceProblem, invoiceSettingsChange, currencyFor, markEmailedChange, markSentChange, newInvoiceId, nextNumber, ownerChoices, pendingSaleLines, saveInvoiceChange,
  stockistNames, stockistRecord, todayText, inFilter, invoicesSummary, type InvoiceFilter, type InvoiceForm, type InvoiceLine, type InvoiceRow, type InvoiceSettings,
} from "./invoiceMake";
import { invoicePage, printInvoice } from "./invoicePaper";
import { deleteQuoteChange, newQuoteId, quoteProblem, saveQuoteChange } from "./quoteMake";
import { blankSchedule, deleteRepeatChange, EVERY_CHOICES, everyWord, newRepeatId, repeatFromInvoice, saveRepeatChange, scheduleProblem, type Every, type Schedule } from "./recurringInvoices";
import { attachCardLinkChange, cardLinkOf, cardLinkRefusal, closeStaleCardLinks, invoiceCardPayApi, recordCardPayments, strayPaymentLine } from "./invoiceCardPay";
import { RemindersDialog } from "./RemindersDialog";
import { MarkPaidDialog } from "./MarkPaid";
import { payHistory } from "./moneyStories";
import { addMoney, moneyText, type Owed } from "./stockists";
import { LetterheadDialog } from "./LetterheadDialog";
import type { StockroomRecords } from "./stockroomData";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import { GoToProducts } from "../GoToProducts";

type Rec = Record<string, any>;
export type InvoiceNotice = { tone: "ok" | "warn" | "error"; lines: string[] };
type BookSaved = (bookId: string, state: Rec, notice: InvoiceNotice) => void;

/** The settings as the invoices use them (the shop's own name when none was saved). */
export const invoiceSettingsOf = (records: StockroomRecords, shopName = "") => cleanInvoiceSettings(records.invoiceSettings, shopName || shopProfile.name || "");

/** The shop's name (Settings › General, or the site name), for an invoice whose details name none yet. */
function useShopName() {
  const [name, setName] = useState("");
  useEffect(() => {
    let live = true;
    Promise.resolve(adminApi.getPublicSettings?.()).then((s) => { if (live) setName(shopNameFromSettings(s)); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return name;
}

/** The shop's saved settings (for the Sales tax answers), or null until loaded. */
/** The shop's name for pages beside Invoices (Quotes, Repeating) that print with the same details. */
export const useShopNameForInvoices = useShopName;

function Note({ notice }: { notice: InvoiceNotice }) {
  return <div className="rp-sk-notice" data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>{notice.lines.map((l) => <p key={l}>{l}</p>)}</div>;
}

/** One book save: the result in plain words, or the refusal. Never throws. */
async function saveBook(bookId: string, mutate: (s: Rec) => Rec, done: string): Promise<{ ok: true; state: Rec; notice: InvoiceNotice } | { ok: false; notice: InvoiceNotice }> {
  try {
    const result = await stockroomWriteApi.saveBookState(bookId, mutate);
    const said = describeResult(result);
    if (result.status === "refused" || result.status === "failed") return { ok: false, notice: { tone: "error", lines: [said.text, "Nothing was changed."] } };
    return { ok: true, state: result.state as Rec, notice: { tone: said.tone, lines: said.tone === "ok" ? [done] : [done, said.text] } };
  } catch (error) {
    return { ok: false, notice: { tone: "error", lines: [error instanceof Error ? error.message : "That didn't save. Try again.", "Nothing was changed."] } };
  }
}

// ── Invoice details ────────────────────────────────────────────────────────────────────────────────────────────────

export function InvoiceSettingsDialog({ settings, onClose, onSaved }: { settings: InvoiceSettings; onClose: () => void; onSaved: (value: Rec, notice: InvoiceNotice) => void }) {
  const w = useShopWords();
  const [form, setForm] = useState<InvoiceSettings>(settings);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<InvoiceNotice | null>(null);
  const set = (k: keyof InvoiceSettings) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async () => {
    if (busy) return;
    setBusy(true); setProblem(null);
    try {
      const result = await stockroomWriteApi.updateSetting(INVOICE_SETTINGS_KEY, invoiceSettingsChange(form));
      const said = describeResult(result);
      if (result.status === "refused" || result.status === "failed") { setProblem({ tone: "error", lines: [said.text, "Nothing was changed."] }); setBusy(false); return; }
      onSaved((result.value as Rec) || {}, { tone: said.tone, lines: said.tone === "ok" ? ["Invoice details saved. Every invoice prints with them."] : [said.text] });
    } catch (error) {
      setProblem({ tone: "error", lines: [error instanceof Error ? error.message : "That didn't save.", "Nothing was changed."] });
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={busy ? () => undefined : onClose} title="Invoice details" description="What prints on every invoice. Saved with your records, so every device uses them."
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton><PrimaryButton onClick={save} busy={busy}>{busy ? "Saving…" : "Save details"}</PrimaryButton></>}>
      <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <TextField label="Business name" value={form.name} onChange={set("name")} />
        <TextArea label="Address" rows={3} value={form.addr} onChange={set("addr")} />
        <div className="rp-money-form-row">
          <TextField label="Email" type="email" value={form.email} onChange={set("email")} />
          <TextField label="Website" value={form.web} onChange={set("web")} />
        </div>
        <TextField label="Tax number (optional)" hint={US_SHOP ? "Their tax ID or VAT number." : "GST/HST or VAT number."} value={form.vat} onChange={set("vat")} />
        <TextField label="Usual terms" hint="Filled in on each new invoice." value={form.terms} onChange={set("terms")} />
        <TextArea label="Bank transfer details (optional)" rows={3} value={form.bank} onChange={set("bank")} />
        <TextField label="Thank-you line" placeholder={w("Thank you for stocking our books.")} value={form.footer} onChange={set("footer")} />
        {problem && <Note notice={problem} />}
      </form>
    </Dialog>
  );
}

// ── Making and editing ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * One editor for the three money documents that share an invoice's shape: an invoice, a quote (quoteMake.ts: `dueDate`
 * is the valid-until day, saved into `quotes`) and a repeating invoice (recurringInvoices.ts: `date` is the next
 * invoice's day, plus the schedule; saved into `recurringInvoices`).
 */
export type DocKind = "invoice" | "quote" | "repeat";
const DOC_WORD: Record<DocKind, string> = { invoice: "invoice", quote: "quote", repeat: "repeating invoice" };
const DOC_BACK: Record<DocKind, string> = { invoice: "Invoices", quote: "Quotes", repeat: "Repeating" };

export function InvoiceEditor({ unsaved, records, settings, start, onClose, onSaved, onDeleted, kind = "invoice", startSchedule }: {
  records: StockroomRecords; settings: InvoiceSettings; start: InvoiceForm; onClose: () => void; onSaved: BookSaved; onDeleted?: BookSaved;
  kind?: DocKind; startSchedule?: Schedule; unsaved?: Unsaved;
}) {
  const w = useShopWords();
  const word = DOC_WORD[kind];
  const Word = word[0].toUpperCase() + word.slice(1);
  const [schedule, setSchedule] = useState<Schedule>(startSchedule || blankSchedule());
  const [form, setForm] = useState<InvoiceForm>(start);
  const [startText, setStartText] = useState(() => JSON.stringify(start));
  // New invoices are saved as sent unless this is turned off (then they stay a draft).
  const [markSent, setMarkSent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<InvoiceNotice | null>(null);
  // The number, dates and filing wait behind one button; a problem with one of them opens it.
  const [filingWrong, setFilingWrong] = useState(false);
  const filingLabel = kind === "repeat" ? "Change where it is filed" : "Change the number, dates or filing";
  const [ask, confirmNode] = useConfirm();
  // One id per new invoice, fixed before the first try, so a retry after a failed save can't file it twice.
  const id = useRef(kind === "quote" ? newQuoteId(Date.now()) : kind === "repeat" ? newRepeatId(Date.now()) : newInvoiceId(Date.now()));
  const names = useMemo(() => stockistNames(records), [records]);
  const owners = ownerChoices(records, form);
  const totals = formTotals(form);
  const code = form.currencyCode;
  // Tax follows the Sales tax answers (plan step 3): the customer's place sets the rate until the owner types one.
  const shopSettings = usePublicSettings();
  const taxTyped = useRef(!!form.editingId || !!form.taxRate);
  // A stockist with a good resale certificate buys without tax (Sales tax plan, choice E).
  const cert = form.billTo === "store" ? resaleCertificate(stockistRecord(records, form.stockist), todayText()) : null;
  const certOk = cert?.state === "valid" || cert?.state === "soon";
  const placeTax = invoiceTaxFor(shopSettings, form.billTo === "person" ? form.person.country : "", form.billTo === "person" ? form.person.region : "");
  const taxPlace = certOk ? { ...placeTax, rate: "" } : placeTax;
  useEffect(() => {
    if (!shopSettings || taxTyped.current) return;
    if (form.taxRate === taxPlace.rate) return;
    const next = { ...form, taxRate: taxPlace.rate };
    // Filling the rate in by itself isn't a change the owner made: an untouched new invoice stays unchanged.
    if (JSON.stringify(form) === startText) setStartText(JSON.stringify(next));
    setForm(next);
  }, [shopSettings, taxPlace.rate]);

  // A number the admin put there follows the titles billed (several titles get the press's initials); a typed one stays.
  const renumber = (f: InvoiceForm): InvoiceForm => {
    if (kind !== "invoice" || f.editingId || !f.ownerBookId || f.num !== f.autoNum) return f;
    const num = nextNumber(records, f.ownerBookId, formBookIds(f, records.books), settings.name, new Date().getFullYear());
    return { ...f, num, autoNum: num };
  };
  const set = (patch: Partial<InvoiceForm>) => { setNote(null); setForm((f) => renumber({ ...f, ...patch })); };
  const pickWho = (billTo: InvoiceForm["billTo"], stockist: string) => {
    setNote(null);
    setForm((f) => {
      const next = { ...f, billTo, stockist };
      const choices = ownerChoices(records, next);
      const ownerBookId = f.editingId ? f.ownerBookId : choices.some((b) => b.id === f.ownerBookId) ? f.ownerBookId : choices[0]?.id || f.ownerBookId;
      return renumber({ ...next, ownerBookId, currencyCode: f.editingId ? f.currencyCode : currencyFor(records, ownerBookId) });
    });
  };
  const setLine = (i: number, patch: Partial<InvoiceLine>) => set({ items: form.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  const bringInSales = () => {
    const { lines, skipped } = pendingSaleLines(records, form);
    const kept = form.items.filter((it) => it.description.trim() || it.unitPrice.trim());
    const known = new Set(kept.map((it) => String(it.ledgerId)));
    const fresh = lines.filter((l) => !known.has(String(l.ledgerId)));
    if (fresh.length) set({ items: [...kept, ...fresh] });
    setNote({ tone: fresh.length ? "ok" : "warn", lines: [
      fresh.length ? `Added ${fresh.length} unpaid ${fresh.length === 1 ? "sale" : "sales"}.` : "No unpaid sales to add for this stockist under this title.",
      ...(!fresh.length && ownerChoices(records, form).length > 1 ? [`Sales under another title? Pick it with “${filingLabel}”.`] : []),
      ...(skipped ? [`${skipped} ${skipped === 1 ? "sale is" : "sales are"} already on another invoice, so left out.`] : []),
    ] });
  };

  const save = async (status: "draft" | "sent") => {
    if (busy) return;
    const problem = (kind === "quote" ? quoteProblem(invoiceProblem(form, records)) : invoiceProblem(form, records))
      || (kind === "repeat" ? scheduleProblem(form, schedule, todayText()) : null);
    if (problem) { if (/title|date/.test(problem)) setFilingWrong(true); setNote({ tone: "error", lines: [problem] }); return; }
    setBusy(true); setNote(null);
    const ctx = { books: records.books, id: id.current, now: Date.now() };
    const change = kind === "quote" ? saveQuoteChange(form, status, ctx) : kind === "repeat" ? saveRepeatChange(form, schedule, ctx) : saveInvoiceChange(form, status, ctx);
    const done = kind === "repeat"
      ? (form.editingId ? "Repeating invoice saved." : `Repeating invoice set up. The first one is made on ${fmtD(form.date)}.`)
      : `${form.num || Word} ${form.editingId ? "saved" : status === "draft" ? "saved as a draft" : "saved"}.`;
    const r = await saveBook(form.ownerBookId, change, done);
    if (!r.ok) { setNote(r.notice); setBusy(false); return; }
    onSaved(form.ownerBookId, r.state, r.notice);
  };
  const remove = async () => {
    if (busy || !form.editingId) return;
    const message = kind === "invoice" ? "Its sales go back to unbilled. This can't be undone." : kind === "repeat" ? "No more invoices are made from it. Invoices it already made stay." : "This can't be undone.";
    if (!(await ask({ title: `Delete ${form.num || `this ${word}`}?`, message, confirmLabel: `Delete ${word}` }))) return;
    setBusy(true);
    const change = kind === "quote" ? deleteQuoteChange(form.editingId) : kind === "repeat" ? deleteRepeatChange(form.editingId) : deleteInvoiceChange(form.editingId);
    const r = await saveBook(form.ownerBookId, change, `${form.num || Word} deleted.`);
    if (!r.ok) { setNote(r.notice); setBusy(false); return; }
    (onDeleted || onSaved)(form.ownerBookId, r.state, r.notice);
  };

  // v4 New invoice page (mockup 1c): Who it's for · Items · Note and sending, the total in a white rail, one status bar.
  const editingSent = !!form.editingId && form.status !== "draft";
  const canDelete = !!form.editingId && form.status !== "paid" && form.status !== "accepted";
  const person = form.billTo === "person";
  const whoMissing = person ? !form.person.name.trim() : !form.stockist;
  const linesMissing = !form.items.some((it) => it.description.trim());
  const missing = [whoMissing, linesMissing].filter(Boolean).length;
  const dirty = JSON.stringify(form) !== startText;
  useTellUnsaved(unsaved, dirty);
  const status = formStatus({ missing, create: !form.editingId, verb: "create", dirty });
  const lineTotal = (it: InvoiceLine) => formTotals({ ...form, items: [it], discountType: "percent", discountValue: "", taxRate: "" }).subtotal;
  const dueIn = daysFrom(form.date, form.dueDate);
  const railRows = [
    ...form.items.filter((it) => it.description.trim()).map((it) => ({ label: `${it.description.trim()} × ${it.qty || 0}`, value: fmt(lineTotal(it), code) })),
    ...(totals.discount > 0 ? [{ label: "Discount", value: `−${fmt(totals.discount, code)}` }] : []),
    ...(totals.tax > 0 ? [{ label: "Tax", value: fmt(totals.tax, code) }] : []),
    { label: "Total", value: fmt(totals.total, code) },
  ];
  const primary = form.editingId ? "Save changes" : kind === "repeat" ? "Set it up" : `Create ${word}`;
  const send = () => void save(kind === "repeat" ? "draft" : editingSent || (!form.editingId ? markSent : form.status !== "draft") ? "sent" : "draft");
  const dueChoices = kind === "quote" ? VALID_CHOICES : DUE_CHOICES;
  const filedUnder = (
    <FormField label={w("Filed under")} hint={w("The book whose records keep this invoice.")}>
      {(a) => <select {...a} value={form.ownerBookId} disabled={!!form.editingId} onChange={(e) => set({ ownerBookId: e.target.value, currencyCode: currencyFor(records, e.target.value) })}>
        {owners.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
      </select>}
    </FormField>
  );
  const personField = (key: keyof InvoiceForm["person"], label: string, type = "text") => (
    <FormField label={label}>{(a) => <input {...a} type={type} value={form.person[key]} onChange={(e) => set({ person: { ...form.person, [key]: e.target.value } })} />}</FormField>
  );

  return (
    <>
      <PageHead title={form.editingId ? `Edit ${form.num || word}` : `New ${word}`} back={{ label: DOC_BACK[kind], onClick: onClose }}
        description={form.status === "paid" ? "Paid. Fixing a detail keeps it paid."
          : kind === "repeat" ? "Made and sent for you on a schedule. Each one is a normal invoice."
            : `${form.num || Word} · for a stockist or anyone you type in`} />
      <form onSubmit={(e) => { e.preventDefault(); if (!missing) send(); }}>
        <FormPage rail={
          <SummaryRail art="receipt" tone="mint" title={kind === "repeat" ? `${everyWord(schedule.every)} invoice` : `${Word} ${form.num || ""}`.trim()} value={fmt(totals.total, code)}
            sub={kind === "repeat" ? (form.date ? `Next on ${fmtD(form.date)}` : "Pick the next day")
              : kind === "quote" ? (form.dueDate ? `Good until ${fmtD(form.dueDate)}` : "No end date")
                : form.dueDate ? (dueIn != null && dueIn >= 0 ? `Due in ${dueIn} ${dueIn === 1 ? "day" : "days"}` : `Due ${fmtD(form.dueDate)}`) : "No due date"}
            rows={railRows} note="Uses your invoice details and letterhead." />
        }>
          <FormSection title="Who it’s for" description="Pick a stockist or type a name.">
            {form.editingId
              ? <FormReadOnly label="Billed to" value={person ? form.person.name || "—" : form.stockist} />
              : <FormChoice label="Bill" value={form.billTo} onChange={(mode) => pickWho(mode, mode === "store" ? form.stockist || names[0] || "" : "")}
                  options={[{ value: "store", label: "A stockist" }, { value: "person", label: "Someone else" }]} />}
            {!person && !form.editingId && (
              <FormField label="Stockist" required empty={!form.stockist}>
                {(a) => <select {...a} value={form.stockist} onChange={(e) => pickWho("store", e.target.value)}>
                  {!names.length && <option value="">No stockists yet</option>}
                  {names.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>}
              </FormField>
            )}
            {person && (
              <>
                <FormRow>
                  <FormField label="Customer" required empty={!form.person.name.trim()}>{(a) => <input {...a} value={form.person.name} onChange={(e) => set({ person: { ...form.person, name: e.target.value } })} />}</FormField>
                  {personField("email", "Email", "email")}
                </FormRow>
                {personField("address", "Address")}
                <FormRow>{personField("city", "City")}{personField("region", "Province or region")}</FormRow>
                <FormRow>{personField("postal", "Postal code")}{personField("country", "Country")}</FormRow>
              </>
            )}
            {kind === "repeat" ? <>
              <FormChoice label="How often" value={schedule.every} onChange={(v) => setSchedule((s) => ({ ...s, every: v as Every }))} options={EVERY_CHOICES} />
              <FormRow>
                <FormField label={form.editingId ? "Next invoice on" : "First invoice on"}>{(a) => <input {...a} type="date" value={form.date} onChange={(e) => set({ date: e.target.value, dueDate: plusDays(e.target.value, dueIn ?? 30) })} />}</FormField>
                <FormField label="Last invoice on" hint="Optional. Leave blank to keep going.">{(a) => <input {...a} type="date" value={schedule.endDate} onChange={(e) => setSchedule((s) => ({ ...s, endDate: e.target.value }))} />}</FormField>
              </FormRow>
              <FormChoice label="Payment due" value={(DUE_CHOICES.find((n) => n === dueIn) ?? "") + ""} onChange={(v) => set({ dueDate: plusDays(form.date || todayText(), Number(v)) })}
                options={DUE_CHOICES.map((n) => ({ value: String(n), label: `${n} days after` }))} />
            </> : <>
              <FormChoice label={kind === "quote" ? "Good for" : "Due in"} value={(dueChoices.find((n) => n === dueIn) ?? "") + ""} onChange={(v) => set({ dueDate: plusDays(form.date || todayText(), Number(v)) })}
                options={dueChoices.map((n) => ({ value: String(n), label: `${n} days` }))} />
            </>}
            <FormMore label={filingLabel} openWhen={filingWrong}
              now={[kind !== "repeat" && form.num, kind !== "repeat" && form.date && `dated ${fmtD(form.date)}`, kind !== "repeat" && form.dueDate && !dueChoices.some((n) => n === dueIn) && `${kind === "quote" ? "good until" : "due"} ${fmtD(form.dueDate)}`, `filed under ${owners.find((b) => b.id === form.ownerBookId)?.title || "your shop"}`].filter(Boolean).join(" · ")}>
              {kind !== "repeat" && <FormField label={`${Word} number`}>{(a) => <input {...a} value={form.num} onChange={(e) => set({ num: e.target.value })} style={{ fontFamily: "var(--rp-font-mono)" }} />}</FormField>}
              {kind !== "repeat" && <FormRow>
                <FormField label={kind === "quote" ? "Date" : "Issued"}>{(a) => <input {...a} type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />}</FormField>
                <FormField label={kind === "quote" ? "Valid until" : "Due"}>{(a) => <input {...a} type="date" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />}</FormField>
              </FormRow>}
              {filedUnder}
            </FormMore>
          </FormSection>

          <FormSection title="Items" description="Add what they bought. Totals update as you type.">
            <div className="rp-fk-lines" role="group" aria-label="Lines">
              <div className="rp-fk-lines-head" aria-hidden><span>Item</span><span>Qty</span><span>Price</span><span>Off %</span><span>Total</span><span /></div>
              {form.items.map((it, i) => (
                <div key={i} className="rp-fk-line" data-missing={i === 0 && linesMissing ? "" : undefined}>
                  <input aria-label={`Line ${i + 1} item`} placeholder="Item" value={it.description} onChange={(e) => setLine(i, { description: e.target.value })} />
                  <label className="rp-fk-num"><span aria-hidden>Qty</span><input aria-label={`Line ${i + 1} quantity`} inputMode="decimal" placeholder="0" value={it.qty} onChange={(e) => setLine(i, { qty: e.target.value })} /></label>
                  <label className="rp-fk-num"><span aria-hidden>Price</span><input aria-label={`Line ${i + 1} price`} inputMode="decimal" placeholder="0.00" value={it.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value })} /></label>
                  <label className="rp-fk-num"><span aria-hidden>Off %</span><input aria-label={`Line ${i + 1} discount percent`} inputMode="decimal" placeholder="0" value={it.discountPct} onChange={(e) => setLine(i, { discountPct: e.target.value })} /></label>
                  <span className="rp-fk-line-total">{fmt(lineTotal(it), code)}</span>
                  <IconButton label={`Remove line ${i + 1}`} type="button" disabled={form.items.length === 1} onClick={() => set({ items: form.items.filter((_, j) => j !== i) })}>×</IconButton>
                </div>
              ))}
            </div>
            <div className="rp-fk-row" style={{ flex: "0 0 auto" }}>
              <button type="button" className="rp-fk-pill" style={{ flex: "0 0 auto" }} onClick={() => set({ items: [...form.items, blankLine()] })}>Add a line</button>
              {!person && kind === "invoice" && <button type="button" className="rp-fk-pill" style={{ flex: "0 0 auto" }} onClick={bringInSales}>Add unpaid sales</button>}
            </div>
            <FormChoice label="Discount on the whole invoice" value={form.discountType} onChange={(v) => set({ discountType: v })} options={[{ value: "percent", label: "Percent" }, { value: "flat", label: "Amount" }]} />
            <FormRow>
              <FormField label="Discount" suffix={form.discountType === "percent" ? "%" : undefined} prefix={form.discountType === "flat" ? code : undefined}>{(a) => <input {...a} inputMode="decimal" placeholder="0" value={form.discountValue} onChange={(e) => set({ discountValue: e.target.value })} />}</FormField>
              <FormField label="Tax" suffix="%" hint={!shopSettings ? undefined : !taxPlace.collecting ? "You don't collect sales tax." : certOk && !form.taxRate ? `Resale certificate ${cert!.number} on file, so no tax.` : cert?.state === "expired" ? "Their resale certificate expired, so tax applies." : taxPlace.place && form.taxRate === taxPlace.rate ? `The ${taxPlace.place} rate.` : undefined}>{(a) => <input {...a} inputMode="decimal" placeholder="0" value={form.taxRate} onChange={(e) => { taxTyped.current = true; set({ taxRate: e.target.value }); }} />}</FormField>
            </FormRow>
          </FormSection>

          <FormSection title="Note and sending" description={`Shown at the bottom of the ${kind === "quote" ? "quote" : "invoice"}.`}>
            <FormField label="Note">{(a) => <textarea {...a} rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />}</FormField>
            {kind !== "quote" && <FormField label={US_SHOP ? "Payment link or how to pay" : "Payment link or e-Transfer email"} hint="Optional.">{(a) => <input {...a} value={form.paymentLink} onChange={(e) => set({ paymentLink: e.target.value })} />}</FormField>}
            <FormField label="Terms">{(a) => <input {...a} value={form.terms} onChange={(e) => set({ terms: e.target.value })} />}</FormField>
            {kind === "repeat"
              ? <FormToggle label="Email it for me" hint="Off: each one waits as a draft for you to send." checked={schedule.autoEmail} onChange={(on) => setSchedule((s) => ({ ...s, autoEmail: on }))} />
              : !form.editingId && <FormToggle label="Mark it as sent" hint="Otherwise it stays as a draft." checked={markSent} onChange={setMarkSent} />}
            {canDelete && <button type="button" className="rp-fk-pill" data-tone="danger" style={{ alignSelf: "flex-start" }} onClick={remove} disabled={busy}>Delete {word}</button>}
          </FormSection>
        </FormPage>
        {note && <Note notice={note} />}
        <StatusBar status={status} primaryLabel={primary} busy={busy} blocked={missing > 0}
          onBlocked={() => setNote({ tone: "warn", lines: ["Fill in the highlighted fields."] })}
          onPrimary={send} onCancel={onClose} cancelLabel={form.editingId ? "Discard" : "Cancel"} />
      </form>
      {confirmNode}
    </>
  );
}

const DUE_CHOICES = [7, 14, 30];
const VALID_CHOICES = [14, 30, 60];
const dayMs = 86_400_000;
const dayNum = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d || "") ? Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) : NaN);
/** Whole days from one shop day to another, or null. */
const daysFrom = (from: string, to: string) => { const n = (dayNum(to) - dayNum(from)) / dayMs; return Number.isFinite(n) ? Math.round(n) : null; };
/** The shop day `n` days after `from`. */
const plusDays = (from: string, n: number) => new Date(dayNum(from) + n * dayMs).toISOString().slice(0, 10);

/** Send one reminder and note it on the invoice, whether or not it went. Asking comes first, at the caller. */
async function sendReminder(row: InvoiceRow, settings: InvoiceSettings): Promise<{ sent: boolean; error: string; to: string; saved: Awaited<ReturnType<typeof saveBook>> }> {
  const to = String(row.inv.storeEmail).trim();
  const m = reminderMail(row.inv, settings, row.code);
  let sent = true, error = "";
  try { await stockistReceiptApi.sendNote({ to, subject: m.subject, text: m.text }); }
  catch (e) { sent = false; error = e instanceof Error ? e.message : "send failed"; }
  const saved = await saveBook(row.ownerBookId, logReminder(row.id, { at: Date.now(), to, status: sent ? "sent" : "failed", error: error.slice(0, 200) }),
    sent ? `Reminder sent to ${to}.` : `The reminder wasn't sent: ${error}`);
  return { sent, error, to, saved };
}

/** Late invoices one press can remind: they have an email, no promise still running, and no reminder in the last day. */
export function canRemindNow(rows: InvoiceRow[], today: string, now = Date.now()): InvoiceRow[] {
  return rows.filter((r) => {
    const chase = invoiceReminderState(r.inv);
    return r.overdue && !remindRefusal(r.inv) && !(chase.snoozedUntil && today <= chase.snoozedUntil) && !(chase.lastAt && now - chase.lastAt < 86_400_000);
  });
}

// ── One invoice: the printed page, with its actions ───────────────────────────────────────────────────────────────

export function InvoiceView({ row, rows = [], settings, onOpenOther, onClose, onEdit, onCopy, onRepeat, onPay, onSaved }: {
  onPay?: () => void; row: InvoiceRow; /** Every invoice, for what this customer paid before. */ rows?: InvoiceRow[]; onOpenOther?: (id: string) => void; settings: InvoiceSettings; onClose: () => void; onEdit: () => void; onCopy?: () => void; onRepeat?: () => void; onSaved: BookSaved;
}) {
  const mail = invoiceEmail(row.inv, settings, row.code);
  const mailto = `mailto:${encodeURIComponent(mail.to)}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<InvoiceNotice | null>(null);
  const today = todayText();
  const [ask, confirmNode] = useConfirm();
  const chase = invoiceReminderState(row.inv);
  const [promise, setPromise] = useState(String(row.inv.remindAfter || ""));
  const remind = async () => {
    if (busy) return;
    const refused = remindRefusal(row.inv);
    if (refused) { setNote({ tone: "warn", lines: [refused] }); return; }
    if (!(await ask({ title: "Remind this customer", message: remindQuestion(row.inv, today), confirmLabel: "Send reminder" }))) return;
    setBusy(true);
    const { sent: sentOk, error, to, saved: r } = await sendReminder(row, settings);
    setBusy(false);
    if (!r.ok) { setNote(sentOk ? { tone: "warn", lines: [`Reminder sent to ${to}, but it couldn't be noted on the invoice.`, ...r.notice.lines] } : r.notice); return; }
    if (!sentOk) { setNote({ tone: "error", lines: [`The reminder wasn't sent: ${error}`] }); return; }
    onSaved(row.ownerBookId, r.state, r.notice);
  };
  const savePromise = async () => {
    if (busy) return;
    setBusy(true);
    const r = await saveBook(row.ownerBookId, promiseUntil(row.id, promise), promise ? `No reminder for ${row.num} before ${fmtD(promise)}.` : `${row.num} can be chased again.`);
    setBusy(false);
    if (!r.ok) { setNote(r.notice); return; }
    onSaved(row.ownerBookId, r.state, r.notice);
  };
  const cardLink = cardLinkOf(row.inv);
  const makeCardLink = async () => {
    if (busy) return;
    const refused = cardLinkRefusal(row.inv);
    if (refused) { setNote({ tone: "warn", lines: [refused] }); return; }
    setBusy(true);
    let made: { url: string; token: string };
    try {
      made = await invoiceCardPayApi.make({ ref: `${row.ownerBookId}:${row.id}`.slice(0, 160), kind: "invoice", label: `Invoice ${row.num || ""}`.trim(), amount: row.total, currency: row.code, email: String(row.inv.storeEmail || "") });
    } catch (e) {
      setBusy(false);
      setNote({ tone: "error", lines: [e instanceof Error ? e.message : "The card link couldn't be made."] });
      return;
    }
    const r = await saveBook(row.ownerBookId, attachCardLinkChange(row.id, made, Date.now()), `Card pay link ready for ${row.num || "this invoice"}. It's on the invoice, the email and the reminders.`);
    setBusy(false);
    if (!r.ok) { setNote(r.notice); return; }
    navigator.clipboard?.writeText(made.url).catch(() => undefined);
    onSaved(row.ownerBookId, r.state, r.notice);
  };
  const past = useMemo(() => payHistory(row, rows), [row, rows]);
  // From the shop's own address; the invoice counts as sent once it has really gone.
  const emailIt = async () => {
    if (busy) return;
    const draft = row.status === "draft";
    if (!(await ask({ title: `Email ${row.num || "this invoice"}?`, message: `It goes to ${mail.to} from your shop's address, with what it is for and the total.${draft ? " It counts as owed from then." : ""}`, confirmLabel: "Send it" }))) return;
    setBusy(true); setNote(null);
    try { await stockistReceiptApi.sendNote({ to: mail.to, subject: mail.subject, text: mail.body }); }
    catch (e) { setBusy(false); setNote({ tone: "error", lines: [`The invoice wasn't sent: ${e instanceof Error ? e.message : "try again in a minute."}`] }); return; }
    const r = await saveBook(row.ownerBookId, markEmailedChange(row.id, Date.now(), mail.to), `${row.num || "Invoice"} emailed to ${mail.to}.`);
    setBusy(false);
    if (!r.ok) { setNote({ tone: "warn", lines: [`${row.num || "The invoice"} was emailed to ${mail.to}, but couldn't be ${draft ? "marked sent" : "noted on the invoice"}.`, ...r.notice.lines] }); return; }
    onSaved(row.ownerBookId, r.state, r.notice);
  };
  const open = row.status === "draft" || row.status === "sent";
  const send = async () => {
    if (busy) return;
    setBusy(true);
    const r = await saveBook(row.ownerBookId, markSentChange(row.id, Date.now()), `${row.num || "Invoice"} is marked sent. It counts as owed from now.`);
    setBusy(false);
    if (!r.ok) { setNote(r.notice); return; }
    onSaved(row.ownerBookId, r.state, r.notice);
  };
  return (
    <Dialog open size="lg" onClose={busy ? () => undefined : onClose} title={row.num || "Invoice"} description={`${row.billedTo} · ${fmt(row.total, row.code)}`}
      // Calmer admin (pop-up review): one main step for where the invoice stands, everything else in More.
      footer={<>
        <ActionMenu label="More" text="More" actions={[
          { label: "Edit", onSelect: onEdit },
          ...(onCopy ? [{ label: "Duplicate", onSelect: onCopy }] : []),
          ...(onRepeat && !row.inv.repeat ? [{ label: "Repeat it", onSelect: onRepeat }] : []),
          ...(open && mail.to ? row.status === "draft" ? [{ label: "I sent it myself", onSelect: send }] : [{ label: "Email it again", onSelect: emailIt }] : []),
          { label: "Write it in my own email", onSelect: () => { window.location.href = mailto; } },
          ...((row.status === "sent" || row.status === "draft") ? [cardLink
            ? { label: "Copy card link", onSelect: () => { navigator.clipboard?.writeText(cardLink.url).then(() => setNote({ tone: "ok", lines: ["Card pay link copied."] }), () => setNote({ tone: "ok", lines: [cardLink.url] })); } }
            : { label: "Card pay link", onSelect: makeCardLink }] : []),
          ...(row.status === "sent" && row.inv.dueDate && String(row.inv.dueDate) < today ? [{ label: "Reminder PDF", onSelect: () => printInvoice(row.inv, settings, today, { reminder: true }) }] : []),
          ...(row.status === "draft" || row.status === "sent" ? [{ label: "Print or save PDF", onSelect: () => printInvoice(row.inv, settings, today) }] : []),
        ]} />
        {row.status === "draft" ? mail.to ? <PrimaryButton onClick={emailIt} busy={busy}>Email it</PrimaryButton> : <PrimaryButton onClick={send} busy={busy}>{busy ? "Saving…" : "Mark sent"}</PrimaryButton>
          : row.status === "sent" ? <>{onPay && <SecondaryButton onClick={onPay} disabled={busy}>Mark paid</SecondaryButton>}<PrimaryButton onClick={remind} disabled={busy}>{chase.count ? "Remind again" : "Remind"}</PrimaryButton></>
          : <PrimaryButton onClick={() => printInvoice(row.inv, settings, today)} disabled={busy}>Print or save PDF</PrimaryButton>}
      </>}>
      {note && <Note notice={note} />}
      {row.status === "sent" && (
        <div className="rp-inv-head">
          <p className="rp-hint">{chase.count ? `Reminded ${chase.count === 1 ? "once" : `${chase.count} times`}${chase.lastAt ? `, last ${fmtD(new Date(chase.lastAt).toLocaleDateString("en-CA"))}` : ""}.` : "Not reminded yet."}{chase.lastStatus === "failed" ? " The last reminder didn't go out." : ""}</p>
          <TextField label="Promised to pay by" hint="No reminder before this date" type="date" value={promise} onChange={(e) => setPromise(e.target.value)} />
          {promise !== String(row.inv.remindAfter || "") && <SecondaryButton size="sm" onClick={savePromise} disabled={busy}>Save date</SecondaryButton>}
        </div>
      )}
      {confirmNode}
      {past.others.length > 0 && (
        <details className="rp-inv-past">
          <summary><Initials name={row.billedTo} size={40} /><span><strong>{past.usualDays === null ? `${past.others.length} other ${past.others.length === 1 ? "invoice" : "invoices"}` : past.usualDays === 0 ? "Usually pays the same day" : `Usually pays in ${past.usualDays} ${past.usualDays === 1 ? "day" : "days"}`}</strong>
            <span>{[past.paidCount ? `${moneyText(past.paid)} paid before` : "", past.owedCount ? `${moneyText(past.owed)} more still owed` : ""].filter(Boolean).join(", ") || "Nothing paid yet"}</span></span></summary>
          <ul className="rp-storylines">{past.others.slice(0, 8).map((r) => <li key={r.id}><span className="rp-storyline-main">{onOpenOther ? <button type="button" className="rp-openname" disabled={busy} onClick={() => onOpenOther(r.id)}><strong>{r.num || "Invoice"}</strong></button> : <strong>{r.num || "Invoice"}</strong>}<small>{r.date ? fmtD(r.date) : ""}</small></span>{statusBadge(r)}<b>{fmt(r.total, r.code)}</b></li>)}</ul>
        </details>
      )}
      <iframe className="rp-inv-paper" title={`Invoice ${row.num}`} srcDoc={invoicePage(row.inv, settings, today)} />
    </Dialog>
  );
}

// ── The list ─────────────────────────────────────────────────────────────────────────────────────────────────────

export const statusBadge = (r: InvoiceRow) => r.overdue ? <StatusBadge tone="danger" glyph={false}>Late</StatusBadge>
  : <StatusBadge tone={r.status === "paid" ? "success" : r.status === "sent" ? "info" : "neutral"} glyph={false}>{r.status[0].toUpperCase() + r.status.slice(1)}</StatusBadge>;

const sumOf = (rows: InvoiceRow[]) => { const out: Owed[] = []; rows.forEach((r) => addMoney(out, r.code, r.total)); return out; };
/** "12 days late" / "Due in 5 days" for a sent invoice; nothing for the rest. */
function dueWords(r: InvoiceRow): string {
  if (r.status !== "sent" || !r.dueDate) return "";
  const days = Math.round((Date.parse(r.dueDate.slice(0, 10)) - Date.parse(todayText())) / 86_400_000);
  if (!Number.isFinite(days)) return "";
  const n = Math.abs(days);
  return days === 0 ? "Due today" : days < 0 ? `${n} ${n === 1 ? "day" : "days"} late` : `Due in ${n} ${n === 1 ? "day" : "days"}`;
}

type Open = { kind: "settings" } | { kind: "reminders" } | { kind: "letterhead" } | { kind: "edit"; form: InvoiceForm } | { kind: "view"; id: string } | { kind: "pay"; id: string }
  | { kind: "repeat"; form: InvoiceForm; schedule: Schedule };

/** The Invoices card on Stockists: every invoice (to stockists and to people), and the ways in. */
export function InvoicesCard({ records, onBookSaved, onSettingsSaved, newFor, onNewDone }: {
  records: StockroomRecords; onBookSaved?: (bookId: string, state: Rec) => void; onSettingsSaved?: (value: Rec) => void;
  /** A stockist to start a new invoice for (from its drawer). */ newFor?: string | null; onNewDone?: () => void;
}) {
  const w = useShopWords();
  const shopName = useShopName();
  const settings = invoiceSettingsOf(records, shopName);
  const rows = useMemo(() => invoiceList(records), [records]);
  const [open, setOpen] = useState<Open | null>(null);
  const [notice, setNotice] = useState<InvoiceNotice | null>(null);
  const [shown, setShown] = useState(10);
  const writable = !!onBookSaved;
  const makeOne = () => { setNotice(null); setOpen({ kind: "edit", form: blankForm(records, settings, { person: !stockistNames(records).length }) }); };
  useEffect(() => {
    if (!newFor || !writable) return;
    setNotice(null);
    setOpen({ kind: "edit", form: blankForm(records, settings, { stockist: newFor }) });
    onNewDone?.();
  }, [newFor]);
  // "New invoice" on Home or in the search box opens the form itself.
  const replace = useReplaceForm("What you typed on this invoice hasn't been saved. Leaving discards it.");
  // `made` starts the editor afresh when another invoice was open in it.
  const [made, setMade] = useState(0);
  useHandOver("invoice", () => { if (writable && records.books.length) void replace.mayReplace().then((ok) => { if (ok) { setMade((n) => n + 1); makeOne(); } }); });
  // Card pay links paid since the last visit: marked paid here (the server never writes the stockroom).
  useEffect(() => {
    if (!writable) return;
    let cancelled = false;
    const deps = {
      save: async (bookId: string, change: (s: Rec) => Rec) => { const r = await stockroomWriteApi.saveBookState(bookId, change); return r.status === "saved" || r.status === "unchanged" ? { ok: true, state: r.state as Rec } : { ok: false }; },
      onSaved: (bookId: string, state: Rec) => { if (!cancelled) onBookSaved?.(bookId, state); },
    };
    recordCardPayments(records, deps).then(async (ids) => {
      // Links of invoices that changed, were deleted or were paid another way stop taking money here.
      const strays = await closeStaleCardLinks(records, deps);
      if (cancelled) return;
      if (strays.length) setNotice({ tone: "error", lines: strays.map(strayPaymentLine) });
      else if (ids.length) setNotice({ tone: "ok", lines: [`${ids.length === 1 ? "One invoice was" : `${ids.length} invoices were`} paid by card and marked paid.`] });
    });
    return () => { cancelled = true; };
  }, [writable]);
  const current = open?.kind === "view" ? rows.find((r) => r.id === open.id) || null : null;
  const paying = open?.kind === "pay" ? rows.find((r) => r.id === open.id) || null : null;
  const saved: BookSaved = (bookId, state, n) => { onBookSaved?.(bookId, state); setNotice(n); setOpen(null); };

  const [filter, setFilter] = useState<InvoiceFilter>("all");
  const [acting, setActing] = useState<string | null>(null);
  const summary = useMemo(() => invoicesSummary(rows), [rows]);
  const listed = rows.filter((r) => inFilter(r, filter));
  const openRow = (r: InvoiceRow) => { setNotice(null); setOpen({ kind: "view", id: r.id }); };
  // v4: one action per row, through the same saves as the invoice's own buttons (Mark sent; Mark paid as Stockists' Settle).
  const act = async (r: InvoiceRow, paid: boolean) => {
    if (acting || !writable) return;
    const name = r.num || "Invoice";
    if (paid) { setNotice(null); setOpen({ kind: "pay", id: r.id }); return; }
    setActing(r.id); setNotice(null);
    const res = await saveBook(r.ownerBookId, markSentChange(r.id, Date.now()), `${name} is marked sent. It counts as owed from now.`);
    setActing(null);
    if (!res.ok) { setNotice(res.notice); return; }
    onBookSaved?.(r.ownerBookId, res.state); setNotice(res.notice);
  };
  const action = (r: InvoiceRow) => !writable || r.status === "paid" || r.status === "cancelled" ? null
    : r.status === "draft"
      ? <SecondaryButton size="sm" onClick={() => act(r, false)} busy={acting === r.id} disabled={!!acting} aria-label={`Mark ${r.num || "invoice"} sent`}>Mark sent</SecondaryButton>
      : <SecondaryButton size="sm" onClick={() => act(r, true)} busy={acting === r.id} disabled={!!acting} aria-label={`Mark ${r.num || "invoice"} paid`}>Mark paid</SecondaryButton>;
  const late = rows.filter((r) => r.overdue).sort((x, y) => x.dueDate.localeCompare(y.dueDate));
  const notDue = rows.filter((r) => inFilter(r, "sent")).sort((x, y) => (x.dueDate || "9").localeCompare(y.dueDate || "9"));
  const drafts = rows.filter((r) => r.status === "draft");
  const paidLately = rows.filter((r) => r.paidAt != null && r.paidAt >= Date.now() - 30 * 86_400_000);
  const tileRow = (r: InvoiceRow, note: string) => <TileRow key={r.id} media={<Initials name={r.billedTo} plain />} name={r.billedTo} note={`${fmt(r.total, r.code)}, ${note}`} onOpen={() => openRow(r)} />;
  const canMake = records.books.length > 0;
  const remindable = canRemindNow(late, todayText());
  const [asking, askNode] = useConfirm();
  const remindAll = async () => {
    if (acting) return;
    const names = [...new Set(remindable.map((r) => r.billedTo))];
    if (!(await asking({ title: `Remind ${remindable.length === 2 ? "both" : `all ${remindable.length}`}?`, message: `${names.slice(0, 4).join(", ")}${names.length > 4 ? ` and ${names.length - 4} more` : ""}: each gets a short email about their own late invoice.`, confirmLabel: "Send reminders" }))) return;
    setActing("all"); setNotice(null);
    let sent = 0;
    const missed: string[] = [];
    for (const r of remindable) {
      const out = await sendReminder(r, settings);
      if (out.sent) sent++; else missed.push(`${r.billedTo}: ${out.error}`);
      if (out.saved.ok) onBookSaved?.(r.ownerBookId, out.saved.state);
      else if (out.sent) missed.push(`${r.billedTo} was reminded, but it couldn't be noted on the invoice.`);
    }
    setActing(null);
    setNotice({ tone: missed.length ? "warn" : "ok", lines: [sent === 1 ? "1 reminder sent." : `${sent} reminders sent.`, ...missed] });
  };
  // v4: New invoice and editing one are their own page (Back returns to the list).
  if (open?.kind === "edit") return <><InvoiceEditor key={`edit-${made}`} unsaved={replace.unsaved} records={records} settings={settings} start={open.form} onClose={() => setOpen(null)} onSaved={saved} />{replace.node}</>;
  if (open?.kind === "repeat") return <><InvoiceEditor key="repeat" unsaved={replace.unsaved} kind="repeat" records={records} settings={settings} start={open.form} startSchedule={open.schedule} onClose={() => setOpen(null)}
    onSaved={(bookId, state, n) => saved(bookId, state, { ...n, lines: [...n.lines, "It's listed under Invoices › Repeating."] })} />{replace.node}</>;
  return (
    <div className="rp-sk">
      {/* Calmer admin plan, part 3: Create invoice is the one button; details, reminders and letterhead wait in More. */}
      {writable && <PageActions>
        <MoreMenu actions={[
          { label: "Invoice details", onSelect: () => { setNotice(null); setOpen({ kind: "settings" }); } },
          { label: "Reminders", onSelect: () => { setNotice(null); setOpen({ kind: "reminders" }); } },
          { label: "Letterhead", onSelect: () => { setNotice(null); setOpen({ kind: "letterhead" }); } },
        ]} />
        {canMake && <PrimaryButton onClick={makeOne}>Create invoice</PrimaryButton>}
      </PageActions>}
      {notice && <Note notice={notice} />}
      {rows.length ? (<>
        {/* Full restyle, 23 December 2026: who to chase first, then the money still to come and the money that came. */}
        <Board label="Invoices at a glance">
          {late.length ? (
            <BoardTile title="Late" tone="apricot">
              <BigFigure text={moneyText(summary.overdue)} />
              <TileList label="Late invoices, oldest first">{late.slice(0, 3).map((r) => tileRow(r, dueWords(r).toLowerCase()))}</TileList>
              {writable && remindable.length > 1 && <div className="rp-btile-foot"><SecondaryButton size="sm" busy={acting === "all"} disabled={!!acting} onClick={() => void remindAll()}>{remindable.length === 2 ? "Remind both" : `Remind all ${remindable.length}`}</SecondaryButton></div>}
            </BoardTile>
          ) : notDue.length ? (
            <BoardTile title="On its way to you" tone="mint">
              <BigFigure text={moneyText(summary.outstanding)} />
              <TileList label="Due next">{notDue.slice(0, 3).map((r) => tileRow(r, dueWords(r).toLowerCase()))}</TileList>
            </BoardTile>
          ) : (
            <BoardTile title="Owed to you" tone="mint">
              <p className="rp-btile-big" data-size="words">Everyone has paid</p>
              <p className="rp-btile-note">When you send an invoice, what it brings in shows here.</p>
            </BoardTile>
          )}
          {late.length ? (
            <BoardTile title="Not due yet" chart="sky">
              <p className="rp-btile-big" data-size="money">{moneyText(sumOf(notDue)) || "Nothing"}</p>
              {notDue[0] && <p className="rp-btile-note">Next: {notDue[0].billedTo}, {dueWords(notDue[0]).toLowerCase()}</p>}
              {notDue.length > 0 && <InitialsStack names={notDue.map((r) => r.billedTo)} />}
            </BoardTile>
          ) : (
            <BoardTile title="Still to send" chart="lilac" art="letter">
              <p className="rp-btile-big" data-size="money">{moneyText(sumOf(drafts)) || "Nothing"}</p>
              <p className="rp-btile-note">{drafts[0] ? `Newest: ${drafts[0].billedTo}` : "Drafts wait here until you send them."}</p>
            </BoardTile>
          )}
          <BoardTile title="Paid in the last 30 days" art={paidLately.length ? undefined : "receipt"} tone={late.length ? "mint" : undefined}>
            <p className="rp-btile-big" data-size="money">{moneyText(summary.paid30) || "Nothing yet"}</p>
            {paidLately[0] && <p className="rp-btile-note">Last from {[...paidLately].sort((x, y) => y.paidAt! - x.paidAt!)[0].billedTo}</p>}
            {paidLately.length > 0 && <InitialsStack names={[...new Set(paidLately.map((r) => r.billedTo))]} />}
          </BoardTile>
        </Board>
        <ListCard label="Invoices" head={<FilterTabs<InvoiceFilter> label="Show invoices" value={filter} onChange={(f) => { setFilter(f); setShown(10); }} tabs={[
          { id: "all", label: "All", count: summary.counts.all },
          ...(late.length || filter === "overdue" ? [{ id: "overdue" as const, label: "Late", count: summary.counts.overdue }] : []),
          { id: "sent", label: "Sent", count: summary.counts.sent },
          { id: "draft", label: "Drafts", count: summary.counts.draft },
          { id: "paid", label: "Paid", count: summary.counts.paid },
        ]} />}>
          {listed.length ? <>
            <table className="rp-listtable">
              <caption className="rp-sr-only">Invoices</caption>
              <thead><tr>
                <th scope="col" colSpan={2}>Billed to</th>
                <th scope="col" className="rp-wide">Date</th>
                <th scope="col" className="rp-wide">Status</th>
                <th scope="col" className="rp-num">Amount</th>
                {writable && <th scope="col" className="rp-wide"><span className="rp-sr-only">What to do</span></th>}
              </tr></thead>
              <tbody>{listed.slice(0, shown).map((r) => (
                <tr key={r.id} data-open="" onClick={() => openRow(r)}>
                  <td className="ls-pic"><Initials name={r.billedTo} /></td>
                  <td><button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); openRow(r); }} aria-label={`Open ${r.num || "invoice"} for ${r.billedTo}`}>{r.billedTo}</button>
                    <span className="rp-row-sub">{r.num || "Invoice"}{!r.person && <span className="rp-wide-only">, stockist</span>}</span></td>
                  <td className="rp-wide">{r.date ? fmtD(r.date) : "—"}</td>
                  <td className="rp-wide">{statusBadge(r)}{dueWords(r) && <span className="rp-row-sub">{dueWords(r)}</span>}</td>
                  <td className="rp-num">{fmt(r.total, r.code)}<span className="rp-narrow"><span className="rp-row-sub">{r.status === "sent" ? dueWords(r) || "Sent" : r.status[0].toUpperCase() + r.status.slice(1)}</span></span></td>
                  {writable && <td className="rp-wide ls-acts" onClick={(e) => e.stopPropagation()}>{action(r)}</td>}
                </tr>
              ))}</tbody>
            </table>
            {listed.length > shown && <div className="rv-more"><SecondaryButton size="sm" onClick={() => setShown((n) => n + 20)}>Show more ({listed.length - shown} left)</SecondaryButton></div>}
          </> : <EmptyState inline title="Nothing here" description="No invoices with this status." action={<SecondaryButton onClick={() => setFilter("all")}>Show every invoice</SecondaryButton>} />}
        </ListCard>
      </>) : <EmptyState sketch="rows" icon="🧾" title="No invoices yet" description={w(canMake ? "Bill a stockist for what they sold, or anyone else for copies they bought." : "Add a book first, then bill stockists and buyers from here.")} action={canMake ? undefined : <GoToProducts />} />}

      {open?.kind === "settings" && <InvoiceSettingsDialog settings={settings} onClose={() => setOpen(null)} onSaved={(value, n) => { onSettingsSaved?.(value); setNotice(n); setOpen(null); }} />}
      {open?.kind === "letterhead" && <LetterheadDialog invoice={records.invoiceSettings} onClose={() => setOpen(null)} />}
      {open?.kind === "reminders" && <RemindersDialog records={records} onClose={() => setOpen(null)} onSaved={(value, text) => { onSettingsSaved?.(value); setNotice({ tone: "ok", lines: [text] }); setOpen(null); }} />}
      {paying && <MarkPaidDialog onClose={() => setOpen(null)} onSaved={saved}
        invoice={{ id: paying.id, bookId: paying.ownerBookId, num: paying.num, from: paying.billedTo, total: paying.total, code: paying.code, date: paying.date, dueDate: paying.dueDate, email: String(paying.inv.storeEmail || "").trim(), person: !!paying.person }}
        others={sumOf(rows.filter((r) => r.id !== paying.id && r.status === "sent" && r.billedTo === paying.billedTo))} />}
      {askNode}
      {current && <InvoiceView key={current.id} row={current} rows={rows} onOpenOther={(id) => setOpen({ kind: "view", id })} onPay={writable ? () => setOpen({ kind: "pay", id: current.id }) : undefined} settings={settings} onClose={() => setOpen(null)} onSaved={saved}
        onEdit={() => setOpen({ kind: "edit", form: formFromInvoice(records, current) })}
        onRepeat={writable ? () => { const r = repeatFromInvoice(records, current); setNotice(null); setOpen({ kind: "repeat", form: r.form, schedule: r.schedule }); } : undefined}
        onCopy={() => { const f = copyForm(records, settings, current); setNotice(f.linkedDropped ? { tone: "ok", lines: [`Copied. Its lines are no longer tied to the stockist sales on ${current.num || "the original"}.`] } : null); setOpen({ kind: "edit", form: f }); }} />}
    </div>
  );
}

