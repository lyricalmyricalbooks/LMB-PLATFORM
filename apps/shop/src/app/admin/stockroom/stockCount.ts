// Tax & Bookkeeping › Tax centre › the year-end stock count (round two, 24 December 2026): what was really on the shelf on the
// last day of the year, item by item, against what the books say. Its value is the return's closing stock and next year's
// opening stock, and what is missing is a cost of the year. Kept in the Tax centre at `stockCounts[year]`. A count never
// changes the stock itself: that stays on the product's own page. Pure.
import { roundCents as cents } from "@stockroom/money.js";
import { stockValue } from "./stockValue";

type Row = Record<string, any>;

export type StockCount = { at: string; /** Counted, at what each cost to make. */ value: number; /** What the books said then, the same way. */ expected: number; /** Typed when last year has no count of its own. */ opening: number | null; items: Record<string, number> };
export function stockCountOf(tc: Row | null | undefined, year: string): StockCount | null {
  const c = tc?.stockCounts?.[year];
  if (!c || typeof c !== "object" || !Number.isFinite(Number(c.value)) || !c.at) return null;
  return { at: String(c.at), value: Number(c.value), expected: Number(c.expected) || 0, opening: c.opening === null || c.opening === undefined || !Number.isFinite(Number(c.opening)) ? null : Number(c.opening), items: c.items && typeof c.items === "object" ? c.items : {} };
}
/** Above 0: stock was missing, so it cost the shop this much. */
export function stockDifference(tc: Row | null | undefined, year: string): number {
  const c = stockCountOf(tc, year);
  return c ? cents(c.expected - c.value) : 0;
}

export type SheetRow = { id: string; title: string; expected: number; away: number; unitCost: number; noRate: boolean };
/** Everything there could be on the shelf: `expected` is what the books say is here, `away` what stockists hold. */
export function countSheet(books: Row[], states: Record<string, Row>, fx: Record<string, number>): SheetRow[] {
  return stockValue(books, states, fx).items.filter((i) => i.totalUnsold > 0 || i.printRun > 0)
    .map((i) => ({ id: i.id, title: i.title, expected: i.stockOnHand, away: i.stockConsigned, unitCost: i.unitCost * i.fxRate, noRate: !i.fxRate })).sort((a, b) => a.title.localeCompare(b.title));
}

/** The sheet's value at these counts. A row left empty counts as the books say; what stockists hold is taken as recorded. */
export function countValue(rows: SheetRow[], counts: Record<string, string>): { value: number; expected: number; counted: number; items: Record<string, number> } {
  let value = 0, expected = 0, counted = 0;
  const items: Record<string, number> = {};
  for (const r of rows) {
    const typed = String(counts[r.id] ?? "").trim(), n = Math.floor(Number(typed));
    const has = typed !== "" && Number.isFinite(n) && n >= 0;
    if (has) { counted += 1; items[r.id] = n; }
    value += ((has ? n : r.expected) + r.away) * r.unitCost;
    expected += (r.expected + r.away) * r.unitCost;
  }
  return { value: cents(value), expected: cents(expected), counted, items };
}

export const withStockCount = (tc: Row | null, year: string, count: StockCount | null): Row => ({ ...(tc || {}), stockCounts: { ...(tc?.stockCounts || {}), [year]: count } });
