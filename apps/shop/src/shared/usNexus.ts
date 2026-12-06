// The US permit watch (Sales tax plan, step 8): each state's sales and order count shipped there, against the limit
// past which it asks an out-of-state seller for a sales tax permit (economic nexus). Shared by the Tax centre and the
// 8am email (functions/permitAlert.js). Pure.
import { regionsFor } from "./postalRegion";
import { shopCalendarDay } from "./shopTimeZone";
import type { SalesTaxSetup } from "./salesTaxSetup";

type Row = Record<string, any>;
const US_NAMES = new Map((regionsFor("United States") || []).map(([code, name]) => [name.toLowerCase(), code]));
const realPaid = (o: Row) => String(o?.paymentStatus || "").toLowerCase() === "paid" && !o.isTest && !o.sandboxPayment && !o.practice && !o.practiceOrder;
// On the server a date may be a stored timestamp (toDate), in the page an ISO string.
const when = (v: unknown) => (v && typeof (v as { toDate?: unknown }).toDate === "function" ? (v as { toDate: () => Date }).toDate().toISOString() : String(v || ""));
const orderDay = (o: Row) => when(o.paidAt || o.createdAt).slice(0, 10);
const orderNetCents = (o: Row) => Math.max(0, Math.round(((Number(o.subtotal) || 0) - (Number(o.discount) || 0)) * 100));

/** Sales over which a state asks an out-of-state seller to register (economic nexus, 2026); most states $100,000. */
export const US_NEXUS_CENTS: Record<string, number> = { AL: 250_000_00, CA: 500_000_00, MS: 250_000_00, NY: 500_000_00, TX: 500_000_00 };
export const NEXUS_DEFAULT_CENTS = 100_000_00;
/**
 * States that also count orders (2026): "or" states ask for a permit at 200 orders even under the sales limit; "and"
 * states only when both are passed (New York: more than 100 orders and $500,000; Connecticut: 200 and $100,000).
 * Illinois (1 Jan 2026) and Kentucky (1 Aug 2026) dropped their order count.
 */
export const US_NEXUS_ORDERS: Record<string, { orders: number; both?: true }> = Object.fromEntries([
  ...["AR", "DC", "GA", "HI", "MD", "MI", "MN", "NE", "NV", "NJ", "OH", "RI", "VT", "VA", "WV"].map((code) => [code, { orders: 200 }]),
  ["NY", { orders: 101, both: true }], ["CT", { orders: 200, both: true }],
]);
export type NexusLine = { code: string; name: string; cents: number; limit: number; over: boolean; permit: boolean;
  /** Orders shipped there in the busier of the two years, and the state's order count when it has one. */
  orders: number; orderLimit?: number; both?: boolean };

/**
 * The US permit watch: each state's sales (shipped there) this calendar year and last, against that state's limit.
 * States with a permit, or with no statewide sales tax, aren't watched. Lists states at three quarters of the limit or more.
 */
export function permitWatch(orders: Row[], setup: SalesTaxSetup | null | undefined, now: number, noTax: (code: string) => boolean): NexusLine[] {
  const year = shopCalendarDay(now).slice(0, 4);
  const last = String(Number(year) - 1);
  const permits = new Set((setup?.permits || []).map((p) => p.code));
  const by = new Map<string, Record<string, number>>();
  for (const o of orders || []) {
    if (!realPaid(o)) continue;
    const a = o?.customer?.address || {};
    if (!["us", "usa", "united states", "united states of america"].includes(String(a.country || "").trim().toLowerCase())) continue;
    const raw = String(a.state || "").trim();
    const code = /^[A-Za-z]{2}$/.test(raw) ? raw.toUpperCase() : US_NAMES.get(raw.toLowerCase()) || "";
    const y = orderDay(o).slice(0, 4);
    if (!code || (y !== year && y !== last)) continue;
    const m = by.get(code) || {};
    m[y] = (m[y] || 0) + orderNetCents(o);
    m[`n${y}`] = (m[`n${y}`] || 0) + 1;
    by.set(code, m);
  }
  const names = new Map(regionsFor("United States") || []);
  const out: (NexusLine & { share: number })[] = [];
  for (const [code, m] of by) {
    if (permits.has(code) || noTax(code)) continue;
    const cents = Math.max(m[year] || 0, m[last] || 0);
    const count = Math.max(m[`n${year}`] || 0, m[`n${last}`] || 0);
    const limit = US_NEXUS_CENTS[code] || NEXUS_DEFAULT_CENTS;
    const rule = US_NEXUS_ORDERS[code];
    const moneyShare = cents / limit;
    const orderShare = rule ? count / rule.orders : 0;
    const share = rule?.both ? Math.min(moneyShare, orderShare) : Math.max(moneyShare, orderShare);
    if (share >= 0.75) out.push({ code, name: names.get(code) || code, cents, limit, over: share >= 1, permit: false, orders: count, ...(rule ? { orderLimit: rule.orders, ...(rule.both ? { both: true } : {}) } : {}), share });
  }
  return out.sort((a, b) => b.share - a.share).map(({ share: _s, ...line }) => line);
}

/** How near a watched state is, in the measure nearer its limit: "$80,000 of $100,000", "180 of 200 orders", or both for an "and" state. */
export function nexusAmount(l: NexusLine, money: (cents: number) => string): string {
  const dollars = `${money(l.cents)} of ${money(l.limit)}`;
  if (!l.orderLimit) return dollars;
  const orders = `${l.orders} of ${l.orderLimit} orders`;
  if (l.both) return `${dollars} and ${orders}`;
  return l.orders / l.orderLimit > l.cents / l.limit ? orders : dollars;
}
