import { isOwnOrder } from "../../lib/ownerDevice";
import { isRealPaidOrder, orderDay, refundedAmount } from "../overview/overviewInsights";
import { keptShare } from "../reports/reportModel";

export type CohortRow = {
  cohortMonth: string;
  size: number;
  retention: { m0: number; m1: number; m2: number; m3: number; m6: number };
};

export type LtvMetrics = {
  uniqueCustomers: number;
  repeatCustomers: number;
  repeatRatePct: number;
  avgLtv: number;
  /** What someone who came back has spent, and someone who bought once. */
  avgRepeat: number;
  avgOnce: number;
  avgOrdersPerCustomer: number;
  avgDaysToSecondOrder: number | null;
  topDecileRevenueSharePct: number;
};

export type ProductMarginRow = {
  id: string;
  title: string;
  units: number;
  revenue: number;
  cogs: number;
  profit: number;
  marginPct: number;
};

export type MarginSummary = {
  grossRevenue: number;
  totalCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  byProduct: ProductMarginRow[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function isEligibleOrder(order: any): boolean {
  if (!order) return false;
  // The page's own rule: paid for, and not the owner trying the checkout.
  if (!isRealPaidOrder(order) || isOwnOrder(order)) return false;
  // Test and practice purchases are rehearsals: they never count as customers, revenue or profit.
  if (order.sandboxPayment === true || order.practice === true || order.practiceOrder === true) return false;
  if (order.test === true || order.sandbox === true) return false;
  if (order.status === "cancelled" || order.status === "refunded") return false;
  return true;
}

function orderDateMs(order: any): number | null {
  const raw = order?.createdAt || order?.paidAt || "";
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const ms = Date.parse(String(raw));
  return Number.isFinite(ms) ? ms : null;
}

/** The month on the shop's own calendar: an order late on the 31st stays in its month. */
const monthKey = (order: any): string => {
  const raw = order?.createdAt || order?.paidAt || "";
  return orderDay(typeof raw === "number" ? new Date(raw).toISOString() : raw).slice(0, 7);
};

function monthDiff(fromYm: string, toYm: string): number {
  const [fy, fm] = fromYm.split("-").map(Number);
  const [ty, tm] = toYm.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

/** What the shop kept of an order: what was paid, less anything given back. */
function orderRevenue(order: any): number {
  const raw = Number(order?.total ?? order?.amount ?? order?.subtotal ?? 0);
  return Number.isFinite(raw) && raw > 0 ? Math.max(0, raw - refundedAmount(order)) : 0;
}

function customerKey(order: any): string {
  return String(order?.customer?.email || order?.email || order?.customerEmail || "").trim().toLowerCase();
}

/** Builds monthly customer acquisition & retention cohorts (m0=100%, m1, m2, m3, m6). */
export function buildRetentionCohorts(orders: any[]): CohortRow[] {
  const byCustomer = new Map<string, Set<string>>();
  const firstMonth = new Map<string, string>();

  for (const order of orders || []) {
    if (!isEligibleOrder(order)) continue;
    const email = customerKey(order);
    const ms = orderDateMs(order);
    if (!email || ms === null) continue;
    const ym = monthKey(order);
    if (!byCustomer.has(email)) byCustomer.set(email, new Set());
    byCustomer.get(email)!.add(ym);
    const prev = firstMonth.get(email);
    if (!prev || ym < prev) firstMonth.set(email, ym);
  }

  const cohorts = new Map<string, string[]>();
  for (const [email, ym] of firstMonth.entries()) {
    if (!cohorts.has(ym)) cohorts.set(ym, []);
    cohorts.get(ym)!.push(email);
  }

  return [...cohorts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([cohortMonth, emails]) => {
      const size = emails.length;
      const pctAt = (offset: number) => {
        let hits = 0;
        for (const email of emails) {
          const months = byCustomer.get(email)!;
          for (const m of months) {
            if (monthDiff(cohortMonth, m) === offset) {
              hits += 1;
              break;
            }
          }
        }
        return size > 0 ? round2((hits / size) * 100) : 0;
      };
      return {
        cohortMonth,
        size,
        retention: {
          m0: 100,
          m1: pctAt(1),
          m2: pctAt(2),
          m3: pctAt(3),
          m6: pctAt(6),
        },
      };
    });
}

/** Computes repeat-purchase rate, average LTV, average orders per customer, days to 2nd order, and top-10% revenue concentration. */
export function computeLtvMetrics(orders: any[]): LtvMetrics {
  const customers = new Map<string, { revenue: number; dates: number[] }>();
  for (const order of orders || []) {
    if (!isEligibleOrder(order)) continue;
    const email = customerKey(order);
    const ms = orderDateMs(order);
    if (!email || ms === null) continue;
    const entry = customers.get(email) || { revenue: 0, dates: [] };
    entry.revenue += orderRevenue(order);
    entry.dates.push(ms);
    customers.set(email, entry);
  }

  const uniqueCustomers = customers.size;
  if (!uniqueCustomers) {
    return {
      uniqueCustomers: 0,
      repeatCustomers: 0,
      repeatRatePct: 0,
      avgLtv: 0,
      avgRepeat: 0,
      avgOnce: 0,
      avgOrdersPerCustomer: 0,
      avgDaysToSecondOrder: null,
      topDecileRevenueSharePct: 0,
    };
  }

  let repeatCustomers = 0;
  let totalRevenue = 0;
  let totalOrders = 0;
  let repeatRevenue = 0;
  const daysToSecond: number[] = [];
  const revenues: number[] = [];

  for (const c of customers.values()) {
    c.dates.sort((a, b) => a - b);
    totalRevenue += c.revenue;
    totalOrders += c.dates.length;
    revenues.push(c.revenue);
    if (c.dates.length >= 2) {
      repeatCustomers += 1;
      repeatRevenue += c.revenue;
      daysToSecond.push((c.dates[1] - c.dates[0]) / 86_400_000);
    }
  }

  revenues.sort((a, b) => b - a);
  const topCount = Math.max(1, Math.ceil(uniqueCustomers * 0.1));
  const topRev = revenues.slice(0, topCount).reduce((s, n) => s + n, 0);

  return {
    uniqueCustomers,
    repeatCustomers,
    repeatRatePct: round2((repeatCustomers / uniqueCustomers) * 100),
    avgLtv: round2(totalRevenue / uniqueCustomers),
    avgRepeat: repeatCustomers ? round2(repeatRevenue / repeatCustomers) : 0,
    avgOnce: uniqueCustomers > repeatCustomers ? round2((totalRevenue - repeatRevenue) / (uniqueCustomers - repeatCustomers)) : 0,
    avgOrdersPerCustomer: round2(totalOrders / uniqueCustomers),
    avgDaysToSecondOrder: daysToSecond.length
      ? round2(daysToSecond.reduce((s, n) => s + n, 0) / daysToSecond.length)
      : null,
    topDecileRevenueSharePct: totalRevenue > 0 ? round2((topRev / totalRevenue) * 100) : 0,
  };
}

/** Product and total profit: what the shop kept for the goods after discounts and refunds, less their cost prices. */
export function computeMarginAnalytics(orders: any[], booksById: Record<string, any> = {}): MarginSummary {
  const byProd = new Map<string, ProductMarginRow>();
  let grossRevenue = 0;
  let totalCogs = 0;

  for (const order of orders || []) {
    if (!isEligibleOrder(order)) continue;
    const share = keptShare(order);
    for (const item of order.items || []) {
      if (!item || !item.id) continue;
      const qty = Math.max(1, Math.floor(Number(item.quantity || item.qty) || 1));
      const unitPrice = Math.max(0, Number(item.price) || 0);
      const rev = round2(unitPrice * qty * share);
      const book = booksById[item.id];
      const unitCost = Math.max(0, Number(book?.costPrice ?? book?.wholesaleCost ?? 0) || 0);
      const cogs = round2(unitCost * qty);
      grossRevenue = round2(grossRevenue + rev);
      totalCogs = round2(totalCogs + cogs);

      const cur = byProd.get(item.id) || {
        id: item.id,
        title: String(item.title || book?.title || item.id),
        units: 0,
        revenue: 0,
        cogs: 0,
        profit: 0,
        marginPct: 0,
      };
      cur.units += qty;
      cur.revenue = round2(cur.revenue + rev);
      cur.cogs = round2(cur.cogs + cogs);
      cur.profit = round2(cur.revenue - cur.cogs);
      cur.marginPct = cur.revenue > 0 ? round2((cur.profit / cur.revenue) * 100) : 0;
      byProd.set(item.id, cur);
    }
  }

  const grossProfit = round2(grossRevenue - totalCogs);
  const grossMarginPct = grossRevenue > 0 ? round2((grossProfit / grossRevenue) * 100) : 0;
  return {
    grossRevenue,
    totalCogs,
    grossProfit,
    grossMarginPct,
    byProduct: [...byProd.values()].sort((a, b) => b.profit - a.profit),
  };
}

function csvCell(value: unknown): string {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function cohortsToCsv(rows: CohortRow[]): string {
  const header = ["Cohort", "Customers", "M0 %", "M1 %", "M2 %", "M3 %", "M6 %"].map(csvCell).join(",");
  const lines = rows.map((r) =>
    [r.cohortMonth, r.size, r.retention.m0, r.retention.m1, r.retention.m2, r.retention.m3, r.retention.m6]
      .map(csvCell)
      .join(","),
  );
  return [header, ...lines].join("\n");
}

export function marginsToCsv(summary: MarginSummary): string {
  const header = ["Product ID", "Title", "Units", "Revenue", "COGS", "Gross Profit", "Margin %"].map(csvCell).join(",");
  const lines = summary.byProduct.map((p) =>
    [p.id, p.title, p.units, p.revenue.toFixed(2), p.cogs.toFixed(2), p.profit.toFixed(2), p.marginPct]
      .map(csvCell)
      .join(","),
  );
  return [header, ...lines].join("\n");
}
