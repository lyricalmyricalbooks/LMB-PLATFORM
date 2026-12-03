// Writes a table plan (tableEdit.ts): product fields through the editor's own save, stock through the stock count.
// Shared by Edit in a table (step 6) and the list's quick changes (step 8).
import { adminApi } from "./api";
import { inventoryApi } from "./inventoryApi";
import { auditLog } from "./auditLog";
import { planTableSave, realEdits, type TableEdits, type TableRow } from "./tableEdit";

/** Saves the edits; returns the cell keys that couldn't be saved (a sale changed the stock, or the connection dropped). */
export async function writeTableEdits(books: any[], rows: TableRow[], edits: TableEdits, from: "table" | "quick" = "table"): Promise<string[]> {
  const plan = planTableSave(books, rows, edits);
  // One History line per save (products round two, step 18): the control room counts table saves from it.
  const changed = new Set([...plan.patches.map((p) => p.id), ...plan.stock.map((s) => s.bookId)]).size;
  if (changed) void auditLog.record(from === "table" ? "table_edit" : "quick_edit", `Changed ${changed} ${changed === 1 ? "product" : "products"} ${from === "table" ? "in the table" : "from the list"}.`);
  const failedBooks = new Set<string>();
  const failedRows = new Set<string>();
  for (const p of plan.patches) {
    const b = books.find((x) => x.id === p.id);
    try { await adminApi.updateBook(p.id, { title: b?.title, ...p.patch }, b); }
    catch { failedBooks.add(p.id); }
  }
  for (const s of plan.stock) {
    const key = s.variantId ? `${s.bookId}~${s.variantId}` : s.bookId;
    try {
      const res = await inventoryApi.adjustStock(s.bookId, s.variantId, { kind: "set", to: s.to, expected: s.from },
        { reason: "Count correction", title: s.title, edition: s.edition });
      if (!res.ok) failedRows.add(key);
    } catch { failedRows.add(key); }
  }
  return Object.keys(realEdits(rows, edits)).filter((k) => {
    const at = k.lastIndexOf("|");
    const rowKey = k.slice(0, at), field = k.slice(at + 1);
    const row = rows.find((r) => r.key === rowKey);
    return field === "stock" ? failedRows.has(rowKey) : !!row && failedBooks.has(row.bookId);
  });
}
