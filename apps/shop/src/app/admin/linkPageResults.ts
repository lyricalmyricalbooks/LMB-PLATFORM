// Marketing › Links: what the link page did over the last four weeks. Visits, taps, bookings and tickets are the server's
// counts (functions/linkPageStats.js); product orders are the paid ones that say they came through it
// (lib/visitSource.ts `recordLinkTap`). Pure, apart from the one request at the end.
import { auth } from "../../lib/firebase";
import { LINK_PLACES, LINK_RESULT_DAYS, linkPlace, type LinkPlace } from "../../shared/linkPage";
import { functionFetch } from "../lib/functionsBase";
import { cleanAcquisition } from "../lib/visitSource";
import { fromLinkPage } from "./orderAcquisition";
import { addDays, isRealPaidOrder, orderDay, refundedAmount, shopDayKey, type Order } from "./overview/overviewInsights";
import type { Bar } from "./riso/board";

type Sum = { count: number; soldMinor: number };
export type LinkCounts = {
  days: { day: string; visits: number; taps: number; cards: Record<string, number>; places: Record<string, number> }[];
  sales: Sum & { cards: Record<string, Sum>; places: Record<string, Sum> };
};
export type LinkLine = { id: string; count: number; sales: number; sold: number };
export type LinkResults = {
  visits: number; taps: number; sales: number; sold: number; orders: number; booked: number;
  /** Taps and sales by card, and visits and sales by place, busiest first. */
  cards: LinkLine[]; places: (LinkLine & { id: LinkPlace })[]; bars: Bar[];
};

/** The card a product order came from ("" = the page, but not which card), or null when it didn't come through it. */
export function linkOrder(order: Order): { card: string; place: LinkPlace } | null {
  const a = cleanAcquisition((order as Record<string, unknown>).acquisition);
  if (!a || !fromLinkPage(a)) return null;
  return { card: a.content || "", place: linkPlace(a.source) };
}

const dayName = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

/** `orders` null: they couldn't be read, so only the server's counts are known. */
export function linkResults(counts: LinkCounts, orders: Order[] | null, now = Date.now()): LinkResults {
  const today = shopDayKey(now), start = addDays(today, -(LINK_RESULT_DAYS - 1));
  const cards = new Map<string, LinkLine>(), places = new Map<string, LinkLine>();
  const at = (map: Map<string, LinkLine>, id: string) => { let one = map.get(id); if (!one) { one = { id, count: 0, sales: 0, sold: 0 }; map.set(id, one); } return one; };
  const days = counts.days.filter((d) => d.day >= start && d.day <= today);
  for (const d of days) {
    for (const [id, n] of Object.entries(d.cards)) at(cards, id).count += n;
    for (const [id, n] of Object.entries(d.places)) at(places, Object.hasOwn(LINK_PLACES, id) ? id : "other").count += n;
  }
  for (const [map, sums] of [[cards, counts.sales.cards], [places, counts.sales.places]] as const) {
    for (const [id, s] of Object.entries(sums)) { const one = at(map, id); one.sales += s.count; one.sold += s.soldMinor / 100; }
  }
  let ordered = 0, sold = counts.sales.soldMinor / 100;
  for (const order of orders || []) {
    const from = isRealPaidOrder(order) ? linkOrder(order) : null, day = from ? orderDay(order.createdAt) : "";
    if (!from || day < start || day > today) continue;
    const worth = Math.max(0, (Number(order.total) || 0) - refundedAmount(order));
    ordered += 1; sold += worth;
    for (const one of [from.card ? at(cards, from.card) : null, at(places, from.place)]) if (one) { one.sales += 1; one.sold += worth; }
  }
  const busiest = (map: Map<string, LinkLine>) => [...map.values()].sort((a, b) => b.count - a.count || b.sales - a.sales || a.id.localeCompare(b.id));
  const weeks = LINK_RESULT_DAYS / 7;
  const bars = Array.from({ length: weeks }, (_, i): Bar => {
    const from = addDays(start, i * 7), to = addDays(from, 6), last = i === weeks - 1;
    const value = days.reduce((sum, d) => (d.day >= from && d.day <= to ? sum + d.visits : sum), 0);
    return { key: from, value, strong: last, axis: last ? "Last 7 days" : dayName(from), tip: `${dayName(from)} to ${dayName(to)}: ${value.toLocaleString()} ${value === 1 ? "visit" : "visits"}` };
  });
  return {
    visits: days.reduce((sum, d) => sum + d.visits, 0), taps: days.reduce((sum, d) => sum + d.taps, 0), orders: ordered, booked: counts.sales.count, sales: ordered + counts.sales.count, sold,
    cards: busiest(cards), places: busiest(places) as LinkResults["places"], bars,
  };
}

/** One object so the admin fixture can swap in sample numbers. */
export const linkPageData = { counts: fromServer };
async function fromServer(): Promise<LinkCounts> {
  const idToken = await auth.currentUser?.getIdToken();
  const response = await functionFetch("createStripeCheckoutSession", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ action: "linkPageAdmin" }) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "These numbers couldn't be loaded.");
  return result;
}
