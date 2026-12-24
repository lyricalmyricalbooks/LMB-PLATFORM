// Tax & Bookkeeping › Reports › Stock at year end: "Write down or dispose", the first stockroom's own form (stockValue.ts). A
// valuation is saved in the Tax centre only; a disposal is saved there first, then the units leave the product's stock
// (WRITING.md).
import { useState } from "react";

import { Dialog, PrimaryButton, SecondaryButton, SelectField, Tabs, TextField } from "../riso/components";
import { Chips } from "../riso/popup";
import { fmt } from "@stockroom/money.js";
import { Package } from "lucide-react";
import { SHOP_CURRENCY } from "../moneySign";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { adjustable, adjustmentPreview, buildAdjustment, withAdjustment, withDisposal, type AdjustmentForm, type AdjustmentMode, type StockValueItem } from "./stockValue";

type Row = Record<string, any>;
const amount = (n: number) => fmt(n, SHOP_CURRENCY);
const REASONS: Record<AdjustmentMode, string[]> = { valuation: ["Out of date or hard to sell", "Slightly damaged", "Being discontinued"], disposal: ["Damaged or faulty", "Lost or stolen", "Given away", "Thrown out"] };
const REASON = { valuation: "Out of date or hard to sell", disposal: "Damaged or faulty" } as const;

/** `items`: only what is unsold and has an exchange rate. `onDone` closes the window and says how it went. */
export function StockAdjustDialog({ items, books, taxCenter, today, onTaxCenter, onState, onDone, onClose }: {
  items: StockValueItem[]; books: Row[]; taxCenter: Row | null; today: string; onTaxCenter: (tc: Row) => void; onState?: (bookId: string, state: Row) => void; onDone: (note: SaveNote) => void; onClose: () => void;
}) {
  const [mode, setMode] = useState<AdjustmentMode>("valuation");
  const [form, setForm] = useState<AdjustmentForm>({ bookId: items[0].id, qty: "1", nrv: "", date: today, reason: REASON.valuation, evidence: "", notes: "" });
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const expenses = (Array.isArray(taxCenter?.businessExpenses) ? taxCenter!.businessExpenses : []) as Row[];
  const item = items.find((i) => i.id === form.bookId) || items[0];
  const set = (patch: Partial<AdjustmentForm>) => { setForm((f) => ({ ...f, ...patch })); setError(""); };

  async function submit() {
    if (busy) return;
    const built = buildAdjustment(item, mode, form, expenses, `iva_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    if ("error" in built) { setError(built.error === "Evidence is required" ? "Say what proof you keep." : built.error); return; }
    setBusy(true); setError("");
    const r = await saveTaxCenter((tc) => withAdjustment(tc, built.record, mode), "Lower value saved. Stock unchanged.");
    if (!r.ok || !r.taxCenter) { setError(r.note.text); setBusy(false); return; }
    onTaxCenter(r.taxCenter);
    if (mode === "valuation") { onDone(r.note); return; }
    const book = books.find((b) => b.id === item.id)!;
    const saved = await stockroomWriteApi.saveBookState(item.id, (st) => withDisposal(st as Row, book, built.record, form) as typeof st);
    if (saved.status === "saved" || saved.status === "unchanged") {
      onState?.(item.id, saved.state as Row);
      onDone({ tone: "ok", text: `${form.qty} written off and taken out of stock.` });
    } else onDone({ tone: "error", text: `The write-off is saved for your taxes, but the stock count didn't change: ${describeResult(saved).text}` });
  }

  return (
    <Dialog open onClose={busy ? () => {} : onClose} title="Write down or dispose" mark={{ icon: <Package size={20} />, tone: "sky" }} description="For stock that is worth less than it cost, or is gone."
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton><PrimaryButton busy={busy} onClick={() => void submit()}>{mode === "valuation" ? "Save the lower value" : "Take out of stock"}</PrimaryButton></>}>
      <Tabs label="Kind of adjustment" value={mode} onChange={(m) => { setMode(m); set({ reason: REASON[m] }); }}
        tabs={[{ id: "valuation", label: "Worth less now" }, { id: "disposal", label: "Gone for good" }]} />
      <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <SelectField label="Product" value={form.bookId} onChange={(e) => set({ bookId: e.target.value, qty: "1" })}>
          {items.map((i) => <option key={i.id} value={i.id}>{i.title} · {i.totalUnsold} left</option>)}
        </SelectField>
        <div className="rp-money-form-row">
          <TextField label="How many" type="number" min={1} max={adjustable(item, mode)} step={1} value={form.qty} hint={`Up to ${adjustable(item, mode)}. Each cost ${fmt(item.unitCost, item.currency)}.`} onChange={(e) => set({ qty: e.target.value })} />
          <TextField label="Date" type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
        {mode === "valuation" && <TextField label={`What one would sell for now (${item.currency})`} type="number" min={0} step="0.01" value={form.nrv} onChange={(e) => set({ nrv: e.target.value })} />}
        <Chips label="Reason" options={REASONS[mode].map((r) => ({ value: r, label: r }))} value={REASONS[mode].includes(form.reason) ? form.reason : null} onChange={(reason) => set({ reason })} />
        <TextField label="Or in your words" value={form.reason} onChange={(e) => set({ reason: e.target.value })} />
        <TextField label="Proof you keep" placeholder="Photos, a clearance price, a note" value={form.evidence} onChange={(e) => set({ evidence: e.target.value })} />
        <TextField label="Notes (optional)" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        <p className="rp-money-note">
          {mode === "valuation" ? "Taken off for this year's taxes" : "Cost taken off"}: {amount(adjustmentPreview(item, mode, form, expenses))}.{" "}
          {mode === "valuation" ? `Your stock stays at ${item.totalUnsold}, and no money moves.` : `${form.qty || 0} of your own leave the stock for good.`}
        </p>
        {error && <p className="rp-sr-save" data-tone="error" role="alert">{error}</p>}
      </form>
    </Dialog>
  );
}
