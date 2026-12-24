// The ledger's per-line controls for a business expense: change its category, edit it, attach a receipt, or remove it
// after a confirm.
import { useState } from "react";

import { ConfirmDialog, Dialog, GhostButton, PrimaryButton, SecondaryButton, SelectField, TextField } from "../riso/components";
import { baseCurrencyOf, checkExpense, EXPENSE_CATEGORIES, EXPENSE_CURRENCIES, type ExpenseErrors } from "./taxExpense";
import { changeCategory, editExpense, expenseToForm, receiptsOf, removeExpense } from "./taxLedger";
import { taxRatesApi } from "./taxRates";
import { AttachReceiptButton, defaultUpload, useLineSave, type Upload } from "./lineSave";
import type { SaveNote } from "./saveTaxCenter";

type Row = Record<string, any>;
type Line = { itemId?: unknown; desc?: string; cat?: string; receipt?: unknown; receiptFiles?: unknown; receiptExempt?: boolean };

export function LedgerLineActions({ line, taxCenter, onSaved, onNote, upload = defaultUpload }: {
  line: Line; onSaved: (taxCenter: Row) => void; onNote: (note: SaveNote) => void;
  /** The Tax centre on screen: the Edit window starts from the expense as saved. */ taxCenter?: Row | null;
  /** Uploads one receipt file and returns its address (tests pass a fake). */ upload?: Upload;
}) {
  const { busy, run, attach } = useLineSave(onSaved, onNote);
  const receipts = receiptsOf(line);
  const [asking, setAsking] = useState(false);
  const cats = EXPENSE_CATEGORIES.includes(line.cat || "") || !line.cat ? EXPENSE_CATEGORIES : [line.cat!, ...EXPENSE_CATEGORIES];

  return (
    <div className="rp-money-line-actions">
      <SelectField label={`Category for ${line.desc || "this expense"}`} hideLabel value={line.cat || ""} disabled={busy}
        onChange={(e) => { const cat = e.target.value; void run((tc) => changeCategory(tc, line.itemId, cat), `Moved to ${cat}.`); }}>
        {!line.cat && <option value="">Pick a category</option>}
        {cats.map((c) => <option key={c} value={c}>{c}</option>)}
      </SelectField>
      {receipts.length > 0
        ? <a className="rp-money-receipt" href={receipts[0]} target="_blank" rel="noopener noreferrer">{receipts.length > 1 ? `Receipts (${receipts.length})` : "Receipt"}</a>
        : !line.receiptExempt && <AttachReceiptButton desc={line.desc} busy={busy} onFile={(f) => void attach(line.itemId, f, upload)} />}
      {taxCenter && <EditExpense line={line} taxCenter={taxCenter} busy={busy} run={run} />}
      <GhostButton size="sm" disabled={busy} onClick={() => setAsking(true)}>Remove</GhostButton>
      <ConfirmDialog open={asking} title="Remove this expense?" confirmLabel="Remove expense"
        message={`“${line.desc || "This expense"}” comes out of your ledger and your totals.`}
        onCancel={() => setAsking(false)}
        onConfirm={() => { setAsking(false); void run((tc) => removeExpense(tc, line.itemId), "Expense removed."); }} />
    </div>
  );
}

/** "Edit": the old Edit expense window. */
function EditExpense({ line, taxCenter, busy, run }: { line: Line; taxCenter: Row; busy: boolean; run: Run }) {
  const [open, setOpen] = useState(false);
  const row = (Array.isArray(taxCenter.businessExpenses) ? taxCenter.businessExpenses : []).find((e: Row) => String(e.id) === String(line.itemId));
  if (!row) return null;
  return (
    <>
      <GhostButton size="sm" disabled={busy} onClick={() => setOpen(true)}>Edit</GhostButton>
      {open && <EditExpenseDialog row={row} taxCenter={taxCenter} run={run} onClose={() => setOpen(false)} />}
    </>
  );
}

type Run = (mutate: (tc: Row | null) => Row, done: string) => Promise<void>;
/** One expense's details. A new amount, currency or date is valued again at the rate for its date. */
export function EditExpenseDialog({ row, taxCenter, run, onClose, askTax }: { row: Row; taxCenter: Row; run: Run; onClose: () => void;
  /** The shop gets the sales tax on its costs back, so the tax on this one can be typed in. */ askTax?: boolean }) {
  const [form, setForm] = useState(() => expenseToForm(row));
  const [errors, setErrors] = useState<ExpenseErrors>({});
  const [saving, setSaving] = useState(false);
  const base = baseCurrencyOf(taxCenter);
  const currencies = [...new Set([base, ...EXPENSE_CURRENCIES, form.currency])];
  const cats = EXPENSE_CATEGORIES.includes(form.cat) ? EXPENSE_CATEGORIES : [form.cat, ...EXPENSE_CATEGORIES];
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  async function save() {
    if (saving) return;
    const checked = checkExpense({ ...form, cat: EXPENSE_CATEGORIES.includes(form.cat) ? form.cat : "Other" });
    if (!checked.ok) { setErrors(checked.errors); return; }
    const amount = Number(form.amount);
    setSaving(true);
    const rates = form.currency === base ? null : await taxRatesApi.expenseRatesFor([{ currency: form.currency, date: form.date }], taxCenter);
    const rate = form.currency === base ? 1 : rates?.[`${form.currency.toUpperCase()}@${form.date}`] || 0;
    setSaving(false); onClose();
    await run((tc) => editExpense(tc, row.id, form, amount, rate), "Expense updated.");
  }

  return (
    <Dialog open onClose={onClose} title="Edit expense"
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton busy={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save changes"}</PrimaryButton></>}>
      <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <TextField label="What was it for?" value={form.desc} error={errors.desc} onChange={(e) => set({ desc: e.target.value })} />
        <div className="rp-money-form-row">
          <SelectField label="Tax category" value={form.cat} onChange={(e) => set({ cat: e.target.value })}>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </SelectField>
          <TextField label="Date" type="date" value={form.date} error={errors.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
        <div className="rp-money-form-row">
          <SelectField label="Currency" value={form.currency} onChange={(e) => set({ currency: e.target.value })}>
            {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
          </SelectField>
          <TextField label="Amount" type="number" inputMode="decimal" min={0} step="0.01" value={form.amount} error={errors.amount} onChange={(e) => set({ amount: e.target.value })} />
        </div>
        {askTax && <TextField label="Sales tax on it (optional)" hint="Part of the amount above. You get it back." type="number" inputMode="decimal" min={0} step="0.01" value={form.taxPaid} error={errors.taxPaid} onChange={(e) => set({ taxPaid: e.target.value })} />}
        <TextField label="Shop or company (optional)" value={form.vendor} onChange={(e) => set({ vendor: e.target.value })} />
        <TextField label="Trip or project (optional)" value={form.trip} onChange={(e) => set({ trip: e.target.value })} />
        <TextField label="Reference (optional)" value={form.ref} onChange={(e) => set({ ref: e.target.value })} />
        {form.currency !== base && <p className="rp-money-note">Paid in {form.currency}. It is counted in {base} at the rate for its date.</p>}
      </form>
    </Dialog>
  );
}
