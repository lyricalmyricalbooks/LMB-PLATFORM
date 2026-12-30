// Quick changes right in the list (products round two, step 8): tap a product's price or stock on the Products list
// (or "Change price or stock" in its ⋯ menu) to change them without opening the product. A small window on a computer,
// a sheet with big buttons on a phone. Same rules and saving as Edit in a table (tableEdit.ts, tableSave.ts).
import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { Dialog, PrimaryButton, SecondaryButton } from "./riso/components";
import { Photo } from "./riso/board";
import { MONEY_SIGN } from "./moneySign";
import { cellKey, cellValue, realEdits, tableProblems, tableRows, type TableEdits, type TableRow } from "./tableEdit";
import { writeTableEdits } from "./tableSave";
import { useTakenDown } from "./takenDownApi";
import { AmountInput } from "./riso/AmountInput";

export function QuickEditDialog({ book, linked, onClose, onSaved }: {
  book: any;
  linked?: (bookId: string, variantId: string | null) => boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const takenDown = useTakenDown();
  const rows = useMemo(() => tableRows([book], { linked, takenDown }), [book, linked, takenDown]);
  const [edits, setEdits] = useState<TableEdits>({});
  const [saving, setSaving] = useState(false);
  const real = realEdits(rows, edits);
  const problems = tableProblems(rows, edits);
  const count = Object.keys(real).length;
  const set = (row: TableRow, field: "price" | "stock", value: string) => setEdits((e) => ({ ...e, [cellKey(row.key, field)]: value }));
  const step = (row: TableRow, by: number) => {
    const n = Number(cellValue(row, "stock", edits));
    set(row, "stock", String(Math.max(0, (Number.isInteger(n) ? n : 0) + by)));
  };

  const save = async () => {
    setSaving(true);
    try {
      const failed = await writeTableEdits([book], rows, edits, "quick");
      await onSaved();
      if (failed.length) { toast.error("Couldn't save everything: a sale may have changed the stock. Check the numbers and try again."); return; }
      toast.success(`${book.title || "Product"} saved.`);
      onClose();
    } finally { setSaving(false); }
  };

  // A product sold in sizes shows only its sizes; its own row just sums them.
  const shown = rows.filter((r) => r.cells.price?.editable || r.cells.stock?.editable || rows.length === 1);
  const line = (row: TableRow) => {
    const name = row.variantId ? row.edition : "Price and stock";
    const price = row.cells.price, stock = row.cells.stock;
    const priceKey = cellKey(row.key, "price"), stockKey = cellKey(row.key, "stock");
    return (
      <li key={row.key} className="qe-row" data-single={!row.variantId || undefined}>
        {row.variantId ? <span className="qe-name">{name}</span> : null}
        {price?.editable ? (
          <label className="qe-price" data-changed={priceKey in real || undefined}>
            <span className={row.variantId ? "rp-sr-only" : "qe-cap"}>Price{row.variantId ? ` of ${row.edition}` : ""}</span>
            <span aria-hidden>{MONEY_SIGN}</span>
            <AmountInput value={cellValue(row, "price", edits)} aria-invalid={problems[priceKey] ? true : undefined}
              onChange={(e) => set(row, "price", e.target.value)} />
          </label>
        ) : <span className="qe-note">{row.variantId ? "" : price?.note}</span>}
        <div className="qe-field">{!row.variantId && <span className="qe-cap" aria-hidden>Stock</span>}
        {stock?.editable ? (
          <span className="qe-stock" data-changed={stockKey in real || undefined}>
            <button type="button" aria-label={`One fewer${row.variantId ? ` ${row.edition}` : ""}`} onClick={() => step(row, -1)}><Minus size={18} aria-hidden /></button>
            <input inputMode="numeric" aria-label={`Stock${row.variantId ? ` of ${row.edition}` : ""}`} value={cellValue(row, "stock", edits)}
              aria-invalid={problems[stockKey] ? true : undefined} onChange={(e) => set(row, "stock", e.target.value)} />
            <button type="button" aria-label={`One more${row.variantId ? ` ${row.edition}` : ""}`} onClick={() => step(row, 1)}><Plus size={18} aria-hidden /></button>
          </span>
        ) : <span className="qe-note">{stock?.note}</span>}
        </div>
      </li>
    );
  };

  const firstProblem = Object.values(problems)[0];
  return (
    <Dialog open onClose={onClose} title={book.title || "Untitled"} appearance="light"
      mark={{ node: <Photo src={book.photoUrl || book.photos?.[0]?.url} name={book.title} size={48} /> }}
      description="Change the price or stock here. Stock changes are kept in your stock history."
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton onClick={() => void save()} disabled={saving || !count || !!firstProblem}>{saving ? "Saving…" : "Save"}</PrimaryButton>
      </>}>
      <ul className="qe-list">{shown.map(line)}</ul>
      {firstProblem && <p className="qe-problem" role="alert">{firstProblem}</p>}
    </Dialog>
  );
}
