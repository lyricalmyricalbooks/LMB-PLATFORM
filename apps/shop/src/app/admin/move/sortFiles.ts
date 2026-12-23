// Which kind of file each dropped one is (bring-over page, 23 December 2026), from what is inside it, never from its
// name: the owner drops everything their old shop gave them and nothing needs sorting first. Pure.
import { mapHeadings, parseCsv, MATCHABLE_COLUMNS, type ImportField } from "../catalogImport";
import { readDiscountFile } from "../discountMove";
import { readGiftCardFile } from "../giftCardMove";
import { planPosts } from "../moveImports";
import { readPastOrders } from "../pastOrders";
import { planImport as planServices } from "../serviceImport";
import { readCustomerExport, readProductExport } from "../shopMove";
import { readStockFile } from "./stockFile";

export type FileKind = "products" | "stock" | "customers" | "orders" | "giftCards" | "discounts" | "services" | "posts" | "unknown";

/** What a spreadsheet's column can hold: the shop's own fields, and the choices a product is sold in. */
export type SheetField = ImportField | "size" | "colour" | "";
export interface MoveFile {
  id: string;
  name: string;
  kind: FileKind;
  text: string;
  /** For the owner's own product spreadsheet: what each column holds, in the file's order ("" = left out). */
  columns?: SheetField[];
  /** The owner has looked at `columns` and said yes. */
  checked?: boolean;
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const today = () => new Date().toISOString().slice(0, 10);

export function fileKind(text: string): FileKind {
  const start = text.replace(/^\uFEFF/, "").trimStart();
  if (/^[<{[]/.test(start)) return planPosts(text, []).lines.length ? "posts" : "unknown";
  if (readStockFile(text)?.length) return "stock";
  if (readProductExport(text)) return "products";
  const table = parseCsv(text);
  if (table.length < 2) return "unknown";
  const heads = table[0].map(norm);
  const has = (...names: string[]) => names.some((n) => heads.includes(n));
  const some = (re: RegExp) => heads.some((h) => re.test(h));
  if (some(/gift card|^gan$/) || (some(/code|number|^id$/) && some(/balance|remaining (value|amount)/) && !some(/order/))) {
    if (readGiftCardFile(text, today()).cards.length) return "giftCards";
  }
  const total = some(/^total$|^(order|grand) total|^total price$|^net sales$|^total collected$|^item total/), dated = some(/date|created at|paid at/);
  if (total && dated && readPastOrders(text).orders.length) return "orders";
  if (some(/^(discount|coupon|promo|promotion) code$/) || (has("code", "coupon", "name", "title") && some(/^(value|discount) type$|percent off|^usage limit|times used/)) || (has("code") && has("type", "value", "amount"))) {
    const found = readDiscountFile(text, today());
    if (found.codes.length || found.skipped.length) return "discounts";
  }
  if (some(/^(duration|length|minutes|service duration|time)( |$)/) && !some(/width|height|isbn/) && planServices(text).services.length) return "services";
  if (has("title") && some(/^(body|content|html|body html)$/) && !some(/price|sku/)) return planPosts(text, []).lines.length ? "posts" : "unknown";
  if (readCustomerExport(text).customers.length) return "customers";
  return "products";
}

/** A bank's or a payout company's statement: dates and money, and not one thing that was sold or anyone who bought it. */
export function isStatement(text: string): boolean {
  if (/^[<{[]/.test(text.trimStart()) || readProductExport(text)) return false;
  const heads = (parseCsv(text.slice(0, 20_000))[0] || []).map(norm), some = (re: RegExp) => heads.some((h) => re.test(h));
  return some(/date/) && (some(/^(withdrawals?|deposits?|debits?|credits?|money (in|out)|paid (in|out))( |$)/) || some(/^(running |closing |account )?balance$/) || some(/^payout( |$)/))
    && !some(/email|sku|barcode|isbn|^(title|product|item|name|price|quantity|qty|stock)( |$)|gift|card number|^code$/);
}

/** The words for a kind, as the page's rows name it. */
export const KIND_WORDS: Record<FileKind, string> = {
  products: "Products", stock: "Stock counts", customers: "Customers", orders: "Past orders", giftCards: "Gift cards", discounts: "Discount codes", services: "Services", posts: "Blog posts", unknown: "Not sure",
};

// ── The owner's own spreadsheet: "Is this right?" ──

/** The choices for a column, in the owner's words, with what is asked for most at the top. */
export const SHEET_FIELDS: { field: SheetField; label: string }[] = [
  { field: "title", label: "Name" }, { field: "retailPrice", label: "Price" }, { field: "stockLevel", label: "In stock" },
  { field: "colour", label: "Colour" }, { field: "size", label: "Size" }, { field: "description", label: "Description" },
  { field: "categories", label: "Category" }, { field: "imageUrl", label: "Photo address" }, { field: "barcode", label: "Barcode" },
  { field: "sku", label: "Item code" }, { field: "salePrice", label: "Sale price" }, { field: "tags", label: "Tags" }, { field: "weight", label: "Weight" },
];
const LABEL = new Map<string, string>(MATCHABLE_COLUMNS.map((c) => [c.field, c.label]));

/** Every choice for one spreadsheet: the usual ones, then any other field a column was read as. */
export function sheetChoices(columns: SheetField[]): { field: SheetField; label: string }[] {
  const extra = [...new Set(columns)].filter((f) => f && !SHEET_FIELDS.some((s) => s.field === f)).map((f) => ({ field: f, label: LABEL.get(f) || f }));
  return [...SHEET_FIELDS, ...extra, { field: "", label: "Leave out" }];
}

const COLOUR = /^colou?r( ?ways?)?$|^shade$|^finish$/, SIZE = /^sizes?$/;
const GUESSES: [RegExp, SheetField][] = [
  [/^(item|items|product|products|item name|product name|piece|what)$/, "title"],
  [/(^| )(price|cost to (buyer|customer)|retail|rrp|sells for|amount)( |$)/, "retailPrice"],
  [/^(shelf|on hand|in stock|how many|count|left|units|pieces|available)$/, "stockLevel"],
  [/^(about|details|info|words|blurb)$/, "description"],
  [/^(kind|group|collection|section|department)$/, "categories"],
  [/^(photo|picture|image|photos|pictures|images)( |$)/, "imageUrl"],
];

/** What each column looks like it holds. `remembered` is what the owner said for the same heading last time. */
export function guessColumns(text: string, remembered: Record<string, ImportField> = {}): SheetField[] {
  const heads = parseCsv(text)[0] || [];
  const { fields } = mapHeadings(heads, remembered);
  const out: SheetField[] = fields.map((f) => (f && f !== "id" ? f : ""));
  heads.forEach((h, i) => {
    const k = norm(h);
    if (out[i]) return;
    const guess = COLOUR.test(k) ? "colour" : SIZE.test(k) ? "size" : GUESSES.find(([re]) => re.test(k))?.[1];
    if (guess && !out.includes(guess)) out[i] = guess;
  });
  // A list with no heading we know for the name: the first column of words that hardly repeat is it.
  if (!out.includes("title")) {
    const rows = parseCsv(text).slice(1, 60);
    const named = heads.findIndex((_, i) => {
      if (out[i]) return false;
      const words = rows.map((r) => String(r[i] ?? "").trim()).filter((v) => /\p{L}{2}/u.test(v) && !/^https?:/i.test(v));
      return words.length > 0 && words.length >= rows.length * 0.8 && new Set(words).size >= words.length * 0.6;
    });
    if (named >= 0) out[named] = "title";
  }
  return out;
}

/** Each column's heading, the first thing written under it, and what it holds. */
export function sheetColumns(file: Pick<MoveFile, "text" | "columns">): { heading: string; sample: string; field: SheetField }[] {
  const [heads = [], ...rows] = parseCsv(file.text);
  return heads.map((heading, i) => ({ heading: heading.trim() || `Column ${i + 1}`, sample: (rows.find((r) => String(r[i] ?? "").trim())?.[i] || "").trim().slice(0, 60), field: file.columns?.[i] ?? "" }));
}

/** Two columns can't hold the same thing: the one just picked wins and the other is left out. */
export function setColumn(columns: SheetField[], at: number, field: SheetField): SheetField[] {
  return columns.map((f, i) => (i === at ? field : field && f === field ? "" : f));
}

const cell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * The spreadsheet under the shop's own headings, ready for the importer. With a Colour or Size column, rows of the same
 * name are one product sold in those choices, so the sheet is written the way a shop's own export lists its versions.
 */
export function sheetAsImport(file: Pick<MoveFile, "text" | "columns">): string {
  const [heads = [], ...rows] = parseCsv(file.text);
  const columns = file.columns ?? guessColumns(file.text);
  const at = (f: SheetField) => columns.indexOf(f);
  const value = (row: string[], f: SheetField) => { const i = at(f); return i < 0 ? "" : String(row[i] ?? "").trim(); };
  const picks = (["size", "colour"] as const).filter((f) => at(f) >= 0 && rows.some((r) => value(r, f)));
  if (!picks.length) {
    const kept = heads.map((_, i) => i).filter((i) => columns[i] && columns[i] !== "size" && columns[i] !== "colour");
    return [kept.map((i) => LABEL.get(columns[i]) || ""), ...rows.map((r) => kept.map((i) => r[i] ?? ""))].map((r) => r.map(cell).join(",")).join("\n") + "\n";
  }
  const title = ["Handle", "Title", "Body (HTML)", "Type", "Tags", ...picks.flatMap((_, n) => [`Option${n + 1} Name`, `Option${n + 1} Value`]), "Variant SKU", "Variant Inventory Qty", "Variant Price", "Variant Compare At Price", "Variant Barcode", "Image Src"];
  const out = [title];
  const seen = new Set<string>();
  let last = "";
  for (const r of rows) {
    // A sheet often writes a product's name once and leaves it blank on the lines of its other sizes.
    const name = value(r, "title") || last;
    if (!name) continue;
    last = name;
    const first = !seen.has(name);
    seen.add(name);
    const price = value(r, "retailPrice"), sale = value(r, "salePrice");
    out.push([
      slug(name) || name, first ? name : "", first ? value(r, "description") : "", first ? value(r, "categories") : "", first ? value(r, "tags") : "",
      ...picks.flatMap((f) => [first ? (f === "size" ? "Size" : "Colour") : "", value(r, f) || "One"]),
      value(r, "sku"), value(r, "stockLevel"), sale || price, sale ? price : "", value(r, "barcode") || value(r, "isbn"), value(r, "imageUrl"),
    ]);
  }
  return out.map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

/** True for a file the owner made by hand, whose columns the page shows once before reading it. */
export const isOwnSheet = (file: Pick<MoveFile, "kind" | "text">) => file.kind === "products" && !readProductExport(file.text);
