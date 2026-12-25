// What a line in Analytics opens on: the orders behind a figure, what was in them, and what would help a product sell.
// Pure and tested; FigureStory.tsx draws it.
import { addDays, isRealPaidOrder, orderDay, refundedAmount, type Order } from "../overview/overviewInsights";
import { stockInfo } from "../catalogList";

const num = (v: unknown) => Number(v) || 0;
const emailOf = (o: any) => String(o?.customer?.email || "").trim().toLowerCase();
const kept = (o: any) => Math.max(0, num(o.total) - refundedAmount(o));
const newest = (a: any, b: any) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""));

export type Bought = { key: string; name: string; count: number; item: any };
export type OrderFigures = { orders: any[]; sold: number; average: number; newPeople: number; bought: Bought[] };

/** `all` is every order the shop has, so "first order with you" is true and not only first in this list. */
export function orderFigures(orders: any[], all: any[]): OrderFigures {
  const first = new Map<string, string>();
  for (const o of all) {
    const e = emailOf(o);
    if (!e || !isRealPaidOrder(o)) continue;
    const at = String(o.createdAt || ""), had = first.get(e);
    if (had === undefined || at < had) first.set(e, at);
  }
  const bought = new Map<string, Bought>();
  for (const o of orders) for (const i of o.items || []) {
    const name = String(i?.title || i?.name || "").trim();
    if (!name || i.promoGift) continue;
    const key = String(i.id || i.bookId || name), had = bought.get(key), n = Math.max(1, num(i.quantity));
    if (had) had.count += n; else bought.set(key, { key, name, count: n, item: i });
  }
  const sold = Math.round(orders.reduce((sum, o) => sum + kept(o), 0) * 100) / 100;
  return {
    orders: [...orders].sort(newest), sold, average: orders.length ? sold / orders.length : 0,
    newPeople: new Set(orders.filter((o) => emailOf(o) && first.get(emailOf(o)) === String(o.createdAt || "")).map(emailOf)).size,
    bought: [...bought.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 5),
  };
}

/** Paid orders placed from one day to another, both included. */
export const ordersBetween = (orders: Order[], from: string, days: number): Order[] => {
  const to = addDays(from, days - 1);
  return orders.filter((o) => { const day = orderDay(o.createdAt); return isRealPaidOrder(o) && day >= from && day <= to; });
};

export type Tip = { key: "soldout" | "photo" | "photos" | "words"; title: string; note: string };
/** What is missing from a product people look at: only things that are really so, the most costly first. */
export function productTips(book: any): Tip[] {
  if (!book) return [];
  const photos = Array.isArray(book.photos) ? book.photos.length : 0;
  const words = String(book.description || "").replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const tips: Tip[] = [];
  if (stockInfo(book).kind === "soldout") tips.push({ key: "soldout", title: "It's sold out", note: "Everyone who looks now leaves without it." });
  if (!photos && !book.coverImage) tips.push({ key: "photo", title: "It has no photo", note: "People rarely buy what they can't see." });
  else if (photos === 1) tips.push({ key: "photos", title: "It has one photo", note: "Show it in use, close up, or next to something for size." });
  if (words < 15) tips.push({ key: "words", title: words ? "It has only a few words" : "It has no description", note: "Say what it's made of, how big it is and who it's for." });
  return tips;
}

/** "Sells better than most here": its share of views that ended in a sale against everything else people looked at. */
export function againstOthers(row: { value: number; sold?: number }, rows: Array<{ value: number; sold?: number }>): string | null {
  const views = rows.reduce((n, r) => n + r.value, 0) - row.value, sold = rows.reduce((n, r) => n + (r.sold || 0), 0) - (row.sold || 0);
  if (row.value < 20 || views < 20 || !sold) return null; // Too few views to say anything true.
  const mine = (row.sold || 0) / row.value, theirs = sold / views;
  return mine >= theirs * 1.25 ? "better than your others" : mine <= theirs * 0.75 ? "less than your others" : "about the same as your others";
}
