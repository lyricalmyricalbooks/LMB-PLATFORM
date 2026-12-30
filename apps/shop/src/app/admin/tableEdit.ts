// Edit in a table (products round two, step 6, 3 December 2026): the Products page's second view works like a
// spreadsheet. One row per product and, under it, one per size and colour it makes. The owner types into cells, the
// changed ones are marked, and one Save writes them all: product fields through the editor's own save (only the fields
// changed, live stock kept) and stock through the stockroom count (inventoryApi.adjustStock, with its log row).
// Undo is the same plan run again with the old values, so it goes through the same checks.
import { isBundle, isGiftCardProduct } from "../features/site/promotions";
import { isExampleProduct } from "./exampleProducts";
import { joinWeight, splitWeight } from "./bookEditorState";
import { approvalTypeOf } from "../../shared/typeApproval";
import { isMade } from "../../shared/productOptions";

export type TableField = "price" | "salePrice" | "stock" | "status" | "category" | "weight";
export const TABLE_FIELDS: TableField[] = ["price", "salePrice", "stock", "status", "category", "weight"];

export type TableCell = {
  /** What the cell holds now, as typed text. */
  value: string;
  editable: boolean;
  /** Shown instead of a box when the cell can't be edited here (and why). */
  note?: string;
  /** Weight's unit, shown after the box. */
  unit?: string;
  /** A pick-list cell's choices. */
  options?: { value: string; label: string }[];
};

export type TableRow = {
  key: string;
  bookId: string;
  variantId: string | null;
  title: string;
  /** The size and colour, on a combination's row. */
  edition: string;
  photo?: string;
  cells: Partial<Record<TableField, TableCell>>;
};

export type TableEdits = Record<string, string>;

export const cellKey = (rowKey: string, field: TableField) => `${rowKey}|${field}`;

const STATUS_LABEL: Record<string, string> = { published: "Live", draft: "Draft", archived: "Archived" };
const statusOf = (b: any) => (b?.status === "draft" || b?.status === "archived" ? b.status : "published");
const money = (v: unknown) => (v === "" || v == null || !Number.isFinite(Number(v)) ? "" : String(Number(v)));
const stockNumber = (v: any) => {
  const n = Math.floor(Number(v?.stockLevel !== undefined && v?.stockLevel !== "" ? v.stockLevel : v?.stock));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};
const editionName = (v: any) => String(v?.name || Object.values(v?.options || {}).filter(Boolean).join(" / ") || "Edition");

/** Products the table lists: gift cards, box sets and examples are left to their own pages. */
export const tableProducts = (books: any[]) => books.filter((b) => !isGiftCardProduct(b) && !isBundle(b) && !isExampleProduct(b));

export function tableRows(books: any[], ctx: { linked?: (bookId: string, variantId: string | null) => boolean; categories?: string[]; takenDown?: (bookId: string) => unknown } = {}): TableRow[] {
  const linked = ctx.linked || (() => false);
  const rows: TableRow[] = [];
  for (const b of tableProducts(books)) {
    const variants: any[] = (Array.isArray(b.variants) ? b.variants : []).filter((v: any) => v?.id && isMade(v));
    const editions = variants.length > 0;
    const tracked = !!b.trackInventory;
    const { amount, unit } = splitWeight(b.weight);
    const status = statusOf(b);
    // A product whose type needs our check goes live from its own page, where the check is asked for.
    // One Colophon took down can't go live at all until it is put back (src/shared/takenDown.ts).
    const mayPublish = status === "published" || (!approvalTypeOf(b) && !ctx.takenDown?.(b.id));
    const cats: string[] = Array.isArray(b.categories) ? b.categories.filter((c: unknown) => typeof c === "string" && c) : [];
    const catChoices = [...new Set([...(ctx.categories || []), ...cats])];
    const stockCell = (v: any, variantId: string | null): TableCell =>
      !tracked ? { value: "", editable: false, note: "Not counted" }
        : linked(b.id, variantId) ? { value: String(stockNumber(v)), editable: false, note: `${stockNumber(v)} · stockroom` }
          : { value: String(stockNumber(v)), editable: true };
    rows.push({
      key: b.id, bookId: b.id, variantId: null, title: b.title || "Untitled", edition: "",
      photo: b.photoUrl || b.photos?.[0]?.url,
      cells: {
        price: editions ? { value: "", editable: false, note: "Per size below" } : { value: money(b.retailPrice), editable: true },
        salePrice: editions ? { value: "", editable: false, note: "Per size below" } : { value: b.isOnSale ? money(b.salePrice) : "", editable: true },
        stock: editions ? { value: "", editable: false, note: tracked ? `${variants.reduce((n, v) => n + stockNumber(v), 0)} in all` : "Not counted" } : stockCell(b, null),
        status: {
          value: status, editable: true,
          options: (["published", "draft", "archived"] as const).filter((s) => s !== "published" || mayPublish).map((s) => ({ value: s, label: STATUS_LABEL[s] })),
        },
        category: { value: cats[0] || "", editable: true, options: [{ value: "", label: "None" }, ...catChoices.map((c) => ({ value: c, label: c }))] },
        weight: { value: amount, editable: true, unit },
      },
    });
    for (const v of variants) {
      const vw = splitWeight(v.weight, unit);
      rows.push({
        key: `${b.id}~${v.id}`, bookId: b.id, variantId: v.id, title: b.title || "Untitled", edition: editionName(v),
        cells: {
          price: { value: money(v.price), editable: true },
          salePrice: { value: money(v.salePrice), editable: true },
          stock: stockCell(v, v.id),
          weight: { value: vw.amount, editable: true, unit: vw.unit },
        },
      });
    }
  }
  return rows;
}

/** The value a cell shows: the owner's edit, else what is saved. */
export const cellValue = (row: TableRow, field: TableField, edits: TableEdits) => edits[cellKey(row.key, field)] ?? row.cells[field]?.value ?? "";

/** Edits that differ from what is saved (typing a value back clears the mark). */
export function realEdits(rows: TableRow[], edits: TableEdits): TableEdits {
  const out: TableEdits = {};
  for (const row of rows) for (const field of TABLE_FIELDS) {
    const key = cellKey(row.key, field);
    const cell = row.cells[field];
    if (!(key in edits) || !cell?.editable) continue;
    if (edits[key].trim() !== cell.value) out[key] = edits[key].trim();
  }
  return out;
}

/** What's wrong with each changed cell, by cell key; empty when everything can be saved. */
export function tableProblems(rows: TableRow[], edits: TableEdits): Record<string, string> {
  const real = realEdits(rows, edits);
  const out: Record<string, string> = {};
  for (const row of rows) {
    const price = cellValue(row, "price", real);
    for (const field of ["price", "salePrice", "stock", "weight"] as const) {
      const key = cellKey(row.key, field);
      if (!(key in real) && !(field === "salePrice" && cellKey(row.key, "price") in real && cellValue(row, "salePrice", real))) continue;
      const text = cellValue(row, field, real);
      const n = Number(text);
      if (field === "price" && (text === "" || !Number.isFinite(n) || n < 0)) out[key] = "Enter a price of 0 or more.";
      if (field === "salePrice" && text !== "" && (!Number.isFinite(n) || n <= 0 || !(n < Number(price)))) out[key] = "A sale price must be above 0 and below the price.";
      if (field === "stock" && (text === "" || !Number.isInteger(n) || n < 0 || n > 1_000_000)) out[key] = "Enter a whole number of 0 or more.";
      if (field === "weight" && text !== "" && (!Number.isFinite(n) || n < 0)) out[key] = "Enter a weight of 0 or more, or leave it blank.";
    }
  }
  return out;
}

export type TablePlan = {
  /** Product fields, written through the editor's save (only these keys). */
  patches: { id: string; title: string; patch: Record<string, any> }[];
  /** Stock counts, written through the stockroom count with a log row. */
  stock: { bookId: string; variantId: string | null; title: string; edition: string; from: number; to: number }[];
  /** How many cells change. */
  count: number;
};

export function planTableSave(books: any[], rows: TableRow[], edits: TableEdits): TablePlan {
  const real = realEdits(rows, edits);
  const plan: TablePlan = { patches: [], stock: [], count: Object.keys(real).length };
  const byId = new Map(books.map((b) => [b.id, b]));
  const touched = new Map<string, { book: any; patch: Record<string, any>; variants?: any[] }>();
  const entry = (book: any) => {
    let e = touched.get(book.id);
    if (!e) { e = { book, patch: {} }; touched.set(book.id, e); }
    return e;
  };
  for (const row of rows) {
    const book = byId.get(row.bookId);
    if (!book) continue;
    const changed = (f: TableField) => cellKey(row.key, f) in real;
    const val = (f: TableField) => real[cellKey(row.key, f)];
    if (changed("stock")) {
      const from = Number(row.cells.stock?.value) || 0;
      plan.stock.push({ bookId: row.bookId, variantId: row.variantId, title: row.title, edition: row.edition, from, to: Number(val("stock")) });
    }
    if (row.variantId === null) {
      const e = () => entry(book);
      if (changed("price")) e().patch.retailPrice = Number(val("price"));
      if (changed("salePrice")) {
        const sale = val("salePrice");
        Object.assign(e().patch, sale === "" ? { isOnSale: false } : { isOnSale: true, salePrice: Number(sale) });
      }
      if (changed("status")) e().patch.status = val("status");
      if (changed("category")) {
        // The cell is the main (first) category; the product's other categories stay as they are.
        const main = val("category"), old = row.cells.category?.value || "";
        const rest = (Array.isArray(book.categories) ? book.categories : []).filter((c: string) => c !== main && c !== old);
        e().patch.categories = main ? [main, ...rest] : rest;
      }
      if (changed("weight")) e().patch.weight = joinWeight(val("weight"), row.cells.weight?.unit as any);
    } else if (changed("price") || changed("salePrice") || changed("weight")) {
      const e = entry(book);
      const list = (e.variants ??= (book.variants || []).map((v: any) => ({ ...v })));
      const v = list.find((x: any) => x?.id === row.variantId);
      if (!v) continue;
      if (changed("price")) v.price = Number(val("price"));
      if (changed("salePrice")) v.salePrice = val("salePrice") === "" ? "" : Number(val("salePrice"));
      if (changed("weight")) v.weight = joinWeight(val("weight"), row.cells.weight?.unit as any);
    }
  }
  for (const { book, patch, variants } of touched.values()) {
    plan.patches.push({ id: book.id, title: book.title || "Untitled", patch: variants ? { ...patch, variants } : patch });
  }
  return plan;
}

/** The edits that put back what a save changed: the saved values of every cell it touched. */
export function undoEdits(rows: TableRow[], edits: TableEdits): TableEdits {
  const real = realEdits(rows, edits);
  const out: TableEdits = {};
  for (const row of rows) for (const field of TABLE_FIELDS) {
    const key = cellKey(row.key, field);
    if (key in real) out[key] = row.cells[field]!.value;
  }
  return out;
}
