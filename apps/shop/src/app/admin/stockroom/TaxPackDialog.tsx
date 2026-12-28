// Tax & Bookkeeping › Reports › Get the tax pack (round two, 24 December 2026): the whole year in one zip, with what still
// needs a look before it goes (receipts missing, the tax on in-person sales). The files are taxPack.ts.
import { BookOpenText, ChartColumn, FileArchive, ReceiptText } from "lucide-react";
import { useState } from "react";
import { inPersonTaxOf, suggestedTaxBookName, TAX_BOOK_NAMES } from "@stockroom/bookkeeping-days.js";

import { RowPic } from "../riso/board";
import { Checkbox, Dialog, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { US_SHOP } from "../moneySign";
import { CheckLine } from "./MoneyOverview";
import { inPersonTaxHint, inPersonTaxNow, withInPersonTax } from "./inPersonTax";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";

type Row = Record<string, any>;

export function TaxPackDialog({ year, taxCenter, settings, missing, ready, running, onTaxCenter, onReceipts, onDownload, onClose }: {
  year: string; taxCenter: Row | null; settings: Row | null; /** Costs with no receipt kept. */ missing: number; /** Orders are in, so the sales tax is right. */ ready: boolean; /** The year isn't over. */ running: boolean;
  onTaxCenter?: (tc: Row) => void; onReceipts?: () => void; onDownload: (say: (text: string) => void) => Promise<SaveNote>; onClose: () => void;
}) {
  const own = (taxCenter?.settings?.inPersonTax || {}) as Row, savedForm = { rate: String(own.rate ?? ""), bookName: String(own.bookName || ""), included: own.included !== false };
  const { from, tax } = inPersonTaxNow(settings, taxCenter);
  const [form, setForm] = useState(savedForm), [editing, setEditing] = useState(false), [note, setNote] = useState<SaveNote | null>(null), [busy, setBusy] = useState(false);
  const bad = form.rate.trim() !== "" && !inPersonTaxOf(form);
  const set = (patch: Partial<typeof form>) => { setForm((f) => ({ ...f, ...patch })); setNote(null); };
  const say = note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>;

  async function save() {
    if (busy || bad || !onTaxCenter) return;
    setBusy(true); setNote({ tone: "busy", text: "Saving…" });
    const r = await saveTaxCenter((tc) => withInPersonTax(tc, form), "Tax on in-person sales saved.");
    if (r.ok && r.taxCenter) onTaxCenter(r.taxCenter);
    setNote(r.note); setBusy(false);
    if (r.ok) setEditing(false);
  }
  async function download() {
    setBusy(true); setNote({ tone: "busy", text: "Putting your tax pack together…" });
    setNote(await onDownload((text) => setNote({ tone: "busy", text }))); setBusy(false);
  }

  if (editing) return (
    <Dialog open onClose={busy ? () => {} : () => setEditing(false)} title="Tax on in-person sales" mark={{ icon: <ReceiptText size={20} />, tone: "mint" }} description="For sales at fairs, at the till and to stores."
      footer={<><SecondaryButton onClick={() => { setEditing(false); setNote(null); }} disabled={busy}>Back</SecondaryButton><PrimaryButton busy={busy} disabled={bad} onClick={() => void save()}>Save</PrimaryButton></>}>
      <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="rp-money-form-row">
          <TextField label="Rate (%)" inputMode="decimal" max={100} placeholder="e.g. 13" value={form.rate} error={bad ? "Enter a number from 0 to 100." : undefined} onChange={(e) => set({ rate: e.target.value })} />
          <TextField label="Its name in your accounts" list="rp-money-tax-names" placeholder={form.rate.trim() === "" ? (US_SHOP ? "Sales tax NY, Sales tax CA…" : "GST, HST ON, PST BC…") : suggestedTaxBookName({ country: "Canada", rate: form.rate })} value={form.bookName} onChange={(e) => set({ bookName: e.target.value })} />
          <datalist id="rp-money-tax-names">{TAX_BOOK_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
        </div>
        <Checkbox label="My prices already include it" checked={form.included} onChange={(e) => set({ included: e.target.checked })} />
        <p className="rp-money-note">{inPersonTaxHint(form)}</p>
        {note?.tone !== "busy" && say}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
  return (
    <Dialog open onClose={busy ? () => {} : onClose} title={`Your ${year} tax pack`} mark={{ icon: <FileArchive size={20} />, tone: "mint" }} description="Everything about the year in one zip, to keep or to send."
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Close</SecondaryButton><PrimaryButton busy={busy} onClick={() => void download()}>Download</PrimaryButton></>}>
      <div className="rp-rep-pack">
        <ul className="rp-rep-in">
          <li><RowPic icon={ChartColumn} tone="mint" /><div><b>The year’s reports</b><small>Profit and loss, what you own and owe, costs by category</small></div></li>
          <li><RowPic icon={BookOpenText} tone="sky" /><div><b>Every sale and cost</b><small>The full ledger, sales tax and what makers earned</small></div></li>
          <li><RowPic icon={ReceiptText} tone="apricot" /><div><b>Your receipts</b><small>Each one named by its date, cost and amount</small></div></li>
        </ul>
        <ul className="rp-ov-checks">
          {running && <CheckLine ok={false} text={`${year} isn’t over, so this is the year so far`} />}
          <CheckLine ok={!missing} text={missing ? `${missing} ${missing === 1 ? "cost has" : "costs have"} no receipt` : "No receipts missing"} action={missing && onReceipts ? <SecondaryButton size="sm" onClick={onReceipts}>Add them</SecondaryButton> : undefined} />
          {!ready && <CheckLine ok={false} text="Website orders haven’t loaded, so sales tax would be empty" />}
          <CheckLine ok text={tax ? `In-person sales: ${tax.name} ${tax.rate}%, ${tax.included ? "in the prices" : "on top"}${from?.fromAnswers ? ", from your Sales tax answers" : ""}` : "In-person sales: no tax in them"}
            action={onTaxCenter ? <SecondaryButton size="sm" onClick={() => { setForm(savedForm); setNote(null); setEditing(true); }}>Change</SecondaryButton> : undefined} />
        </ul>
        {say}
      </div>
    </Dialog>
  );
}
