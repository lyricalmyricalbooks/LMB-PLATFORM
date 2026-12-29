// Tax centre › Log a business expense. One save at a time, the result always shown (WRITING.md). A same-day, same-words,
// same-amount expense asks for a second tap before it is added again.
import { useTellUnsaved, type Unsaved } from "../helper/replaceForm";
import { useEffect, useRef, useState } from "react";

import { fmt } from "@stockroom/money.js";
import { shopDayLabel } from "../discountDescribe";
import { Checkbox, GhostButton, PrimaryButton, SecondaryButton, SectionCard, SelectField, StatusBadge, TextField } from "../riso/components";
import { FormField, FormPage, FormRow, FormSection, StatusBar, SummaryRail, formStatus } from "../riso/FormKit";
import { categoryFromRules } from "./taxRules";
import { usePublicSettings } from "./shopSettingsHook";
import { addBusinessExpense, baseCurrencyOf, blankExpense, checkExpense, EXPENSE_CATEGORIES, EXPENSE_CURRENCIES, isDuplicate, tripChoices, type ExpenseErrors, type ExpenseForm } from "./taxExpense";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import { taxRatesApi } from "./taxRates";
import { readReceipt, receiptPatch } from "./receiptRead";
import { useAiWriter } from "../shopHelper";
import { attachReceipt } from "./taxLedger";
import { uploadReceipt } from "./receiptUpload";
import { formFromReceipt, receiptInboxApi, senderName, type ReceiptInboxApi, type WaitingReceipt } from "./receiptInboxApi";
import { AmountInput } from "../riso/AmountInput";

type Row = Record<string, any>;
type Note = { tone: "ok" | "warn" | "error" | "busy"; text: string };
/** "Expenses · Nov": the month the expense is filed under. */
const landsIn = (date: string) => { const m = /^\d{4}-(\d{2})-\d{2}$/.exec(date || ""); return m ? `Expenses · ${new Date(Date.UTC(2000, Number(m[1]) - 1, 15)).toLocaleString("en-US", { month: "short", timeZone: "UTC" })}` : "Expenses"; };
const todayText = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** `prefill`: a pending note being confirmed. Saving logs the expense and clears the note in the same save. */
export type Prefill = { noteId: string | number; form: ExpenseForm };

/**
 * `page`: the v4 New expense page (form kit: sections on the left, the amount in a rail, one status bar). Without it,
 * the card the Tax centre shows.
 */
/** From this much, a cost may be something kept for years, so the page asks. */
const BIG_FROM = 500;

export function LogExpenseCard({ unsaved, taxCenter, onSaved, prefill, onPrefillDone, page, onCancel, photoFile, emailReceipt, filled, inbox = receiptInboxApi, upload = uploadReceipt }: { unsaved?: Unsaved; taxCenter: Row | null; onSaved: (taxCenter: Row) => void; prefill?: Prefill | null; onPrefillDone?: () => void; page?: boolean; onCancel?: () => void;
  /** A receipt photo dropped on Bookkeeping › Receipts: read it as soon as the form opens. */ photoFile?: File | null;
  /** Filled in by the helper: the owner checks it and logs it. */ filled?: Partial<ExpenseForm> | null;
  /** An emailed receipt being checked (receipts by email): the form starts with what was read; adding it keeps the
   *  email's file as the receipt and clears the email. */
  emailReceipt?: WaitingReceipt | null; inbox?: Pick<ReceiptInboxApi, "file" | "done">; upload?: (file: File) => Promise<string> }) {
  const base = baseCurrencyOf(taxCenter);
  // A Canadian shop that collects GST/HST gets most of the tax on its costs back (Sales tax plan step 4).
  const shopSettings = usePublicSettings();
  const claims = shopSettings?.taxes?.setup?.country === "CA" && shopSettings?.taxes?.setup?.registered === true;
  const quick = claims && shopSettings?.taxes?.setup?.method === "quick";
  const taxHint = quick ? "Optional. Under the Quick Method it comes back only on big purchases." : "Optional. The GST/HST on the receipt, so you get it back.";
  // Quick Method: one tick says it's a big purchase kept for years, the only costs whose tax comes back.
  const bigBox = () => (quick ? Number(form.taxPaid) > 0 : Number(form.amount) >= BIG_FROM || form.capital)
    ? <Checkbox label="Big purchase I'll keep for years (equipment, a computer)" checked={form.capital === true} onChange={(e) => set({ capital: e.target.checked })} />
    : null;
  const [form, setForm] = useState<ExpenseForm>(() => ({ ...blankExpense(base, todayText()), ...filled, ...(filled?.currency && !EXPENSE_CURRENCIES.includes(filled.currency) ? { currency: base } : {}) }));
  const [errors, setErrors] = useState<ExpenseErrors>({});
  const [note, setNote] = useState<Note | null>(filled ? { tone: "ok", text: "Filled in for you. Check it, then log it." } : null);
  const [busy, setBusy] = useState(false);
  const [dupAsked, setDupAsked] = useState(false);
  // One id per expense being typed, so a second tap or a retry cannot add it twice.
  const id = useRef(Date.now() + Math.floor(Math.random() * 1000));
  // A category picked by hand is never replaced by a sorting rule.
  const catTouched = useRef(!!filled?.cat);
  const [ruled, setRuled] = useState<string | null>(null);
  const [typed, setTyped] = useState(false);
  const set = (patch: Partial<ExpenseForm>) => {
    setTyped(true);
    setForm((f) => {
      const next = { ...f, ...patch };
      if (patch.cat !== undefined) { catTouched.current = true; setRuled(null); }
      else if (patch.desc !== undefined && !catTouched.current) {
        const hit = categoryFromRules(taxCenter, patch.desc, EXPENSE_CATEGORIES);
        if (hit) { next.cat = hit; setRuled(hit); } else setRuled(null);
      }
      return next;
    });
    setDupAsked(false);
  };
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!prefill) return;
    setForm(prefill.form); setErrors({}); setDupAsked(false); catTouched.current = true; setRuled(null);
    setNote({ tone: "ok", text: "Confirm the details and log it. The pending note clears itself once saved." });
    id.current = Date.now() + Math.floor(Math.random() * 1000);
    cardRef.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }, [prefill]);
  const photo = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const aiOn = useAiWriter();
  async function readPhoto(file: File | undefined) {
    if (!file) return;
    setReading(true);
    setNote({ tone: "busy", text: "Reading the receipt…" });
    try {
      const facts = await readReceipt(file);
      const patch = receiptPatch(facts, currencies);
      if (!Object.keys(patch).length) { setNote({ tone: "warn", text: "Nothing on that photo could be read. Try a sharper, closer photo." }); return; }
      set(patch);
      setNote({ tone: "ok", text: `Filled in from the receipt${facts.tax ? ` (tax shown: ${facts.tax})` : ""}. Check it, then log it.` });
    } catch (error: any) {
      setNote({ tone: "error", text: error?.message || "The receipt couldn't be read. Type it in instead." });
    } finally { setReading(false); if (photo.current) photo.current.value = ""; }
  }
  // The file itself is kept as the cost's receipt; the reading only fills in the form, where the shop has that help on.
  const [kept, setKept] = useState<File | null>(photoFile || null);
  const take = (file: File | undefined) => { if (!file) return; setKept(file); setNote(null); if (aiOn && file.type.startsWith("image/")) void readPhoto(file); };
  const readOnce = useRef<File | null>(null);
  useEffect(() => {
    if (!photoFile) return;
    setKept(photoFile);
    if (aiOn && photoFile.type.startsWith("image/") && readOnce.current !== photoFile) { readOnce.current = photoFile; void readPhoto(photoFile); }
  }, [photoFile, aiOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useTellUnsaved(unsaved, typed || !!kept);
  const trips = tripChoices(taxCenter);
  const currencies = [...new Set([base, ...EXPENSE_CURRENCIES])];
  useEffect(() => {
    if (!emailReceipt) return;
    const read = formFromReceipt(emailReceipt, base, currencies, todayText());
    const hit = categoryFromRules(taxCenter, read.desc, EXPENSE_CATEGORIES);
    setForm(hit ? { ...read, cat: hit } : read); setErrors({}); setDupAsked(false); catTouched.current = false; setRuled(hit || null);
    setNote({ tone: "ok", text: `Read from the email from ${senderName(emailReceipt.from) || "your forward"}${emailReceipt.facts?.tax ? ` (tax shown: ${emailReceipt.facts.tax})` : ""}. Check it, then add it.` });
    id.current = Date.now() + Math.floor(Math.random() * 1000);
  }, [emailReceipt]);

  async function submit() {
    if (busy) return;
    const checked = checkExpense(form);
    if (!checked.ok) { setErrors(checked.errors); return; }
    setErrors({});
    if (!dupAsked && isDuplicate(taxCenter, form, checked.amount)) {
      setDupAsked(true);
      setNote({ tone: "warn", text: "A cost with the same date, words and amount is already logged. Tap Log cost again to add it anyway." });
      return;
    }
    setBusy(true);
    // An emailed receipt's file is kept first, so the expense is never added without it.
    let receiptUrl = "";
    if (emailReceipt) {
      setNote({ tone: "busy", text: "Keeping the receipt…" });
      try { receiptUrl = await upload(await inbox.file(emailReceipt.id)); }
      catch (error: any) {
        setBusy(false);
        setNote({ tone: "error", text: /photo or a PDF|15 MB|no longer waiting|Sign in again/.test(error?.message || "") ? error.message : "The receipt's file couldn't be kept, so nothing was added. Try again in a minute." });
        return;
      }
    }
    if (!emailReceipt && kept) {
      setNote({ tone: "busy", text: "Keeping the receipt…" });
      try { receiptUrl = await upload(kept); }
      catch (error: any) {
        setBusy(false);
        setNote({ tone: "error", text: /photo or a PDF|15 MB/.test(error?.message || "") ? error.message : "The receipt didn't upload, so nothing was added. Try again in a minute, or take the receipt off first." });
        return;
      }
    }
    setNote({ tone: "busy", text: "Saving…" });
    try {
      // The rate for the expense's own date, looked up before the save (none found: saved as missing, filled in later).
      const rates = form.currency === base ? undefined : await taxRatesApi.expenseRatesFor([{ currency: form.currency, date: form.date }], taxCenter as Row | null);
      const result = await stockroomWriteApi.updateSetting("taxCenter", (current) => {
        const added = addBusinessExpense(current as Row | null, form, checked.amount, id.current, new Date(), prefill?.noteId, rates);
        return receiptUrl ? attachReceipt(added, id.current, receiptUrl) : added;
      });
      if (result.status === "saved" || result.status === "unchanged") {
        // The email is cleared only now. If that fails it stays in the list, and adding it again asks first (same day, words, amount).
        if (emailReceipt) await inbox.done(emailReceipt.id).catch(() => null);
        onSaved((result.value as Row) || {});
        const d = describeResult(result);
        setNote({ tone: d.tone, text: d.tone === "ok" && !result.merged ? `Logged: ${form.desc.trim()}.` : d.text });
        setForm(blankExpense(base, todayText())); setKept(null);
        catTouched.current = false; setRuled(null);
        if (prefill) onPrefillDone?.();
        id.current = Date.now() + Math.floor(Math.random() * 1000);
        setDupAsked(false);
      } else setNote({ tone: "error", text: describeResult(result).text });
    } catch (error) {
      console.error("Tax centre save failed", error);
      setNote({ tone: "error", text: "That didn't save. Nothing was changed." });
    } finally { setBusy(false); }
  }

  if (page) {
    const missing = [form.desc.trim(), String(form.amount).trim()].filter((v) => !v).length;
    const amount = Number(form.amount) || 0;
    return (
      <form ref={cardRef as any} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <FormPage rail={
          <SummaryRail art="receipt" tone="apricot" title="This entry" value={fmt(amount, form.currency)} sub="goes out"
            rows={[{ label: "Category", value: form.cat }, { label: "Date", value: shopDayLabel(form.date) || "—" }, ...(form.trip ? [{ label: "Trip", value: form.trip }] : []), ...(Number(form.taxPaid) > 0 ? [{ label: "Tax back", value: fmt(Number(form.taxPaid), form.currency) }] : []), { label: "Lands in", value: landsIn(form.date) }]}
            note={form.currency !== base ? `Counted in ${base} at the rate for its date.` : undefined} />
        }>
          <FormSection title="What for" description="A few words you’ll recognise later.">
            <FormField label="What was it for?" required empty={!form.desc.trim()} hint={errors.desc}>
              {(a) => <input {...a} placeholder="e.g. Packing tape" value={form.desc} onChange={(e) => set({ desc: e.target.value })} />}
            </FormField>
            <FormField label="Shop or company" hint="Optional. Who you paid.">
              {(a) => <input {...a} value={form.vendor || ""} onChange={(e) => set({ vendor: e.target.value })} />}
            </FormField>
            <FormRow>
              <FormField label="Tax category" hint={errors.cat || (ruled ? "Filed here by one of your sorting rules." : undefined)}>
                {(a) => <select {...a} value={form.cat} onChange={(e) => set({ cat: e.target.value })}>{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>}
              </FormField>
              <FormField label="Date" hint={errors.date}>
                {(a) => <input {...a} type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />}
              </FormField>
            </FormRow>
            <FormField label="Trip or project" hint="Optional. Groups the costs of one trip or fair.">
              {(a) => <input {...a} list="rp-money-trips" value={form.trip} onChange={(e) => set({ trip: e.target.value })} />}
            </FormField>
            <datalist id="rp-money-trips">{trips.map((t) => <option key={t.name} value={t.name} />)}</datalist>
          </FormSection>
          <FormSection title="Type and payment" description="Puts it in the right place in your accounts.">
            <FormRow>
              <FormField label="Amount" required empty={!String(form.amount).trim()} hint={errors.amount}>
                {(a) => <AmountInput {...a} type="number" inputMode="decimal" min={0} step="0.01" placeholder="0.00" value={form.amount} onChange={(e) => set({ amount: e.target.value })} />}
              </FormField>
              <FormField label="Currency">
                {(a) => <select {...a} value={form.currency} onChange={(e) => set({ currency: e.target.value })}>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select>}
              </FormField>
            </FormRow>
            {claims ? (
              <FormRow>
                <FormField label="Sales tax on it" hint={errors.taxPaid || taxHint}>
                  {(a) => <AmountInput {...a} type="number" inputMode="decimal" min={0} step="0.01" placeholder="0.00" value={form.taxPaid || ""} onChange={(e) => set({ taxPaid: e.target.value })} />}
                </FormField>
                <FormField label="Reference" hint="Optional. The invoice or receipt number.">
                  {(a) => <input {...a} value={form.ref} onChange={(e) => set({ ref: e.target.value })} />}
                </FormField>
              </FormRow>
            ) : (
              <FormField label="Reference" hint="Optional. The invoice or receipt number.">
                {(a) => <input {...a} value={form.ref} onChange={(e) => set({ ref: e.target.value })} />}
              </FormField>
            )}
            {bigBox()}
          </FormSection>
          {emailReceipt ? (
            <FormSection title="Receipt" description="From your email.">
              <p className="rp-money-note">{emailReceipt.hasFile ? `${emailReceipt.fileName || "The attached file"} is kept as the receipt when you add this.` : "The email itself is kept as a PDF receipt when you add this."}</p>
              {emailReceipt.snippet && <p className="rp-money-note">“{emailReceipt.snippet}…”</p>}
            </FormSection>
          ) : <FormSection title="Receipt" description={aiOn ? "A photo of it fills in the details for you, and is kept with the cost." : "A photo or a PDF, kept with the cost."}>
            {kept && <p className="rp-lx-kept"><span>{kept.name || "Your receipt"}</span><GhostButton size="sm" type="button" onClick={() => setKept(null)}>Take off</GhostButton></p>}
            {!kept && <button type="button" className="rp-fk-drop" onClick={() => photo.current?.click()} disabled={reading}>Add the receipt</button>}
            <input ref={photo} type="file" accept="image/*,application/pdf" aria-label="Receipt" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
          </FormSection>}
        </FormPage>
        {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
        <StatusBar status={formStatus({ missing, create: true, verb: "log" })} primaryLabel="Log cost" busy={busy}
          blocked={missing > 0} onBlocked={() => setNote({ tone: "warn", text: "Fill in the highlighted fields." })}
          onPrimary={() => void submit()} onCancel={onCancel} />
      </form>
    );
  }
  return (
    <SectionCard title="Log a cost" description="Anything the press paid for. It joins the ledger and the totals.">
      <div ref={cardRef} />
      <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        {aiOn && <div className="rp-money-actions">
          <SecondaryButton type="button" busy={reading} onClick={() => photo.current?.click()}>{reading ? "Reading…" : "Read a receipt photo"}</SecondaryButton>
          <input ref={photo} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void readPhoto(e.target.files?.[0])} />
        </div>}
        <TextField label="What was it for?" placeholder="e.g. Packing tape" value={form.desc} error={errors.desc} onChange={(e) => set({ desc: e.target.value })} />
        <div className="rp-money-form-row">
          <SelectField label="Tax category" hint={ruled ? "Filed here by one of your sorting rules." : undefined} value={form.cat} error={errors.cat} onChange={(e) => set({ cat: e.target.value })}>
            {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </SelectField>
          <TextField label="Date" type="date" value={form.date} error={errors.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
        <div className="rp-money-form-row">
          <SelectField label="Currency" value={form.currency} onChange={(e) => set({ currency: e.target.value })}>
            {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
          </SelectField>
          <TextField label="Amount" type="number" inputMode="decimal" min={0} step="0.01" placeholder="0.00" value={form.amount} error={errors.amount} onChange={(e) => set({ amount: e.target.value })} />
        </div>
        {claims && <TextField label="Sales tax on it (optional)" hint={quick ? "Under the Quick Method it comes back only on big purchases." : "The GST/HST on the receipt, so you get it back."} type="number" inputMode="decimal" min={0} step="0.01" placeholder="0.00" value={form.taxPaid || ""} error={errors.taxPaid} onChange={(e) => set({ taxPaid: e.target.value })} />}
        {bigBox()}
        <TextField label="Trip or project (optional)" hint="Groups the costs of one trip or fair." list="rp-money-trips" value={form.trip} onChange={(e) => set({ trip: e.target.value })} />
        <datalist id="rp-money-trips">{trips.map((t) => <option key={t.name} value={t.name} />)}</datalist>
        {trips.length > 0 && (
          <div className="rp-money-chips" role="group" aria-label="Recent trips">
            {trips.slice(0, 6).map((t) => (
              <SecondaryButton key={t.name} size="sm" type="button" aria-pressed={form.trip === t.name} onClick={() => set({ trip: form.trip === t.name ? "" : t.name })}>{t.name} <StatusBadge glyph={false}>{t.count}</StatusBadge></SecondaryButton>
            ))}
          </div>
        )}
        <TextField label="Reference (optional)" placeholder="Invoice or receipt number" value={form.ref} onChange={(e) => set({ ref: e.target.value })} />
        {form.currency !== base && <p className="rp-money-note">Paid in {form.currency}. It is counted in {base} at the rate for its date.</p>}
        <div className="rp-money-actions">
          <PrimaryButton type="submit" busy={busy}>{busy ? "Saving…" : "Log cost"}</PrimaryButton>
          {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
        </div>
      </form>
    </SectionCard>
  );
}
