// Tax centre › Trips and events: the period's trips with their spend, and the old stockroom's trip tools: create a trip,
// open one (its details, spend by category, expenses and budget), edit or rename it, delete it, download its spreadsheet.
import { fmtD } from "@stockroom/money.js";
import { MapPin } from "lucide-react";
import { useState } from "react";
import { downloadCsv } from "@stockroom/download.js";

import { ConfirmDialog, DataTable, Dialog, EmptyState, GhostButton, PrimaryButton, SecondaryButton, SectionCard, TextArea, TextField } from "../riso/components";
import { PicName, RowPic } from "../riso/board";
import { dialogMark } from "../riso/dialogMark";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { DEFAULT_SHOP_NAME } from "../../../shared/shopIdentity";
import { shopProfile } from "../../../lib/shopProfile";
import { tripReportHtml } from "./tripReport";
import { distanceText, tripDrives } from "./mileage";
import { deleteTrip, findTrip, saveTrip, tripCsv, tripExpenseCount, tripProblem, tripToForm, type TripForm } from "./taxTrips";

type Row = Record<string, any>;
export type TripRow = { name: string; total: number; count: number; minDate?: string; maxDate?: string; deductible?: number; items?: Row[]; categories?: Record<string, number> };
const todayText = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** `look="row"`: in the side panel of Expenses and receipts, which has the title and is too narrow for a table. */
export function TripsCard({ trips, taxCenter, money, baseCurrency, onSaved, look = "card" }: {
  look?: "card" | "row"; trips: TripRow[]; taxCenter: Row | null; money: (n: number) => string; baseCurrency: string; onSaved?: (taxCenter: Row) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ name: string | null; form: TripForm } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [note, setNote] = useState<SaveNote | null>(null);
  const [busy, setBusy] = useState(false);
  const budgets = (taxCenter?.tripBudgets || {}) as Record<string, number>;
  const anyBudget = trips.some((t) => budgets[t.name] > 0);
  const shown = open ? trips.find((t) => t.name === open) : null;
  const problem = editing ? tripProblem(taxCenter, editing.name, editing.form) : "";

  async function run(mutate: (tc: Row | null) => Row, done: string) {
    if (busy || !onSaved) return;
    setBusy(true); setNote({ tone: "busy", text: "Saving…" });
    const r = await saveTaxCenter(mutate, done);
    if (r.ok && r.taxCenter) onSaved(r.taxCenter);
    setNote(r.note); setBusy(false);
  }
  function submit() {
    if (!editing || problem) return;
    const { name, form } = editing;
    setEditing(null);
    const moved = name && name !== form.name.trim() ? tripExpenseCount(taxCenter, name) : 0;
    const id = Date.now();
    void run((tc) => saveTrip(tc, name, form, todayText(), id).taxCenter,
      name ? `Trip updated${moved ? `, ${moved} ${moved === 1 ? "expense" : "expenses"} moved` : ""}.` : `Trip "${form.name.trim()}" created. Pick it when you log an expense.`);
  }
  const setForm = (patch: Partial<TripForm>) => setEditing((e) => (e ? { ...e, form: { ...e.form, ...patch } } : e));
  const rec = shown ? findTrip(taxCenter, shown.name) : null;
  const shownDrives = shown ? tripDrives(taxCenter, shown.name, baseCurrency) : null;
  function printTrip(t: TripRow) {
    // The window opens in the click itself: one opened after a wait is blocked as a pop-up.
    const win = window.open("", "_blank", "width=900,height=1000");
    if (!win) { setNote({ tone: "error", text: "Your browser blocked the report window. Allow pop-ups for this site and try again." }); return; }
    win.document.write(tripReportHtml({
      name: t.name, items: t.items || [], total: t.total, deductible: t.deductible, categories: t.categories || {},
      record: findTrip(taxCenter, t.name), budget: budgets[t.name], baseCurrency, drives: tripDrives(taxCenter, t.name, baseCurrency).drives,
      pressName: shopProfile.name || DEFAULT_SHOP_NAME, printedOn: new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }),
    }));
    win.document.close(); win.focus();
    setTimeout(() => { try { win.print(); } catch { /* the window was closed */ } }, 600);
  }

  const dates = (t: TripRow) => (t.minDate && t.maxDate ? (t.minDate === t.maxDate ? fmtD(t.minDate) : `${fmtD(t.minDate)} to ${fmtD(t.maxDate)}`) : "");
  const add = onSaved ? <SecondaryButton size="sm" onClick={() => setEditing({ name: null, form: tripToForm(taxCenter, null) })}>New trip</SecondaryButton> : undefined;
  const said = note && <p className={look === "row" ? "rp-sr-save" : "rp-sr-save rp-money-pad"} data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>;
  const windows = (
    <>
      {shown && (
        <Dialog open onClose={() => setOpen(null)} title={shown.name} mark={dialogMark("trip")} size="lg"
          description={[rec?.destination, rec?.startDate || rec?.endDate ? [rec?.startDate, rec?.endDate].filter(Boolean).join(" to ") : "", rec?.purpose].filter(Boolean).join(" · ") || undefined}
          footerStart={onSaved ? <GhostButton onClick={() => { setOpen(null); setDeleting(shown.name); }}>Delete trip</GhostButton> : undefined}
          footer={<>
            <SecondaryButton onClick={() => printTrip(shown)}>Print report</SecondaryButton>
            <SecondaryButton onClick={() => { const f = tripCsv(shown.name, shown.items || [], baseCurrency); downloadCsv(f.text, f.name); }}>Download spreadsheet</SecondaryButton>
            {onSaved && <PrimaryButton onClick={() => { setOpen(null); setEditing({ name: shown.name, form: tripToForm(taxCenter, shown.name) }); }}>Edit trip</PrimaryButton>}
          </>}>
          <p>{shown.count} {shown.count === 1 ? "expense" : "expenses"}, {money(shown.total)} spent{budgets[shown.name] > 0 ? ` of a ${money(budgets[shown.name])} budget` : ""}.</p>
          {rec?.notes && <p className="rp-money-note">{rec.notes}</p>}
          {shownDrives && shownDrives.drives.length > 0 && (
            <DataTable stackOnPhone caption={`Drives, ${money(shownDrives.deduction)} deduction`} rowKey={(d) => String(d.id)} rows={shownDrives.drives}
              columns={[
                { key: "d", header: "Date", render: (d) => fmtD(d.date) },
                { key: "r", header: "Route", lead: true, render: (d) => `${d.from ? `${d.from} to ${d.to}` : d.to}${d.roundTrip ? " and back" : ""}` },
                { key: "k", header: "Distance", phone: "sub", numeric: true, render: (d) => distanceText(d.total, d.unit) },
                { key: "x", header: "Deduction", numeric: true, render: (d) => (d.rate ? money(d.deduction) : "-") },
              ]} />
          )}
          <DataTable stackOnPhone caption="Spent by category" rowKey={(c) => c[0]} rows={Object.entries(shown.categories || {})}
            columns={[{ key: "c", header: "Category", lead: true, render: (c) => c[0] }, { key: "a", header: "Spent", numeric: true, render: (c) => money(c[1]) }]} />
          <DataTable stackOnPhone caption="Expenses" rowKey={(e) => String(e.id)} rows={[...(shown.items || [])].sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))}
            empty={<EmptyState inline title="No expenses on this trip yet" description="Pick this trip when you log an expense." />}
            columns={[
              { key: "d", header: "Date", render: (e) => fmtD(e.date) },
              { key: "w", header: "What", lead: true, render: (e) => e.desc },
              { key: "c", header: "Category", render: (e) => e.cat },
              { key: "o", header: "Paid", numeric: true, render: (e) => `${Number(e.origAmount || 0).toFixed(2)} ${e.origCurrency || ""}` },
              { key: "b", header: baseCurrency, numeric: true, render: (e) => money(Number(e.baseAmount) || 0) },
            ]} />
        </Dialog>
      )}

      {editing && (
        <Dialog open onClose={() => setEditing(null)} title={editing.name ? "Edit trip" : "New trip"}
          footer={<><SecondaryButton onClick={() => setEditing(null)}>Cancel</SecondaryButton><PrimaryButton disabled={!!problem} onClick={submit}>{editing.name ? "Save changes" : "Create trip"}</PrimaryButton></>}>
          <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <TextField label="Name" placeholder="e.g. Spring craft fair" value={editing.form.name} error={editing.form.name.trim() ? problem || undefined : undefined} onChange={(e) => setForm({ name: e.target.value })} />
            <TextField label="Where (optional)" value={editing.form.destination} onChange={(e) => setForm({ destination: e.target.value })} />
            <div className="rp-money-form-row">
              <TextField label="From (optional)" type="date" value={editing.form.startDate} onChange={(e) => setForm({ startDate: e.target.value })} />
              <TextField label="To (optional)" type="date" value={editing.form.endDate} onChange={(e) => setForm({ endDate: e.target.value })} />
            </div>
            <TextField label="Why (optional)" placeholder="e.g. Selling at the fair, meeting printers" value={editing.form.purpose} onChange={(e) => setForm({ purpose: e.target.value })} />
            <TextField label={`Budget in ${baseCurrency} (optional)`} type="number" inputMode="decimal" min={0} step="0.01" value={editing.form.budget} onChange={(e) => setForm({ budget: e.target.value })} />
            <TextArea label="Notes (optional)" rows={3} value={editing.form.notes} onChange={(e) => setForm({ notes: e.target.value })} />
          </form>
        </Dialog>
      )}

      <ConfirmDialog open={deleting != null} title="Delete this trip?" confirmLabel="Delete trip"
        message={deleting ? (tripExpenseCount(taxCenter, deleting) ? `"${deleting}" goes. Its ${tripExpenseCount(taxCenter, deleting)} expenses stay in your ledger without a trip.` : `"${deleting}" goes.`) : ""}
        onCancel={() => setDeleting(null)}
        onConfirm={() => { const name = deleting!; setDeleting(null); void run((tc) => deleteTrip(tc, name), `Trip "${name}" deleted.`); }} />
    </>
  );

  if (look === "row") return (
    <>
      {trips.length === 0 ? <EmptyState inline title="No trips in this period" description="Add a fair or a trip, then pick it when you log a cost." action={add} /> : <>
        {add && <div className="rp-ex-lead" data-side="">{add}</div>}
        <ul className="rp-ex-list">{trips.map((t) => (
          <li key={t.name} className="rp-ex-row" data-side="">
            <RowPic icon={MapPin} tone="lilac" />
            <div className="rp-ex-what"><b><button type="button" className="rp-sr-open" onClick={() => setOpen(t.name)}>{t.name}</button></b><small>{[dates(t), `${t.count} ${t.count === 1 ? "cost" : "costs"}`].filter(Boolean).join(", ")}</small></div>
            <div className="rp-ex-sum"><b>{money(t.total)}</b>{budgets[t.name] > 0 && <small>of {money(budgets[t.name])}</small>}</div>
          </li>
        ))}</ul>
      </>}
      {said}
      {windows}
    </>
  );

  return (
    <SectionCard title="Trips and events" flush
      actions={add}>
      <DataTable stackOnPhone caption="Trips" rowKey={(t) => t.name} rows={trips}
        empty={<EmptyState inline title="No trips in this period" />}
        columns={[
          { key: "t", header: "Trip", lead: true, render: (t) => <PicName pic={<RowPic icon={MapPin} tone="lilac" />}><button type="button" className="rp-sr-open" onClick={() => setOpen(t.name)}>{t.name}</button></PicName> },
          { key: "d", header: "Dates", render: (t) => dates(t) || "-" },
          { key: "n", header: "Expenses", phone: "hide", numeric: true, render: (t) => t.count },
          { key: "s", header: "Spent", phone: "end", numeric: true, render: (t) => money(t.total) },
          ...(anyBudget ? [{ key: "b", header: "Budget", numeric: true, render: (t: TripRow) => (budgets[t.name] > 0 ? money(budgets[t.name]) : "-") }] : []),
          { key: "x", header: "Deductible", numeric: true, render: (t) => money(t.deductible ?? t.total) },
        ]} />
      {said}
      {windows}
    </SectionCard>
  );
}
