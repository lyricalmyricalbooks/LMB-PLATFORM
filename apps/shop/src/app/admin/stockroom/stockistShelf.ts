// A stockist's own page (improvements plan, item 31): what is on one shop's shelf, and what a new count of it comes to.
// The one source of those figures: the server reads them from functions/makerRules.js, bundled from makerView.ts (run
// scripts/build-maker-rules.mjs after a change here), and the owner's Add it files the very amounts the server saved.
import { consignmentSaleAmounts } from "@stockroom/consignment-fx.js";
import { getBookCurrencyCode, roundCents } from "@stockroom/money.js";

type Row = Record<string, any>;
export type ShelfTitle = { bookId: string; title: string; cover: string; had: number; price: number; rate: number; currency: string };
export type CountLine = { bookId: string; title: string; had: number; sold: number; price: number; rate: number; currency: string; sales: number; due: number };
export type CountTotal = { currency: string; sales: number; keep: number; due: number };
export type ShelfCount = { copies: number; lines: CountLine[]; totals: CountTotal[]; /** Something sold has no price, so what is owed isn't known. */ unpriced: boolean };

/** How a stockist is matched across titles: the Stockists page groups shops by name the same way. */
export const stockistKey = (name: unknown): string => String(name ?? "").trim().toLowerCase();
const httpsOnly = (v: unknown) => (typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v) ? v : "");

/** Everything of ours that shop is holding, by title. */
export function shelfOf(books: Row[], states: Record<string, Row>, key: string, currency: string): ShelfTitle[] {
  const out: ShelfTitle[] = [];
  for (const book of books) {
    const store = (Array.isArray(states[book.id]?.stores) ? states[book.id].stores : []).find((s: Row) => stockistKey(s?.name) === key);
    const had = Math.floor(Number(store?.outstanding) || 0);
    if (!store || had <= 0) continue;
    out.push({
      bookId: String(book.id), title: String(book.title || "Untitled"), cover: httpsOnly(book.coverUrl), had, price: Math.max(0, roundCents(Number(book.listPrice) || 0)),
      rate: Math.min(100, Math.max(0, Number(store.rate) || 0)), currency: getBookCurrencyCode(book.currency ? book : { ...book, currency }),
    });
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

/** What a count comes to. `left` is copies still there, by title; null when a number is missing or can't be right. */
export function countShelf(shelf: ShelfTitle[], left: Record<string, unknown>): ShelfCount | null {
  const lines: CountLine[] = [];
  const totals = new Map<string, CountTotal>();
  let copies = 0;
  let unpriced = false;
  for (const t of shelf) {
    const n = Object.hasOwn(left, t.bookId) ? left[t.bookId] : null;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > t.had) return null;
    const sold = t.had - n;
    if (!sold) continue;
    copies += sold;
    if (!t.price) unpriced = true;
    const amounts = consignmentSaleAmounts({ qty: sold, unitPrice: t.price, commission: t.rate, saleCur: t.currency, bookCur: t.currency, fxRate: 1 })!;
    lines.push({ bookId: t.bookId, title: t.title, had: t.had, sold, price: t.price, rate: t.rate, currency: t.currency, sales: amounts.gross, due: amounts.due });
    const sum = totals.get(t.currency) || { currency: t.currency, sales: 0, keep: 0, due: 0 };
    sum.sales = roundCents(sum.sales + amounts.gross);
    sum.due = roundCents(sum.due + amounts.due);
    sum.keep = roundCents(sum.sales - sum.due);
    totals.set(t.currency, sum);
  }
  return { copies, lines, totals: [...totals.values()], unpriced };
}
