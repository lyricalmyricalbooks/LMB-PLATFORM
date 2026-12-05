// Tax centre › Tax-season export: the old stockroom's file for the bookkeeper (taxSeason.ts), with its one setting,
// "Tax on in-person sales" (a rate, its name in the books and whether prices include it), saved in the Tax centre's
// settings (`settings.inPersonTax`) the way the old app saved it.
import { US_SHOP } from "../moneySign";
import { useEffect, useState } from "react";
import { adminApi } from "../api";
import { inPersonTaxFrom } from "./invoiceTax";
import { downloadCsv } from "@stockroom/download.js";
import { inPersonTaxOf, suggestedTaxBookName, TAX_BOOK_NAMES } from "@stockroom/bookkeeping-days.js";

import { Checkbox, Dialog, PrimaryButton, SecondaryButton, SectionCard, TextField } from "../riso/components";
import "./taxTop.css";
import { DEFAULT_SHOP_NAME } from "../../../shared/shopIdentity";
import { shopProfile } from "../../../lib/shopProfile";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { taxSeasonExport, type TaxSeasonInput } from "./taxSeason";

type Row = Record<string, any>;
const todayText = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** The Tax centre with the in-person tax setting saved (or taken off when the rate is blank). */
export function withInPersonTax(tc: Row | null, form: { rate: string; bookName: string; included: boolean }): Row {
  const cur: Row = tc && typeof tc === "object" ? tc : {};
  const { inPersonTax: _old, ...settings } = (cur.settings || {}) as Row;
  const rate = form.rate.trim();
  if (rate === "") return { ...cur, settings };
  return { ...cur, settings: { ...settings, inPersonTax: { rate, bookName: form.bookName.replace(/\s+/g, " ").trim().slice(0, 40), included: form.included } } };
}

export function inPersonTaxHint(form: { rate: string; bookName: string; included: boolean }): string {
  const tax = inPersonTaxOf(form);
  if (form.rate.trim() === "") return "No rate: in-person sales are shown as sales before tax.";
  return tax ? `In-person sales show ${tax.name} at ${tax.rate}%, ${tax.included ? "taken out of" : "added to"} the prices.` : "Enter the rate as a number from 0 to 100, e.g. 13.";
}

/**
 * The tax-season file (mockup, 5 December 2026): how ready the year is (receipts kept of those needed), Build file and
 * Fix missing receipts, and the one setting (tax on in-person sales) in a small window, so the card stays short.
 */
export function TaxSeasonCard({ input, year, onSaved, receipts, onFixReceipts }: {
  input: TaxSeasonInput; year: string; onSaved?: (taxCenter: Row) => void;
  /** The year's receipts: how many expenses need one, and how many of those are still missing. */
  receipts?: { counted: number; missing: number };
  /** Opens Bookkeeping › Receipts on the missing ones. */ onFixReceipts?: () => void;
}) {
  const saved = (input.taxCenter?.settings?.inPersonTax || {}) as Row;
  const savedForm = { rate: String(saved.rate ?? ""), bookName: String(saved.bookName || ""), included: saved.included !== false };
  const [form, setForm] = useState(savedForm);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState<SaveNote | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => { setForm((f) => ({ ...f, ...patch })); setNote(null); };
  const bad = form.rate.trim() !== "" && !inPersonTaxOf(form);
  // With no rate of its own saved, the Sales tax answers give one: the shop's own place, inside the prices (plan step 3).
  const [shopSettings, setShopSettings] = useState<any>(null);
  useEffect(() => {
    let live = true;
    Promise.resolve(adminApi.getPublicSettings?.()).then((s) => { if (live) setShopSettings(s || {}); }).catch(() => {});
    return () => { live = false; };
  }, []);
  const effective = inPersonTaxFrom(shopSettings, saved);
  const tax = effective ? inPersonTaxOf(effective) : null;
  const exportInput: TaxSeasonInput = effective?.fromAnswers ? { ...input, taxCenter: withInPersonTax(input.taxCenter, effective) } : effective ? input : { ...input, taxCenter: withInPersonTax(input.taxCenter, { rate: "", bookName: "", included: true }) };

  async function save() {
    if (busy || bad || !onSaved) return;
    setBusy(true); setNote({ tone: "busy", text: "Saving…" });
    const r = await saveTaxCenter((tc) => withInPersonTax(tc, form), "Tax on in-person sales saved.");
    if (r.ok && r.taxCenter) onSaved(r.taxCenter);
    setNote(r.note); setBusy(false);
    if (r.ok) setEditing(false);
  }

  function download() {
    const file = taxSeasonExport(exportInput, year, { pressName: shopProfile.name || DEFAULT_SHOP_NAME, today: todayText() });
    downloadCsv(file.text, file.name);
    const warn = [
      file.waiting ? `${file.waiting} ${file.waiting === 1 ? "expense is" : "expenses are"} still waiting for an exchange rate, so the totals are not final.` : "",
      file.unconverted.length ? `No exchange rate for ${file.unconverted.map((u) => `${u.title} (${u.cur})`).join(", ")}: shown unconverted.` : "",
    ].filter(Boolean).join(" ");
    setNote(warn ? { tone: "warn", text: `Downloaded. ${warn}` } : { tone: "ok", text: "Downloaded." });
  }

  const missing = receipts?.missing ?? 0;
  const ready = receipts ? (receipts.counted ? Math.round(((receipts.counted - missing) / receipts.counted) * 100) : 100) : null;
  const yearWords = year === "all" ? "all years" : year;
  return (
    <SectionCard title={`Tax-season file · ${yearWords}`} collapsible={false}>
      <div className="rp-tax-season">
        <p className="rp-money-note">Year report, ledger and every expense, in one file.</p>
        {ready !== null && (
          <>
            <div className="rp-tax-bar" role="progressbar" aria-label="Receipts kept" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ready}><span style={{ width: `${ready}%` }} /></div>
            <p className="rp-tax-season-foot">{missing ? `${ready}% ready · ${missing} ${missing === 1 ? "receipt" : "receipts"} missing` : receipts!.counted ? "Ready · every receipt kept" : "Ready · no receipts needed yet"}</p>
          </>
        )}
        {onSaved && (
          <p className="rp-tax-season-setting">
            <span>Tax on in-person sales:</span>
            <strong>{tax ? `${tax.name} ${tax.rate}%, ${tax.included ? "in the prices" : "added to the prices"}${effective?.fromAnswers ? " (from your Sales tax answers)" : ""}` : "none"}</strong>
            <button type="button" className="rp-er-link" onClick={() => { setForm(savedForm); setNote(null); setEditing(true); }}>Change</button>
          </p>
        )}
        <div className="rp-money-actions">
          <PrimaryButton onClick={download}>Build file</PrimaryButton>
          {missing > 0 && onFixReceipts && <SecondaryButton onClick={onFixReceipts}>Fix missing receipts</SecondaryButton>}
        </div>
        {note && !editing && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
      </div>
      <Dialog open={editing} onClose={busy ? () => {} : () => setEditing(false)} title="Tax on in-person sales"
        description="Used for fair, till and stockist sales in the tax-season file."
        footer={<><SecondaryButton onClick={() => setEditing(false)} disabled={busy}>Cancel</SecondaryButton><PrimaryButton busy={busy} disabled={bad} onClick={() => void save()}>Save tax setting</PrimaryButton></>}>
        <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="rp-money-form-row">
            <TextField label="Tax on in-person sales (%)" inputMode="decimal" placeholder="e.g. 13" value={form.rate} error={bad ? "Enter a number from 0 to 100." : undefined} onChange={(e) => set({ rate: e.target.value })} />
            <TextField label="Its name in your accounts" list="rp-money-tax-names" placeholder={form.rate.trim() === "" ? (US_SHOP ? "Sales tax NY, Sales tax CA…" : "GST, HST ON, PST BC…") : suggestedTaxBookName({ country: "Canada", rate: form.rate })} value={form.bookName} onChange={(e) => set({ bookName: e.target.value })} />
            <datalist id="rp-money-tax-names">{TAX_BOOK_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
          </div>
          <Checkbox label="My prices already include it" checked={form.included} onChange={(e) => set({ included: e.target.checked })} />
          <p className="rp-money-note">{inPersonTaxHint(form)}</p>
          {note && note.tone !== "busy" && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
          <button type="submit" hidden />
        </form>
      </Dialog>
    </SectionCard>
  );
}
