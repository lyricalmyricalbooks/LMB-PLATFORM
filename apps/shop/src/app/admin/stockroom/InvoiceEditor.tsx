// Stockroom › Invoices › New invoice (approved design, 29 December 2026): the form on the left, the real paper on the
// right as it is typed, and one bar with the total. Four cards: who it's for, what they're paying for, how they pay
// (a card pay link made with the invoice, and the owner's own way), and sending it. The steps behind the main button
// are in invoiceSend.ts, the rules in invoiceMake.ts.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, CreditCard, Landmark, Mail } from "lucide-react";
import { fmt, fmtD } from "@stockroom/money.js";

import { shopProfile } from "../../../lib/shopProfile";
import { useInvoiceLinks } from "../featuresApi";
import { useTellUnsaved, type Unsaved } from "../helper/replaceForm";
import { BANK_TRANSFER, US_SHOP } from "../moneySign";
import { usePhotoFinder } from "../productPhotos";
import { Initials, Photo } from "../riso/board";
import { Dialog, IconButton, PageHead, useConfirm } from "../riso/components";
import { FormChoice, FormField, FormMore, FormReadOnly, FormRow, StatusBar } from "../riso/FormKit";
import { useShopWords } from "../shopWords";
import { cardUrlOf } from "./cardLinkQueue";
import { invoiceCardPayApi } from "./invoiceCardPay";
import {
  blankLine, currencyFor, deleteInvoiceChange, formBookIds, formPayload, formTotals, invoiceProblem, newInvoiceId, nextNumber, ownerChoices, pendingSaleLines,
  stockistNames, stockistRecord, storeIn, todayText, type InvoiceForm, type InvoiceLine, type InvoiceSettings,
} from "./invoiceMake";
import { invoicePaperHtml } from "./invoicePaper";
import { Note, saveBook, saveStep, type BookSaved, type InvoiceNotice } from "./invoiceParts";
import { createInvoice, createQuote } from "./invoiceSend";
import { invoiceTaxFor, resaleCertificate } from "./invoiceTax";
import { PaperPreview } from "./PaperPreview";
import { qrPicture } from "./qrCodesStore";
import { deleteQuoteChange, newQuoteId, quoteProblem } from "./quoteMake";
import { blankSchedule, deleteRepeatChange, EVERY_CHOICES, newRepeatId, saveRepeatChange, scheduleProblem, type Every, type Schedule } from "./recurringInvoices";
import { usePublicSettings } from "./shopSettingsHook";
import { stockistReceiptApi } from "./stockistReceipt";
import type { StockroomRecords } from "./stockroomData";
import "./invoiceEditor.css";

/**
 * One editor for the three money documents that share an invoice's shape: an invoice, a quote (quoteMake.ts: `dueDate`
 * is the valid-until day, saved into `quotes`) and a repeating invoice (recurringInvoices.ts: `date` is the next
 * invoice's day, plus the schedule; saved into `recurringInvoices`).
 */
export type DocKind = "invoice" | "quote" | "repeat";
const DOC_WORD: Record<DocKind, string> = { invoice: "invoice", quote: "quote", repeat: "repeating invoice" };
const DOC_BACK: Record<DocKind, string> = { invoice: "Invoices", quote: "Quotes", repeat: "Repeating" };

const DUE_CHOICES = [7, 14, 30];
const VALID_CHOICES = [14, 30, 60];
const CARD_CURRENCIES = ["CAD", "USD", "EUR", "GBP", "AUD"];
const TONES = ["sky", "mint", "apricot", "lilac"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const dayMs = 86_400_000;
const dayNum = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d || "") ? Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) : NaN);
/** Whole days from one shop day to another, or null. */
const daysFrom = (from: string, to: string) => { const n = (dayNum(to) - dayNum(from)) / dayMs; return Number.isFinite(n) ? Math.round(n) : null; };
/** The shop day `n` days after `from`. */
const plusDays = (from: string, n: number) => (Number.isFinite(dayNum(from)) ? new Date(dayNum(from) + n * dayMs).toISOString().slice(0, 10) : "");

/** Whether the page has room for the paper beside the form. */
function useRoom(min: number) {
  const at = useRef<HTMLFormElement>(null);
  const [room, setRoom] = useState(true);
  useEffect(() => {
    if (!at.current || typeof ResizeObserver === "undefined") return;
    const see = new ResizeObserver(([e]) => { if (e.contentRect.width) setRoom(e.contentRect.width >= min); });
    see.observe(at.current);
    return () => see.disconnect();
  }, [min]);
  return [at, room] as const;
}

function Card({ title, side, children }: { title?: string; side?: ReactNode; children: ReactNode }) {
  return <section className="rp-iv-card" aria-label={title || "Sending"}>{title && <div className="rp-iv-card-head"><h2>{title}</h2>{side}</div>}{children}</section>;
}

/** Short choices in one pill. */
function Pick({ label, options, value, onChange, showLabel }: { label: string; showLabel?: boolean; options: Array<{ value: string; label: string; say?: string }>; value: string; onChange: (v: string) => void }) {
  return (
    <div className="rp-fk-field">
      {showLabel && <span className="rp-fk-label" aria-hidden>{label}</span>}
      <div className="rp-iv-pick" role="radiogroup" aria-label={label}>
        {options.map((o) => <button key={o.value} type="button" role="radio" aria-checked={o.value === value} aria-label={o.say} onClick={() => onChange(o.value)}>{o.label}</button>)}
      </div>
    </div>
  );
}

/** One way to pay, or the email: its picture, what it does and its switch. What it needs opens under it. */
function Way({ icon, title, line, on, onChange, off, lit, children }: { icon: ReactNode; title: string; line: ReactNode; on: boolean; onChange: (on: boolean) => void; off?: boolean; lit?: boolean; children?: ReactNode }) {
  return (
    <div className="rp-iv-way" data-lit={lit && on ? "" : undefined}>
      <div className="rp-iv-way-row">
        <span className="rp-iv-way-icon" aria-hidden>{icon}</span>
        <span className="rp-iv-way-words"><strong>{title}</strong><span>{line}</span></span>
        <button type="button" role="switch" aria-checked={on} aria-label={title} disabled={off} className="rp-fk-switch" onClick={() => onChange(!on)} />
      </div>
      {children}
    </div>
  );
}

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
  const [emailIt, setEmailIt] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<InvoiceNotice | null>(null);
  // The number, dates and filing wait behind one button; a problem with one of them opens it.
  const [filingWrong, setFilingWrong] = useState(false);
  const [showSums, setShowSums] = useState(() => !!form.discountValue || form.items.some((it) => !!it.discountPct));
  const [ownOpen, setOwnOpen] = useState(!!form.paymentLink);
  const [pickDay, setPickDay] = useState(false);
  const [looking, setLooking] = useState(false);
  const [ask, confirmNode] = useConfirm();
  const [page, room] = useRoom(880);
  const photo = usePhotoFinder();
  // One id per new invoice, fixed before the first try, so a retry after a failed save can't file it twice.
  const id = useRef(kind === "quote" ? newQuoteId(Date.now()) : kind === "repeat" ? newRepeatId(Date.now()) : newInvoiceId(Date.now()));
  const names = useMemo(() => stockistNames(records), [records]);
  const owners = ownerChoices(records, form);
  const totals = formTotals(form);
  const code = form.currencyCode;
  const person = form.billTo === "person";
  const editing = !!form.editingId;
  // Tax follows the Sales tax answers (plan step 3): the customer's place sets the rate until the owner types one.
  const shopSettings = usePublicSettings();
  const taxTyped = useRef(!!form.editingId || !!form.taxRate);
  // A stockist with a good resale certificate buys without tax (Sales tax plan, choice E).
  const cert = person ? null : resaleCertificate(stockistRecord(records, form.stockist), todayText());
  const certOk = cert?.state === "valid" || cert?.state === "soon";
  const placeTax = invoiceTaxFor(shopSettings, person ? form.person.country : "", person ? form.person.region : "");
  const taxPlace = certOk ? { ...placeTax, rate: "" } : placeTax;
  useEffect(() => {
    if (!shopSettings || taxTyped.current) return;
    if (form.taxRate === taxPlace.rate) return;
    const next = { ...form, taxRate: taxPlace.rate };
    // Filling the rate in by itself isn't a change the owner made: an untouched new invoice stays unchanged.
    if (JSON.stringify(form) === startText) setStartText(JSON.stringify(next));
    setForm(next);
  }, [shopSettings, taxPlace.rate]);

  // ── How they pay ──
  const owing = kind !== "quote" && form.status !== "paid" && form.status !== "cancelled";
  const linksOn = useInvoiceLinks() && owing;
  // null while asked, and when the answer didn't come: the choice stays, and creating the invoice finds out.
  const [connected, setConnected] = useState<boolean | null>(null);
  useEffect(() => {
    if (!linksOn) return;
    let live = true;
    invoiceCardPayApi.ready().then((r) => { if (live) setConnected(r.ready); }, () => undefined);
    return () => { live = false; };
  }, [linksOn]);
  const cardFits = CARD_CURRENCIES.includes(code);
  const card = linksOn && form.cardPay && connected !== false && cardFits;
  const amount = fmt(totals.total, code);
  const cardLine = connected === false ? <>Connect Stripe first. <a href="#settings/payments">Open Payments</a></>
    : !cardFits ? `Cards can’t be charged in ${code}.`
      : kind === "repeat" ? "Each invoice gets its own link, and marks itself paid."
        : totals.total > 0 ? `Made for exactly ${amount}. The invoice marks itself paid.` : "Made for the exact total. The invoice marks itself paid.";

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

  // ── Unpaid sales ──
  const known = new Set(form.items.map((it) => String(it.ledgerId)));
  const fresh = (ownerBookId: string) => pendingSaleLines(records, { ...form, ownerBookId }).lines.filter((l) => !known.has(String(l.ledgerId)));
  const canBring = !person && kind === "invoice" && !!form.stockist;
  const waiting = useMemo(() => (canBring ? fresh(form.ownerBookId).length : 0), [canBring, records, form.items, form.ownerBookId, form.stockist]);
  const elsewhere = useMemo(() => canBring && !waiting && !editing && owners.some((b) => b.id !== form.ownerBookId && fresh(b.id).length > 0), [canBring, waiting, records, form.items, form.ownerBookId, form.stockist]);
  const bringInSales = () => {
    if (!waiting) { setFilingWrong(true); setNote({ tone: "warn", lines: [w("Their unpaid sales are under another title. Pick it under Filed under, then add them.")] }); return; }
    const kept = form.items.filter((it) => it.description.trim() || it.unitPrice.trim());
    const { skipped } = pendingSaleLines(records, form);
    set({ items: [...kept, ...fresh(form.ownerBookId)] });
    if (skipped) setNote({ tone: "ok", lines: [`${skipped} ${skipped === 1 ? "sale is" : "sales are"} already on another invoice, so left out.`] });
  };

  // ── Saving ──
  const store = person ? null : storeIn(records.states[form.ownerBookId] as Record<string, any>, form.stockist);
  const to = String((person ? form.person.email : store?.email) || "").trim();
  const canEmail = EMAIL.test(to);
  const newOne = !editing && kind !== "repeat";
  const email = newOne && emailIt && canEmail;
  const save = async (as: "draft" | "sent") => {
    if (busy) return;
    const problem = (kind === "quote" ? quoteProblem(invoiceProblem(form, records)) : invoiceProblem(form, records))
      || (kind === "repeat" ? scheduleProblem(form, schedule, todayText()) : null);
    if (problem) { if (/title|issue date/.test(problem)) setFilingWrong(true); setNote({ tone: "error", lines: [problem] }); return; }
    setBusy(true); setNote(null);
    if (kind === "repeat") {
      const r = await saveBook(form.ownerBookId, saveRepeatChange(form, schedule, { books: records.books, id: id.current, now: Date.now() }), editing ? "Repeating invoice saved." : `Repeating invoice set up. The first one is made on ${fmtD(form.date)}.`);
      if (!r.ok) { setNote(r.notice); setBusy(false); return; }
      onSaved(form.ownerBookId, r.state, r.notice);
      return;
    }
    const ctx = { id: id.current, books: records.books, settings, as, email: email && as === "sent" };
    const out = await (kind === "quote" ? createQuote : createInvoice)(form, ctx, { save: saveStep, send: stockistReceiptApi.sendNote });
    if (!out.state) { setNote(out.notice); setBusy(false); return; }
    onSaved(form.ownerBookId, out.state, out.notice, out.open && kind === "invoice" ? out.id : undefined);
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

  const canDelete = editing && form.status !== "paid" && form.status !== "accepted";
  const whoMissing = person ? !form.person.name.trim() : !form.stockist;
  const linesMissing = !form.items.some((it) => it.description.trim());
  const blocked = whoMissing || linesMissing;
  const dirty = JSON.stringify(form) !== startText;
  useTellUnsaved(unsaved, dirty);
  const lineTotal = (it: InvoiceLine) => formTotals({ ...form, items: [it], discountType: "percent", discountValue: "", taxRate: "" }).subtotal;
  const primary = editing ? "Save changes" : kind === "repeat" ? "Set it up" : email ? "Create and email" : `Create ${word}`;
  const send = () => void save(editing && form.status === "draft" ? "draft" : "sent");
  const stop = () => setNote({ tone: "warn", lines: [whoMissing ? (person ? "Enter who it’s for." : "Choose the stockist to bill.") : "Add at least one item."] });

  // ── When it's due ──
  const dueChoices = kind === "quote" ? VALID_CHOICES : DUE_CHOICES;
  const dueIn = daysFrom(form.date, form.dueDate);
  const dueOn = !pickDay && dueChoices.find((n) => n === dueIn);
  const dueWord = kind === "quote" ? "Good for" : "Due in";
  const dueLine = kind === "repeat" ? (form.date ? `Next on ${fmtD(form.date)}` : "Pick the next day")
    : kind === "quote" ? (form.dueDate ? `Good until ${fmtD(form.dueDate)}` : "No end date") : form.dueDate ? `Due ${fmtD(form.dueDate)}` : "No due date";
  const due = (
    <Pick label={kind === "repeat" ? "Payment due" : dueWord} showLabel value={dueOn ? String(dueOn) : "date"}
      onChange={(v) => { if (v === "date") { setPickDay(true); return; } setPickDay(false); set({ dueDate: plusDays(form.date || todayText(), Number(v)) }); }}
      options={[...dueChoices.map((n, i) => ({ value: String(n), label: i ? String(n) : `${n} days`, say: `${n} days` })), ...(kind === "repeat" ? [] : [{ value: "date", label: "Date" }])]} />
  );

  // ── The paper ──
  const [sampleCode, setSampleCode] = useState("");
  useEffect(() => { if (card && !sampleCode) qrPicture(shopProfile.siteUrl || "https://example.com").then(setSampleCode, () => undefined); }, [card]);
  const paper = useMemo(() => {
    const inv = formPayload(form, store, "sent", { books: records.books, id: "preview", now: 0 });
    if (kind === "quote") inv.validUntil = inv.dueDate;
    if (card && totals.total > 0) inv.stripe = { url: cardUrlOf(start) || "https://example.com/pay" };
    return invoicePaperHtml(inv, settings, kind === "repeat" ? "" : todayText(), { quote: kind === "quote", code: sampleCode || undefined }).replace(/<a href="[^"]*"/g, "<a");
  }, [form, store, settings, card, sampleCode, kind]);
  const see = <PaperPreview html={paper} label={`The ${word} as they will see it: ${amount}, ${dueLine}`} />;

  const taxNote = !shopSettings ? undefined : !taxPlace.collecting ? "You don't collect sales tax." : certOk && !form.taxRate ? `Resale certificate ${cert!.number} on file, so no tax.` : cert?.state === "expired" ? "Their resale certificate expired, so tax applies." : taxPlace.place && form.taxRate === taxPlace.rate ? `The ${taxPlace.place} rate.` : undefined;
  const sums = [totals.discount > 0 && `Discount −${fmt(totals.discount, code)}`, totals.tax > 0 && `Tax ${form.taxRate}%: ${fmt(totals.tax, code)}`].filter(Boolean).join(" · ");
  const personField = (key: keyof InvoiceForm["person"], label: string, type = "text") => (
    <FormField label={label}>{(a) => <input {...a} type={type} value={form.person[key]} onChange={(e) => set({ person: { ...form.person, [key]: e.target.value } })} />}</FormField>
  );
  const filed = owners.find((b) => b.id === form.ownerBookId)?.title || "your shop";

  return (
    <>
      <PageHead title={editing ? `Edit ${form.num || word}` : `New ${word}`} back={{ label: DOC_BACK[kind], onClick: onClose }}
        description={form.status === "paid" ? "Paid. Fixing a detail keeps it paid."
          : kind === "repeat" ? "Made for you on a schedule. Each one is a normal invoice."
            : room ? "Fill it in on the left, see what they’ll get on the right." : kind === "quote" ? "Send a price to a stockist or anyone else." : "Bill a stockist or anyone else."} />
      <form ref={page} className="rp-iv" data-room={room ? "" : undefined} onSubmit={(e) => { e.preventDefault(); if (blocked) stop(); else send(); }}>
        <div className="rp-iv-cols">
          <div className="rp-iv-cards">
            <Card title="Who it’s for" side={!editing && <Pick label="Bill" value={form.billTo} onChange={(m) => pickWho(m as InvoiceForm["billTo"], m === "store" ? form.stockist || names[0] || "" : "")}
              options={[{ value: "store", label: "A stockist" }, { value: "person", label: "Someone else" }]} />}>
              {person && <FormRow>
                <FormField label="Name" required empty={!form.person.name.trim()}>{(a) => <input {...a} value={form.person.name} onChange={(e) => set({ person: { ...form.person, name: e.target.value } })} />}</FormField>
                {personField("email", "Email", "email")}
              </FormRow>}
              {person && <FormMore line label="Add their address" say="Add their address" openWhen={!!(form.person.address || form.person.city || form.person.postal)} now={[form.person.region, form.person.country].filter(Boolean).join(", ")}>
                {personField("address", "Address")}
                <FormRow>{personField("city", "City")}{personField("region", US_SHOP ? "State or region" : "Province or region")}</FormRow>
                <FormRow>{personField("postal", US_SHOP ? "ZIP code" : "Postal code")}{personField("country", "Country")}</FormRow>
              </FormMore>}
              <div className="rp-iv-who">
                {!person && (editing ? <FormReadOnly label="Stockist" value={form.stockist} />
                  : <FormField label="Stockist" required empty={!form.stockist}>
                    {(a) => <span className="rp-iv-stockist">{form.stockist && <Initials name={form.stockist} size={32} />}<select {...a} data-pic={form.stockist ? "" : undefined} value={form.stockist} onChange={(e) => pickWho("store", e.target.value)}>
                      {!names.length && <option value="">No stockists yet</option>}
                      {names.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select><ChevronDown size={18} aria-hidden /></span>}
                  </FormField>)}
                {due}
              </div>
              {!dueOn && kind !== "repeat" && <FormField label={kind === "quote" ? "Valid until" : "Due"}>{(a) => <input {...a} type="date" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />}</FormField>}
              {kind === "repeat" && <>
                <FormChoice label="How often" value={schedule.every} onChange={(v) => setSchedule((s) => ({ ...s, every: v as Every }))} options={EVERY_CHOICES} />
                <FormRow>
                  <FormField label={editing ? "Next invoice on" : "First invoice on"}>{(a) => <input {...a} type="date" value={form.date} onChange={(e) => set({ date: e.target.value, dueDate: plusDays(e.target.value, dueIn ?? 30) })} />}</FormField>
                  <FormField label="Last invoice on" hint="Optional. Leave blank to keep going.">{(a) => <input {...a} type="date" value={schedule.endDate} onChange={(e) => setSchedule((s) => ({ ...s, endDate: e.target.value }))} />}</FormField>
                </FormRow>
              </>}
              <FormMore line label="Change" say={kind === "repeat" ? "Change where it is filed" : "Change the number, date or filing"} openWhen={filingWrong}
                now={kind === "repeat" ? w(`Filed under ${filed}`) : `${form.num || Word}, dated ${fmtD(form.date)}`}>
                {kind !== "repeat" && <FormRow>
                  <FormField label={`${Word} number`}>{(a) => <input {...a} value={form.num} onChange={(e) => set({ num: e.target.value })} style={{ fontFamily: "var(--rp-font-mono)" }} />}</FormField>
                  <FormField label={kind === "quote" ? "Date" : "Issued"}>{(a) => <input {...a} type="date" value={form.date} onChange={(e) => set({ date: e.target.value, ...(dueOn ? { dueDate: plusDays(e.target.value, dueOn) } : {}) })} />}</FormField>
                </FormRow>}
                <FormField label={w("Filed under")} hint={w("The book whose records keep this invoice.")}>
                  {(a) => <select {...a} value={form.ownerBookId} disabled={editing} onChange={(e) => set({ ownerBookId: e.target.value, currencyCode: currencyFor(records, e.target.value) })}>
                    {owners.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
                  </select>}
                </FormField>
              </FormMore>
            </Card>

            <Card title="What they’re paying for">
              <div className="rp-iv-lines" role="group" aria-label="Items" data-off={showSums ? "" : undefined}>
                <div className="rp-iv-lines-head" aria-hidden><span>Item</span><span>Qty</span><span>Price</span>{showSums && <span>Off %</span>}<span>Total</span><span /></div>
                {form.items.map((it, i) => {
                  const title = records.books.find((b) => b.id === it.bookId && it.ledgerId != null)?.title || it.description;
                  return (
                    <div key={i} className="rp-iv-line" data-missing={i === 0 && linesMissing ? "" : undefined}>
                      <span className="rp-iv-item" data-tone={it.description.trim() ? TONES[i % TONES.length] : undefined}><Photo src={photo({ id: it.bookId, title })} name={it.description.trim() ? title : ""} size={32} />
                        <input aria-label={`Item ${i + 1}`} placeholder="What is it?" value={it.description} onChange={(e) => setLine(i, { description: e.target.value })} /></span>
                      <label><span aria-hidden>Qty</span><input aria-label={`Item ${i + 1} quantity`} inputMode="decimal" placeholder="0" value={it.qty} onChange={(e) => setLine(i, { qty: e.target.value })} /></label>
                      <label><span aria-hidden>Price</span><input aria-label={`Item ${i + 1} price`} inputMode="decimal" placeholder="0.00" value={it.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value })} /></label>
                      {showSums && <label><span aria-hidden>Off %</span><input aria-label={`Item ${i + 1} discount percent`} inputMode="decimal" placeholder="0" value={it.discountPct} onChange={(e) => setLine(i, { discountPct: e.target.value })} /></label>}
                      <b>{fmt(lineTotal(it), code)}</b>
                      <IconButton label={`Remove item ${i + 1}`} type="button" disabled={form.items.length === 1} onClick={() => set({ items: form.items.filter((_, j) => j !== i) })}>×</IconButton>
                    </div>
                  );
                })}
              </div>
              <div className="rp-iv-pills">
                <button type="button" className="rp-fk-pill" onClick={() => set({ items: [...form.items, blankLine()] })}>+ Add an item</button>
                {(waiting > 0 || elsewhere) && <button type="button" className="rp-fk-pill" onClick={bringInSales}>{waiting ? `Add ${waiting} unpaid ${waiting === 1 ? "sale" : "sales"}` : "Add unpaid sales"}</button>}
                {!showSums && <button type="button" className="rp-fk-pill" onClick={() => setShowSums(true)}>Discount or tax</button>}
                {!showSums && (sums || certOk) && <span className="rp-iv-sums">{sums || taxNote}</span>}
              </div>
              {showSums && <div className="rp-iv-discount">
                <FormField label={`Off the whole ${kind === "quote" ? "quote" : "invoice"}`}>
                  {(a) => <span className="rp-iv-off"><input {...a} inputMode="decimal" placeholder="0" value={form.discountValue} onChange={(e) => set({ discountValue: e.target.value })} />
                    <Pick label="Take off" value={form.discountType} onChange={(v) => set({ discountType: v as InvoiceForm["discountType"] })} options={[{ value: "percent", label: "%", say: "Percent" }, { value: "flat", label: code, say: "Amount" }]} /></span>}
                </FormField>
                <FormField label="Tax" suffix="%" hint={taxNote}>{(a) => <input {...a} inputMode="decimal" placeholder="0" value={form.taxRate} onChange={(e) => { taxTyped.current = true; set({ taxRate: e.target.value }); }} />}</FormField>
              </div>}
            </Card>

            {owing && <Card title="How they pay">
              {linksOn && <Way lit icon={<CreditCard size={20} />} title="Card, with a Stripe pay link" line={cardLine} on={card} off={connected === false || !cardFits} onChange={(on) => set({ cardPay: on })} />}
              <Way icon={<Landmark size={20} />} title={US_SHOP ? "Bank transfer or another link" : "e-Transfer, bank or another link"} line="Add an email, bank details or a link of your own." on={ownOpen} onChange={(on) => { setOwnOpen(on); if (!on) set({ paymentLink: "" }); }}>
                {ownOpen && <FormField label="What they should use" hint={settings.bank ? "Your bank details from Invoice details are on it already." : `An email for ${BANK_TRANSFER}, a link, or how to pay in your own words.`}>{(a) => <input {...a} autoFocus={!start.paymentLink} value={form.paymentLink} onChange={(e) => set({ paymentLink: e.target.value })} />}</FormField>}
              </Way>
            </Card>}

            <Card>
              {newOne && <Way icon={<Mail size={20} />} title="Email it when I create it" on={email} off={!canEmail} onChange={setEmailIt}
                line={canEmail ? `To ${to}${card ? ", with a Pay button" : ""}.` : to ? "That email address isn’t complete." : person ? "Add their email above first." : `${form.stockist || "This stockist"} has no email saved.`} />}
              {kind === "repeat" && <Way icon={<Mail size={20} />} title="Email each one for me" on={schedule.autoEmail} onChange={(on) => setSchedule((s) => ({ ...s, autoEmail: on }))}
                line={!schedule.autoEmail ? "Each one waits as a draft for you to send." : to ? `To ${to}${card ? ", with a Pay button" : ""}.` : "Add their email first."} />}
              <FormMore line label="Add a note or change the terms" openWhen={!!form.notes.trim()} now={form.terms.trim() ? `Terms: ${form.terms.trim().replace(/\.$/, "")}` : "No terms"}>
                <FormField label="Note">{(a) => <textarea {...a} rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />}</FormField>
                <FormField label="Terms">{(a) => <input {...a} value={form.terms} onChange={(e) => set({ terms: e.target.value })} />}</FormField>
              </FormMore>
              {!room && <button type="button" className="rp-fk-pill rp-iv-see" onClick={() => setLooking(true)}>See what they’ll get</button>}
              {canDelete && <button type="button" className="rp-fk-pill" data-tone="danger" style={{ alignSelf: "flex-start" }} onClick={remove} disabled={busy}>Delete {word}</button>}
            </Card>
          </div>
          {room && <aside className="rp-iv-look" aria-label="What they’ll get"><h2>What they’ll get</h2>{see}</aside>}
        </div>
        {note && <Note notice={note} />}
        <StatusBar status={{ tone: "good", text: "" }} lead={<><strong>{amount}</strong><span>{editing && dirty ? "Unsaved changes" : dueLine}</span></>}
          primaryLabel={primary} busy={busy} busyLabel={email ? "Sending…" : undefined} blocked={blocked} onBlocked={stop}
          onPrimary={send} onCancel={onClose} cancelLabel={editing ? "Discard" : "Cancel"}
          secondary={newOne ? { label: "Save as draft", onClick: () => void save("draft"), blocked, onBlocked: stop } : undefined} />
      </form>
      {looking && <Dialog open size="lg" title="What they’ll get" onClose={() => setLooking(false)}>{see}</Dialog>}
      {confirmNode}
    </>
  );
}
