// Marketing › Campaign links: what each link brought in over the last four weeks. Visits are the front door's own counts
// (shared/campaignLinks.ts `days`); orders are the paid ones whose saved visit came through that link. Pure and tested.
import { CAMPAIGN_MEDIUM, type CampaignLink } from "../../shared/campaignLinks";
import { cleanAcquisition } from "../lib/visitSource";
import { addDays, isRealPaidOrder, orderDay, refundedAmount, shopDayKey, type Order } from "./overview/overviewInsights";
import type { Bar } from "./riso/board";

export const CAMPAIGN_WEEKS = 4;
export type CampaignRow = { link: CampaignLink; visits: number; orders: number; sold: number };
export type CampaignBoard = { rows: CampaignRow[]; visits: number; bars: Bar[]; best: CampaignRow | null };

/** The link an order came through, or "". */
export function campaignOf(order: Order): string {
  const a = cleanAcquisition((order as Record<string, unknown>).acquisition);
  return a?.medium === CAMPAIGN_MEDIUM && a.campaign ? a.campaign : "";
}

const dayName = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).replace(".", "");

/** `orders` null: they couldn't be read, so only the visits are known. Best sellers first, then the most opened. */
export function campaignBoard(links: CampaignLink[], orders: Order[] | null, now = Date.now()): CampaignBoard {
  const today = shopDayKey(now);
  const start = addDays(today, -(CAMPAIGN_WEEKS * 7 - 1));
  const rows = links.map((link): CampaignRow => ({
    link, orders: 0, sold: 0, visits: Object.entries(link.days).reduce((sum, [day, n]) => (day >= start && day <= today ? sum + n : sum), 0),
  }));
  const bySlug = new Map(rows.map((r) => [r.link.slug, r]));
  for (const order of orders || []) {
    if (!isRealPaidOrder(order)) continue;
    const row = bySlug.get(campaignOf(order));
    const day = row ? orderDay(order.createdAt) : "";
    // A new link may take the address of one that was deleted; the old one's orders aren't its own.
    if (!row || !day || day < start || day > today || (row.link.createdAt && day < shopDayKey(Date.parse(row.link.createdAt)))) continue;
    row.orders += 1;
    row.sold += Math.max(0, (Number(order.total) || 0) - refundedAmount(order));
  }
  rows.sort((a, b) => b.orders - a.orders || b.sold - a.sold || b.visits - a.visits || b.link.createdAt.localeCompare(a.link.createdAt));
  const bars = Array.from({ length: CAMPAIGN_WEEKS }, (_, i): Bar => {
    const from = addDays(start, i * 7);
    const to = addDays(from, 6);
    const value = links.reduce((sum, link) => sum + Object.entries(link.days).reduce((n, [day, v]) => (day >= from && day <= to ? n + v : n), 0), 0);
    const last = i === CAMPAIGN_WEEKS - 1;
    return { key: from, value, axis: last ? "Last 7 days" : dayName(from), strong: last, tip: `${dayName(from)} to ${dayName(to)}: ${value.toLocaleString("en-CA")} ${value === 1 ? "visit" : "visits"}` };
  });
  return { rows, bars, visits: bars.reduce((sum, b) => sum + b.value, 0), best: rows[0] || null };
}

/** "1 in 15 visits became an order". */
export function campaignRate({ visits, orders }: Pick<CampaignRow, "visits" | "orders">): string {
  if (!visits && !orders) return "Nobody has opened it yet";
  if (!orders) return `${visits.toLocaleString("en-CA")} ${visits === 1 ? "visit" : "visits"}, no orders yet`;
  if (orders * 2 > visits) return `${orders.toLocaleString("en-CA")} ${orders === 1 ? "order" : "orders"} from it`;
  return `1 in ${Math.round(visits / orders).toLocaleString("en-CA")} visits became an order`;
}
