// Edit in a table (products round two, step 6): the rules are in tableEdit.ts. Changed cells are marked, one Save bar
// saves them all, and Undo puts back the last save the same way.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { writeTableEdits } from "./tableSave";
import { MONEY_SIGN } from "./moneySign";
import {
  cellKey, cellValue, realEdits, tableProblems, tableRows, undoEdits,
  type TableEdits, type TableField, type TableRow,
} from "./tableEdit";
import { useTakenDown } from "./takenDownApi";
import { AmountInput } from "./riso/AmountInput";

const HEADS: { field: TableField; label: string; num?: boolean }[] = [
  { field: "price", label: "Price", num: true },
  { field: "salePrice", label: "Sale price", num: true },
  { field: "stock", label: "Stock", num: true },
  { field: "status", label: "Status" },
  { field: "category", label: "Category" },
  { field: "weight", label: "Weight", num: true },
];

export function ProductTable({ books, categories, linked, onSaved, onDirty }: {
  books: any[];
  categories: string[];
  linked?: (bookId: string, variantId: string | null) => boolean;
  /** Reload the products after a save. */
  onSaved: () => Promise<void>;
  onDirty?: (dirty: boolean) => void;
}) {
  const takenDown = useTakenDown();
  const rows = useMemo(() => tableRows(books, { linked, categories, takenDown }), [books, linked, categories, takenDown]);
  const [edits, setEdits] = useState<TableEdits>({});
  const [saving, setSaving] = useState(false);
  const [undo, setUndo] = useState<{ edits: TableEdits; count: number } | null>(null);
  const real = useMemo(() => realEdits(rows, edits), [rows, edits]);
  const problems = useMemo(() => tableProblems(rows, edits), [rows, edits]);
  const count = Object.keys(real).length;
  const problemCount = Object.keys(problems).length;
  useEffect(() => { onDirty?.(count > 0); }, [count > 0]);
  useEffect(() => {
    if (!count) return;
    const stay = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [count > 0]);

  const write = (forRows: TableRow[], changes: TableEdits) => writeTableEdits(books, forRows, changes);

  const save = async () => {
    if (!count || problemCount) return;
    setSaving(true);
    try {
      const back = undoEdits(rows, edits);
      const failed = await write(rows, edits);
      await onSaved();
      const kept = Object.fromEntries(failed.map((k) => [k, real[k]]));
      setEdits(kept);
      const done = count - failed.length;
      setUndo(done ? { edits: Object.fromEntries(Object.entries(back).filter(([k]) => !failed.includes(k))), count: done } : null);
      if (failed.length) toast.error(`${done ? `Saved ${done}. ` : ""}Couldn't save ${failed.length}: a sale may have changed the stock, or the connection dropped. They're still marked; try again.`);
      else toast.success(`Saved ${done} change${done === 1 ? "" : "s"}.`);
    } finally { setSaving(false); }
  };

  const undoLast = async () => {
    if (!undo) return;
    setSaving(true);
    try {
      const failed = await write(rows, undo.edits);
      await onSaved();
      setUndo(null);
      if (failed.length) toast.error(`Put back ${undo.count - failed.length}. Couldn't put back ${failed.length}: it changed since.`);
      else toast.success("Put back as it was.");
    } finally { setSaving(false); }
  };

  const setCell = (row: TableRow, field: TableField, value: string) => {
    setUndo(null);
    setEdits((e) => ({ ...e, [cellKey(row.key, field)]: value }));
  };

  const cell = (row: TableRow, field: TableField, num?: boolean) => {
    const c = row.cells[field];
    if (!c) return <td key={field} className={num ? "pt-num" : undefined} />;
    const key = cellKey(row.key, field);
    const label = `${HEADS.find((h) => h.field === field)!.label} of ${row.title}${row.edition ? `, ${row.edition}` : ""}`;
    if (!c.editable) return <td key={field} className={num ? "pt-num" : undefined}><span className="pt-note">{c.note}</span></td>;
    const value = cellValue(row, field, edits);
    const changed = key in real;
    const problem = problems[key];
    const Typed = field === "stock" ? "input" : AmountInput;
    return (
      <td key={field} className={num ? "pt-num" : undefined} data-changed={changed || undefined} data-problem={problem ? "" : undefined}>
        {c.options ? (
          <select className="pt-input rp-select" aria-label={label} value={value} onChange={(e) => setCell(row, field, e.target.value)}>
            {c.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : (
          <span className="pt-box">
            {(field === "price" || field === "salePrice") && <span className="pt-affix" aria-hidden>{MONEY_SIGN}</span>}
            <Typed className="pt-input" aria-label={label} inputMode={field === "stock" ? "numeric" : "decimal"} value={value}
              placeholder={field === "salePrice" ? "None" : field === "weight" ? "—" : undefined}
              aria-invalid={problem ? true : undefined} title={problem}
              onChange={(e) => setCell(row, field, e.target.value)} />
            {c.unit && <span className="pt-affix" aria-hidden>{c.unit}</span>}
          </span>
        )}
      </td>
    );
  };

  if (!rows.length) return <p className="rp-hint" role="status">Nothing to edit here yet. Gift cards and box sets are edited on their own page.</p>;

  return (
    <div className="pt-wrap">
      <p className="pt-intro">Type into any box. The ones you change turn orange. Nothing is saved until you press Save.</p>
      <div className="pt-scroll">
        <table className="pt-table">
          <caption className="rp-sr-only">Products, editable</caption>
          <thead><tr>
            <th scope="col" className="pt-name">Product</th>
            {HEADS.map((h) => <th key={h.field} scope="col" className={h.num ? "pt-num" : undefined}>{h.label}</th>)}
          </tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} data-edition={row.variantId ? "" : undefined}>
                <th scope="row" className="pt-name">
                  {row.variantId
                    ? <span className="pt-edition">{row.edition}</span>
                    : <span className="pt-product">
                      {row.photo ? <img src={row.photo} alt="" width={40} height={40} loading="lazy" decoding="async" /> : <span className="pt-photo" aria-hidden />}
                      <span>{row.title}</span>
                    </span>}
                </th>
                {HEADS.map((h) => cell(row, h.field, h.num))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(count > 0 || undo) && (
        <div className="pt-bar" role="region" aria-label="Unsaved changes">
          {count > 0 ? <>
            <strong>{count} change{count === 1 ? "" : "s"}</strong>
            {problemCount > 0 && <span className="pt-bar-problem">{problemCount === 1 ? "1 box needs fixing" : `${problemCount} boxes need fixing`}<span className="pt-bar-why">: {Object.values(problems)[0]}</span></span>}
            <span className="pt-bar-gap" />
            <button type="button" className="bk-bulk-clear" onClick={() => setEdits({})} disabled={saving}>Discard</button>
            <button type="button" className="bk-bulk-btn" onClick={() => void save()} disabled={saving || problemCount > 0}>{saving ? "Saving…" : "Save"}</button>
          </> : <>
            <strong>Saved {undo!.count} change{undo!.count === 1 ? "" : "s"}.</strong>
            <span className="pt-bar-gap" />
            <button type="button" className="bk-bulk-clear" onClick={() => setUndo(null)} disabled={saving}>Done</button>
            <button type="button" className="bk-bulk-btn" onClick={() => void undoLast()} disabled={saving}>{saving ? "Putting back…" : "Undo"}</button>
          </>}
        </div>
      )}
    </div>
  );
}
