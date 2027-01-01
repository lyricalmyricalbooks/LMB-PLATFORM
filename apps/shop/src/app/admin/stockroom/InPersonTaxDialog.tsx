// "Tax on in-person sales": the rate, its name in the accounts and whether the prices have it in them. Opened from the sales
// tax return and from Reports' tax pack; saved in the Tax centre (inPersonTax.ts). Left blank, the Sales tax answers decide.
import { ReceiptText } from "lucide-react";
import { useState } from "react";
import { inPersonTaxOf, suggestedTaxBookName, TAX_BOOK_NAMES } from "@stockroom/bookkeeping-days.js";

import { Checkbox, Dialog, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { US_SHOP } from "../moneySign";
import { inPersonTaxHint, withInPersonTax } from "./inPersonTax";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";

type Row = Record<string, any>;

export function InPersonTaxDialog({ taxCenter, onTaxCenter, onClose, closeLabel = "Cancel" }: {
  taxCenter: Row | null; onTaxCenter: (tc: Row) => void; /** With what was said once it is saved. */ onClose: (said?: SaveNote) => void; closeLabel?: string;
}) {
  const own = (taxCenter?.settings?.inPersonTax || {}) as Row;
  const [form, setForm] = useState({ rate: String(own.rate ?? ""), bookName: String(own.bookName || ""), included: own.included !== false });
  const [note, setNote] = useState<SaveNote | null>(null), [busy, setBusy] = useState(false);
  const bad = form.rate.trim() !== "" && !inPersonTaxOf(form);
  const set = (patch: Partial<typeof form>) => { setForm((f) => ({ ...f, ...patch })); setNote(null); };

  async function save() {
    if (busy || bad) return;
    setBusy(true); setNote({ tone: "busy", text: "Saving…" });
    const r = await saveTaxCenter((tc) => withInPersonTax(tc, form), "Tax on in-person sales saved.");
    if (r.ok && r.taxCenter) onTaxCenter(r.taxCenter);
    setNote(r.note); setBusy(false);
    if (r.ok) onClose(r.note);
  }

  return (
    <Dialog open onClose={busy ? () => {} : () => onClose()} title="Tax on in-person sales" mark={{ icon: <ReceiptText size={20} />, tone: "mint" }} description="For sales at the till and at fairs."
      footer={<><SecondaryButton onClick={() => onClose()} disabled={busy}>{closeLabel}</SecondaryButton><PrimaryButton busy={busy} disabled={bad} onClick={() => void save()}>Save</PrimaryButton></>}>
      <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="rp-money-form-row">
          <TextField label="Rate (%)" inputMode="decimal" max={100} placeholder="e.g. 13" value={form.rate} error={bad ? "Enter a number from 0 to 100." : undefined} onChange={(e) => set({ rate: e.target.value })} />
          <TextField label="Its name in your accounts" list="rp-money-tax-names" placeholder={form.rate.trim() === "" ? (US_SHOP ? "Sales tax NY, Sales tax CA…" : "GST, HST ON, PST BC…") : suggestedTaxBookName({ country: "Canada", rate: form.rate })} value={form.bookName} onChange={(e) => set({ bookName: e.target.value })} />
          <datalist id="rp-money-tax-names">{TAX_BOOK_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
        </div>
        <Checkbox label="My prices already include it" checked={form.included} onChange={(e) => set({ included: e.target.checked })} />
        <p className="rp-money-note">{inPersonTaxHint(form)}</p>
        {note && note.tone !== "busy" && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
