// What each place brought in over the last four weeks: visits from the shop's own daily counts, sales from the source
// saved on each paid order. Pure and tested. Sales are what was kept, less refunds.
import { analyticsKey } from "../../lib/analyticsKeys";
import { cleanAcquisition } from "../../lib/visitSource";
import { addDays, isRealPaidOrder, orderDay, refundedAmount, shopDayKey, type Order } from "../overview/overviewInsights";
import type { Bar } from "../riso/board";
import { MARKETS, type Market } from "./market";
import { PLACES, type Place } from "./places";

export const SALES_WEEKS = 4;
type Seller = Place | Market;
const ALL: Seller[] = [...PLACES, ...MARKETS];
export type PlaceSales = { place: Seller; visits: number; orders: number; sold: number; bars: Bar[] };
export type ChannelSales = { rows: PlaceSales[]; sold: number; orders: number; of: (id: Seller["id"]) => PlaceSales };

const PLACE_OF = new Map(ALL.flatMap((p) => p.sources.map((s) => [s, p.id] as const)));
export const placeOfSource = (source: unknown): Seller["id"] | undefined => PLACE_OF.get(analyticsKey(String(source ?? "").trim().toLowerCase()));
/** The first and last day the page counts, in the shop's own time. */
export const salesWindow = (now = Date.now()) => ({ from: addDays(shopDayKey(now), -(SALES_WEEKS * 7 - 1)), to: shopDayKey(now) });
const dayName = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).replace(".", "");

/** `daily` are the shop's traffic days. Rows come best sellers first, then most visited; `rows` holds only places that brought someone. */
export function channelSales(orders: Order[], daily: Array<Record<string, any>>, now = Date.now()): ChannelSales {
  const { from, to } = salesWindow(now);
  const byWeek = new Map(ALL.map((p) => [p.id, Array<number>(SALES_WEEKS).fill(0)]));
  const all = new Map(ALL.map((place) => [place.id, { place, visits: 0, orders: 0, sold: 0, bars: [] } as PlaceSales]));
  const starts = Array.from({ length: SALES_WEEKS }, (_, i) => addDays(from, i * 7));
  for (const row of daily) {
    const day = String(row.date || row.id || "");
    if (day < from || day > to) continue;
    const week = starts.filter((s) => s <= day).length - 1;
    for (const [source, n] of Object.entries(row.sources || {})) {
      const id = placeOfSource(source);
      if (id) byWeek.get(id)![week] += Number(n) || 0;
    }
  }
  for (const order of orders) {
    if (!isRealPaidOrder(order)) continue;
    const day = orderDay(order.createdAt);
    if (!day || day < from || day > to) continue;
    const o = order as Record<string, any>;
    const id = placeOfSource(cleanAcquisition(o.acquisition)?.source) || placeOfSource(o.referralSource);
    if (!id) continue;
    const row = all.get(id)!;
    row.orders += 1;
    row.sold += Math.max(0, (Number(order.total) || 0) - refundedAmount(order));
  }
  for (const [id, row] of all) {
    const weeks = byWeek.get(id)!;
    row.visits = weeks.reduce((a, b) => a + b, 0);
    row.bars = weeks.map((value, i) => {
      const last = i === SALES_WEEKS - 1;
      return { key: starts[i], value, strong: last, axis: last ? "Last 7 days" : dayName(starts[i]), tip: `${dayName(starts[i])} to ${dayName(addDays(starts[i], 6))}: ${value.toLocaleString("en-CA")} ${value === 1 ? "visit" : "visits"}` };
    });
  }
  const rows = [...all.values()].filter((r) => r.visits || r.orders).sort((a, b) => b.sold - a.sold || b.orders - a.orders || b.visits - a.visits);
  return { rows, sold: rows.reduce((n, r) => n + r.sold, 0), orders: rows.reduce((n, r) => n + r.orders, 0), of: (id) => all.get(id)! };
}
