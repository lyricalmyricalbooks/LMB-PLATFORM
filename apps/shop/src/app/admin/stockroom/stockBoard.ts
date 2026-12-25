// The top of Stock and sales and its rows (23 December 2026): how fast each item leaves the shelf and how long what is
// left will last. Pure; the counts themselves are stock.ts, the sales are sales.ts.
import type { ItemStock } from "./stock";
import type { SaleRow } from "./sales";

export const PACE_DAYS = 30;
const DAY_MS = 86_400_000;
const back = (today: string, days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);

/** Sold in the last 30 days, per item: real sales only (voided ones, gifts and shipments to stockists left out). */
export function paceOf(rows: SaleRow[], today: string): Map<string, number> {
  const from = back(today, PACE_DAYS - 1);
  const pace = new Map<string, number>();
  for (const r of rows) if (r.kind === "sale" && !r.voided && !r.gift && r.date >= from && r.date <= today) pace.set(r.bookId, (pace.get(r.bookId) || 0) + r.qty);
  return pace;
}

/** Weeks the shelf lasts at the last month's pace; null when nothing sold in it. */
export const weeksLeft = (onHand: number, sold: number): number | null => (sold > 0 && onHand > 0 ? onHand / ((sold / PACE_DAYS) * 7) : null);

/** The day the shelf empties at the last month's pace; "" when nothing sold in it, or when it is over a year away. */
export function lastsUntil(onHand: number, sold: number, today: string): string {
  const weeks = weeksLeft(onHand, sold);
  return weeks !== null && weeks <= 52 ? back(today, -Math.floor(weeks * 7)) : "";
}

/** Under this many weeks the row says how long is left instead of "Plenty". */
const SOON_WEEKS = 6;
export type StockWords = { text: string; tone: "danger" | "warning" | "success" };
export function stockWords(item: Pick<ItemStock, "level" | "onHand">, sold: number): StockWords {
  if (item.level === "soldout") return { text: "Sold out", tone: "danger" };
  const weeks = weeksLeft(item.onHand, sold);
  if (weeks !== null && weeks < 1) return { text: "Days left", tone: "warning" };
  if (weeks !== null && weeks <= SOON_WEEKS) { const n = Math.round(weeks); return { text: `About ${n} ${n === 1 ? "week" : "weeks"} left`, tone: "warning" }; }
  if (item.level === "low") return { text: "Running low", tone: "warning" };
  if (item.level === "watch") return { text: "Getting low", tone: "warning" };
  return { text: "Plenty", tone: "success" };
}

/** Most urgent first: sold out, then running out by how long is left, then the rest by name. */
export function byUrgency(items: ItemStock[], pace: Map<string, number>): ItemStock[] {
  const rank = { danger: 0, warning: 1, success: 2 };
  const of = (i: ItemStock) => { const sold = pace.get(i.id) || 0; return { r: rank[stockWords(i, sold).tone], weeks: weeksLeft(i.onHand, sold) ?? Infinity }; };
  return items.map((item) => ({ item, ...of(item) }))
    .sort((a, b) => a.r - b.r || (a.r === 1 && a.weeks !== b.weeks ? a.weeks - b.weeks : 0) || a.item.title.localeCompare(b.item.title)).map((x) => x.item);
}

/** What to restock first: of what is sold out or low, the fastest seller; else what runs out soonest. Null when the shelf is fine. */
export function restockFirst(items: ItemStock[], pace: Map<string, number>): ItemStock | null {
  const sold = (i: ItemStock) => pace.get(i.id) || 0;
  const short = items.filter((i) => i.level === "soldout" || i.level === "low").sort((a, b) => sold(b) - sold(a) || (a.level === "soldout" ? 0 : 1) - (b.level === "soldout" ? 0 : 1) || b.sold - a.sold || a.title.localeCompare(b.title));
  return short[0] || byUrgency(items, pace).find((i) => stockWords(i, sold(i)).tone === "warning") || null;
}

export type StockView = "all" | "low" | "soldout" | "stockists";
/** The filters agree with the words on the row: everything that says it is running out is under Running low. */
export const inView = (item: ItemStock, view: StockView, sold = 0) => (view === "low" ? stockWords(item, sold).tone === "warning" : view === "soldout" ? item.level === "soldout" : view === "stockists" ? item.onConsignment > 0 : true);

/** Sold in each of the last `count` calendar months, oldest first. */
export function soldByMonth(rows: SaleRow[], bookId: string, today: string, count = 6): Array<{ month: string; qty: number }> {
  const last = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  const months = Array.from({ length: count }, (_, i) => { const m = last - count + 1 + i; return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}`; });
  return months.map((month) => ({ month, qty: rows.filter((r) => r.bookId === bookId && r.kind === "sale" && !r.voided && !r.gift && r.date.slice(0, 7) === month && r.date <= today).reduce((n, r) => n + r.qty, 0) }));
}
