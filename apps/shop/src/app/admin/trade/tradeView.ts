// Customers › Trade accounts: what the page shows, worked out from the shops the owner approved and the orders they
// placed. Pure.
import type { TradeRules, TradeStep } from "../../../shared/tradeRules";
import { cleanTradeRules, countsAsTradeOrder, tradeLadder } from "../../../shared/tradeRules";
import { invoiceOpen, invoiceOverdue } from "../invoices";
import { bookTakings } from "../salesList";
import type { Bar } from "../riso/board";
import { monthBars } from "../riso/monthBars";

export type TradeStatus = "approved" | "paused" | "asked";
/** One stockists/{email} record: a shop that pays trade prices, or one that asked to. */
export type TradeShop = { id: string; name: string; status: TradeStatus; createdAt: string; terms?: number; note?: string; toldAt?: string | null };
export type TradeRow = TradeShop & {
  terms: number; orders: number; lastAt: string; minor: number;
  /** Still to be paid on invoices, and how many days the oldest one is late (0 = none is). */
  owedMinor: number; lateDays: number;
};
export type TradeTab = "shops" | "asked" | "owes";

const DAY = 86_400_000;
const minorOf = (n: number) => Math.round((Number(n) || 0) * 100);

/** Every shop with its orders added up, the one that buys the most first; those asking, the longest wait first. */
export function tradeRows(shops: TradeShop[], orders: any[], now = Date.now()): TradeRow[] {
  const byShop = new Map<string, any[]>();
  for (const o of orders) if (o?.stockistId && countsAsTradeOrder(o)) byShop.set(o.stockistId, [...(byShop.get(o.stockistId) || []), o]);
  return shops.map((s) => {
    const own = byShop.get(s.id) || [];
    const late = own.filter((o) => invoiceOverdue(o, now)).map((o) => Math.max(1, Math.floor((now - Date.parse(o.invoice.dueAt)) / DAY)));
    return {
      ...s, name: String(s.name || s.id), terms: Math.max(0, Math.floor(Number(s.terms) || 0)), orders: own.length,
      lastAt: own.reduce((last, o) => (String(o.createdAt || "") > last ? String(o.createdAt) : last), ""),
      minor: own.reduce((n, o) => n + minorOf(bookTakings(o)), 0),
      owedMinor: own.filter(invoiceOpen).reduce((n, o) => n + minorOf(o.total), 0), lateDays: Math.max(0, ...late),
    };
  }).sort((a, b) => b.minor - a.minor || (a.status === "asked" && b.status === "asked" ? a.createdAt.localeCompare(b.createdAt) : a.name.localeCompare(b.name)));
}

export const inTab = (r: TradeRow, tab: TradeTab): boolean => (tab === "asked" ? r.status === "asked" : r.status !== "asked" && (tab === "shops" || r.owedMinor > 0));
export function shownTrade(rows: TradeRow[], tab: TradeTab, search: string): TradeRow[] {
  const words = search.trim().toLowerCase();
  return rows.filter((r) => inTab(r, tab) && (!words || `${r.name} ${r.id}`.toLowerCase().includes(words)));
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { month: "long", day: "numeric", ...(new Date(iso).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
export const termsWords = (days: number): string => (days > 0 ? `Pays in ${days} days` : "Pays by card");
/** The line that says how a shop is doing: a late invoice first, then money owed, then its orders. */
export function standing(r: TradeRow, money: (minor: number) => string): { text: string; warn?: boolean } {
  if (r.status === "asked") return { text: Number.isFinite(Date.parse(r.createdAt)) ? `Asked on ${day(r.createdAt)}` : "Asked to join" };
  if (r.lateDays) return { text: `Invoice ${r.lateDays} ${r.lateDays === 1 ? "day" : "days"} late`, warn: true };
  if (r.status === "paused") return { text: "Paused, pays your normal prices" };
  if (r.owedMinor) return { text: `Owes you ${money(r.owedMinor)}` };
  return { text: r.orders ? `${r.orders} ${r.orders === 1 ? "order" : "orders"}, last on ${day(r.lastAt)}` : "No orders yet" };
}

/** The last six months of trade orders; empty until two months hold something. */
export function tradeBars(rows: TradeRow[], orders: any[], money: (minor: number) => string, now = new Date()): Bar[] {
  const known = new Set(rows.map((r) => r.id));
  const bars = monthBars(orders.filter((o) => known.has(o?.stockistId) && countsAsTradeOrder(o)).map((o) => ({ at: String(o.createdAt || ""), minor: minorOf(bookTakings(o)) })), money, now);
  // The figure stands over this month's bar, and would lie across a taller one beside it.
  const clear = bars.slice(-3).every((b) => b.value <= (bars.at(-1)?.value || 0));
  return bars.map((b) => (b.strong && b.value > 0 && clear ? { ...b, label: money(b.value) } : b));
}

export const stepWords = (s: TradeStep): string => (s.minQty <= 1 ? "any amount" : `${s.minQty} or more of one thing`);
export const ladderOf = tradeLadder;
export function minimumWords(r: TradeRules, money: (minor: number) => string): { big: string; note: string } {
  const first = minorOf(r.minFirst), next = minorOf(r.minNext);
  if (!first && !next) return { big: "None", note: "Shops can order as little as they like." };
  if (first === next) return { big: money(first), note: "Every time, before shipping and tax." };
  if (!first) return { big: money(next), note: "From the second order on." };
  return { big: money(first), note: next ? `The first time. Then ${money(next)}.` : "The first time. Then any amount." };
}

/** The Change dialog's boxes, as typed. */
export type RulesForm = { percentOff: string; steps: Array<{ minQty: string; percentOff: string }>; minFirst: string; minNext: string; asks: boolean };
const box = (n: number) => (n > 0 ? String(n) : "");
export const formOf = (r: TradeRules): RulesForm => ({
  percentOff: box(r.percentOff), minFirst: box(r.minFirst), minNext: box(r.minNext), asks: r.asks,
  steps: [0, 1].map((i) => ({ minQty: box(r.steps[i]?.minQty || 0), percentOff: box(r.steps[i]?.percentOff || 0) })),
});
const typed = (v: string) => (v.trim() ? Number(v) : 0);
/** What to fix before the rules can be saved (by box), or the clean rules. Says it out loud instead of dropping a step quietly. */
export function readRules(f: RulesForm): { rules: TradeRules; problems: Record<string, string> } {
  const problems: Record<string, string> = {};
  const whole = (key: string, v: string, most: number, words: string) => { const n = typed(v); if (!(Number.isInteger(n) && n >= 0 && n <= most)) problems[key] = words; return n; };
  const percentOff = whole("percentOff", f.percentOff, 90, "A whole number up to 90");
  let before = { minQty: 1, percentOff };
  const steps = f.steps.flatMap((s, i) => {
    if (!s.minQty.trim() && !s.percentOff.trim()) return [];
    const step = { minQty: whole(`qty${i}`, s.minQty, 99, "A whole number up to 99"), percentOff: whole(`off${i}`, s.percentOff, 90, "A whole number up to 90") };
    if (!problems[`qty${i}`] && step.minQty <= before.minQty) problems[`qty${i}`] = `More than ${before.minQty}`;
    if (!problems[`off${i}`] && step.percentOff <= before.percentOff) problems[`off${i}`] = `More than ${before.percentOff}`;
    before = step;
    return [step];
  });
  for (const key of ["minFirst", "minNext"] as const) { const n = typed(f[key]); if (!(n >= 0 && n <= 100_000)) problems[key] = "An amount, or leave it empty"; }
  return { rules: cleanTradeRules({ percentOff, steps, minFirst: typed(f.minFirst), minNext: typed(f.minNext), asks: f.asks }), problems };
}

export const validEmail = (v: string) => /^[^\s/@]+@[^\s/@]+\.[^\s/@]{2,}$/.test(v) && v.length <= 254;
