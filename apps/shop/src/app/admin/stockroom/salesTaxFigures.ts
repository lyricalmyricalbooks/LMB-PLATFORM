// Tax & Bookkeeping › Tax centre › Sales tax (round two, 24 December 2026): which return the page leads with, its three
// figures, what still needs a look before it goes, and the sales and costs behind it. Pure; SalesTaxView.tsx draws it, and
// every figure comes from salesTaxReturns.ts.
import { HST_RATE, homeProvince, costsMissingTax, costTaxRows, type OfficeReturn, type SavedReturn } from "./salesTaxReturns";
import type { BookkeepingOrderLine } from "../../../shared/bookkeeping";
import type { InPersonPart } from "@stockroom/bookkeeping-days.js";

type Row = Record<string, any>;

/** The return the page leads with: the oldest one late or due, else the one running now. In a past year, its last one. */
export function mainReturn(all: OfficeReturn[], year: string, thisYear: string): OfficeReturn | null {
  const oldest = (states: OfficeReturn["state"][]) => all.filter((r) => states.includes(r.state)).sort((a, b) => a.period.due.localeCompare(b.period.due))[0];
  if (year !== thisYear) { const own = all.filter((r) => r.period.end.startsWith(year)); return own.sort((a, b) => b.period.end.localeCompare(a.period.end) || b.netCents - a.netCents)[0] || null; }
  return oldest(["overdue", "due"]) || oldest(["nothing"]) || oldest(["upcoming"]) || all[0] || null;
}

const URGENT: Partial<Record<OfficeReturn["state"], number>> = { overdue: 0, filed: 1, due: 2, nothing: 3 };
/** The other returns: what is still owed first, then the newest. A past year shows its own, with anything still open. */
export function otherReturns(all: OfficeReturn[], main: OfficeReturn | null, year: string): OfficeReturn[] {
  return all.filter((r) => r.key !== main?.key && (r.period.end.startsWith(year) || r.period.start.startsWith(year) || r.state in URGENT))
    .sort((a, b) => (URGENT[a.state] ?? 9) - (URGENT[b.state] ?? 9) || b.period.end.localeCompare(a.period.end) || a.office.name.localeCompare(b.office.name));
}

export type TaxBox = { id: string; label: string; cents: number; /** The last one: what goes to the tax office. */ total?: boolean };
/** A return in three boxes at most. Whatever a line is called on the form, these always add up to the last one. */
export function taxBoxes(r: OfficeReturn): TaxBox[] {
  const net = r.netCents, total: TaxBox = { id: "net", label: net < 0 ? "Comes back to you" : r.changedCents ? "It comes to now" : r.saved.filedAt ? "You sent" : "You send", cents: Math.abs(net), total: true };
  const charged = r.lines.find((l) => l.id === "collected")?.cents ?? 0;
  // One state's or province's tax goes on whole: what was sold there says more than the same figure twice.
  if (r.office.id !== "ca-cra") return [{ id: "sold", label: "You sold there", cents: r.salesCents }, total];
  const less = charged - net;
  if (!less) return [{ id: "charged", label: r.quick ? "Your quick method share" : "You charged", cents: charged }, total];
  return [{ id: "charged", label: r.quick ? "Your quick method share" : "You charged", cents: charged }, { id: "less", label: less < 0 ? "Plus earlier changes" : r.quick ? "Less your credits" : "Less tax you paid", cents: Math.abs(less) }, total];
}

export type UntaxedCost = { id: string; date: string; desc: string; vendor: string; amount: number; currency: string; /** What the tax would be if the price has the home rate in it. */ guess: number; receipt: string };
/** The costs in a return with no tax typed in, biggest first, and about what is missing. */
export function untaxedCosts(tc: Row | null, r: OfficeReturn, settings: Row | null, currency: string): { rows: UntaxedCost[]; about: number } {
  if (r.office.id !== "ca-cra" || r.quick || r.saved.filedAt) return { rows: [], about: 0 };
  const ids = new Set(costsMissingTax(tc, r.period.start, r.period.end).ids);
  // Quebec's part here is the GST only; everywhere without HST the GST is what comes back.
  const rate = HST_RATE[homeProvince(settings)] || 5;
  const rows = ((tc?.businessExpenses || []) as Row[]).filter((e) => e && ids.has(String(e.id))).map((e) => {
    const amount = Number(e.origAmount ?? e.amount) || 0;
    return { id: String(e.id), date: String(e.date || ""), desc: String(e.desc || "A cost"), vendor: String(e.vendor || ""), amount, currency: String(e.origCurrency || e.currency || currency), guess: Math.round((amount * rate) / (100 + rate) * 100) / 100, receipt: String(e.receipt || "") };
  }).sort((a, b) => b.amount - a.amount);
  return { rows, about: rows.reduce((n, x) => n + x.guess, 0) };
}

/** Saves the tax typed on several costs at once. "none": the receipt shows no tax, so it is never asked about again. */
export function withCostTax(tc: Row | null, typed: Record<string, string>): Row {
  const rows = (Array.isArray(tc?.businessExpenses) ? tc!.businessExpenses : []) as Row[];
  return { ...(tc || {}), businessExpenses: rows.map((e) => {
    const v = e && typed[String(e.id)];
    if (!v) return e;
    if (v === "none") {
      const cleared: Row = { ...e, noTax: true };
      delete cleared.taxPaid;
      return cleared;
    }
    const n = Math.round(Number(v) * 100) / 100;
    return n > 0 && n < (Number(e.origAmount ?? e.amount) || 0) ? { ...e, taxPaid: n, noTax: false } : e;
  }) };
}

export type Behind = { id: string; date: string; name: string; cents: number; taxCents: number };
/** Every website sale and refund with tax in a period, each day's till and fair sales, and every cost whose tax comes back: what a return is made of. */
export function behindReturn(lines: BookkeepingOrderLine[], tc: Row | null, start: string, end: string, days: InPersonPart[] = []): { sales: Behind[]; costs: Behind[] } {
  const total = (taxes: Record<string, number> | undefined) => Object.values(taxes || {}).reduce((n, c) => n + c, 0);
  const sales = lines.map((l, i) => ({ id: `${l.kind}:${l.orderId}:${i}`, date: l.date, name: l.kind === "Refund" ? `Refund, order ${l.orderId}` : `Order ${l.orderId}`, cents: l.kind === "Refund" ? -(l.salesBackCents || 0) : l.salesCents - l.discountsCents, taxCents: l.kind === "Refund" ? -total(l.taxBack) : total(l.taxes) }));
  sales.push(...days.map((d) => ({ id: `till:${d.date}:${d.name}:${d.rate}`, date: d.date, name: `Till and fair sales, ${d.name}`, cents: d.salesCents, taxCents: d.taxCents })));
  const costs = costTaxRows(tc, start, end).map(({ cost, cents, taxCents }) => ({
    id: String(cost.id), date: String(cost.date), name: [cost.desc, cost.vendor].filter(Boolean).join(", ") || "A cost", cents, taxCents,
  }));
  const newest = (a: Behind, b: Behind) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
  return { sales: sales.sort(newest), costs: costs.sort(newest) };
}

/** The last day money was noted for a return, for "paid Jul 21". */
export const lastPaid = (s: SavedReturn): string => (s.payments || []).map((p) => String(p.at).slice(0, 10)).sort().at(-1) || "";

/** What a sent return said, else what it comes to now. */
export const sentOrNow = (r: OfficeReturn): number => (r.saved.filedAt ? r.saved.netCents ?? r.netCents : r.netCents);
