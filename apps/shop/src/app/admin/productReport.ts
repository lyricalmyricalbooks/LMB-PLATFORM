// A report for each product (products round two, step 15): views, adds to the bag, sold, money in and which sizes and
// colours sell, plus the "Not sold in 90 days" list on the Products page. Pure, so it is tested without Firestore.
// Only real sales count: paid orders that are not tests, sandbox payments or practice orders (the owner trying checkout).
import { analyticsKey } from "../lib/analyticsKeys";
import { isExampleProduct } from "./exampleProducts";
import { publicationState } from "./catalogList";

const DAY = 86_400_000;
export const REPORT_DAYS = 90;

const PAID = new Set(["paid", "partially_refunded"]);
/** A sale the report counts: paid, never a test, a sandbox payment or a practice order. */
export const isCountedSale = (o: any) => !!o && o.isTest !== true && o.sandboxPayment !== true && o.practice !== true
  && o.practiceOrder !== true && PAID.has(String(o.paymentStatus || ""));

const timeOf = (v: any) => { const t = new Date(v?.toDate ? v.toDate() : v).getTime(); return Number.isFinite(t) ? t : 0; };
const round2 = (n: number) => Math.round(n * 100) / 100;

export type SizeRow = { variantId: string; name: string; sold: number; money: number };
export type ProductReport = {
  days: number;
  /** null when the shop's visit counter has no days in the window (never a made-up zero). */
  views: number | null;
  adds: number | null;
  sold: number;
  money: number;
  orders: number;
  sizes: SizeRow[];
  /** Whole days since the last counted sale (any time), or null when it never sold. */
  lastSaleDays: number | null;
};

/**
 * One product's figures over the last `days` days. `traffic` is the daily `analytics/<date>` docs (bookViews and
 * bookAdds maps, keyed by `analyticsKey(id)`); pass null when they could not be read.
 */
export function productReport(book: any, orders: any[], traffic: any[] | null, { days = REPORT_DAYS, now = Date.now() } = {}): ProductReport {
  const since = now - days * DAY;
  const key = analyticsKey(book?.id || "");
  const sinceKey = new Date(since).toISOString().slice(0, 10);
  const window = (traffic || []).filter((d) => String(d?.date || d?.id || "").slice(0, 10) >= sinceKey);
  const sum = (field: string) => window.reduce((n, d) => n + (Number(d?.[field]?.[key]) || 0), 0);
  const names = new Map<string, string>((book?.variants || []).map((v: any) => [String(v.id), String(v.name || "")]));
  const sizes = new Map<string, SizeRow>();
  let sold = 0, money = 0, count = 0, last = 0;
  for (const o of orders || []) {
    if (!isCountedSale(o)) continue;
    const lines = (o.items || []).filter((i: any) => i?.id === book?.id && i.promoGift !== true);
    if (!lines.length) continue;
    const t = timeOf(o.createdAt || o.paidAt);
    if (t > last) last = t;
    if (t < since) continue;
    count += 1;
    for (const line of lines) {
      const qty = Math.max(0, Number(line.quantity) || 0);
      const amount = qty * (Number(line.price) || 0);
      sold += qty;
      money += amount;
      if (line.variantId) {
        const id = String(line.variantId);
        const row = sizes.get(id) || { variantId: id, name: names.get(id) || String(line.variantName || "") || "Removed option", sold: 0, money: 0 };
        row.sold += qty;
        row.money += amount;
        sizes.set(id, row);
      }
    }
  }
  const hasTraffic = traffic !== null && window.length > 0;
  return {
    days,
    views: hasTraffic ? sum("bookViews") : null,
    adds: hasTraffic ? sum("bookAdds") : null,
    sold,
    money: round2(money),
    orders: count,
    sizes: [...sizes.values()].map((r) => ({ ...r, money: round2(r.money) })).sort((a, b) => b.sold - a.sold || a.name.localeCompare(b.name)),
    lastSaleDays: last ? Math.floor((now - last) / DAY) : null,
  };
}

/**
 * Live products with no counted sale in `days` days, longest wait first. A product added more recently than that is
 * left out (it hasn't had the time), and so are drafts, Coming soon products and sample products.
 */
export function notSoldIn(books: any[], orders: any[], { days = REPORT_DAYS, now = Date.now() } = {}): { id: string; lastSaleDays: number | null }[] {
  const lastSale = new Map<string, number>();
  for (const o of orders || []) {
    if (!isCountedSale(o)) continue;
    const t = timeOf(o.createdAt || o.paidAt);
    for (const i of o.items || []) if (i?.id && t > (lastSale.get(i.id) || 0)) lastSale.set(i.id, t);
  }
  const since = now - days * DAY;
  return (books || [])
    .filter((b) => b && publicationState(b) === "published" && b.comingSoon !== true && !isExampleProduct(b))
    .filter((b) => { const made = timeOf(b.createdAt); return !made || made <= since; })
    .filter((b) => (lastSale.get(b.id) || 0) < since)
    .map((b) => ({ id: b.id, lastSaleDays: lastSale.has(b.id) ? Math.floor((now - (lastSale.get(b.id) as number)) / DAY) : null }))
    .sort((a, b) => (b.lastSaleDays ?? Infinity) - (a.lastSaleDays ?? Infinity));
}
