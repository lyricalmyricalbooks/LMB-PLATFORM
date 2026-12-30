// Tax & Bookkeeping › Expenses (round two, 24 December 2026): every cost of a period as one line, whatever it was logged on,
// and what each category came to beside the limit the owner set for the year. The lines are the ledger's own rows, so the
// total here is the total everywhere else. Limits live in the Tax centre's `costLimits` ({ "2026": { "Travel": 2000 } }).
import { roundCents as cents } from "@stockroom/money.js";
import { deductibleRate } from "@stockroom/deductibility.js";

import { bigOf, type BigPurchase } from "./bigPurchases";
import { isAutoLine } from "./cardFees";
import type { ExpenseLine } from "./moneyReports";
import { receiptsOf } from "./taxLedger";

type Row = Record<string, any>;

export type CostLine = {
  key: string; id: string; /** "business" lines can change here; a product's own live on the product; "auto" (card fees) count by themselves. */
  scope: "business" | "item" | "auto"; itemId: string; itemTitle: string;
  date: string; desc: string; vendor: string; cat: string; trip: string; ref: string;
  /** In the shop's currency; 0 while its rate is missing. */ base: number; noRate: boolean; amount: number; currency: string;
  taxPaid: number; /** How much of it counts for income tax: 0.5 for meals. */ counts: number;
  receipt: ExpenseLine["receipt"]; receipts: string[]; big: BigPurchase | null;
  /** From a repeating cost or a posted parcel: never asked about as logged twice with another of its kind. */ made: string;
};

/** The period's costs, newest first. `rows`: the ledger's rows for the period; `lines`: `expensesModel(...).lines`. */
export function costLines(rows: Row[], lines: ExpenseLine[], taxCenter: Row | null, states: Record<string, Row>): CostLine[] {
  const seen = new Map(lines.map((l) => [l.scope === "item" ? `item:${l.itemId}:${l.id}` : `biz:${l.id}`, l]));
  const saved = new Map<string, Row>((Array.isArray(taxCenter?.businessExpenses) ? taxCenter!.businessExpenses : []).map((e: Row) => [String(e?.id), e]));
  const own = new Map<string, Map<string, Row>>();
  const rawOf = (r: Row): Row => {
    if (r.sourceType === "businessExpense") return saved.get(String(r.itemId)) || {};
    const book = String(r.sourceId);
    if (!own.has(book)) own.set(book, new Map((states[book]?.expenses || []).map((e: Row) => [String(e?.id), e])));
    return own.get(book)!.get(String(r.itemId)) || {};
  };
  const out: CostLine[] = [];
  rows.forEach((r, i) => {
    if (r.isIncome || (r.sourceType !== "businessExpense" && r.sourceType !== "bookExpense")) return;
    const raw = rawOf(r), item = r.sourceType === "bookExpense";
    const line = seen.get(item ? `item:${r.sourceId}:${r.itemId}` : `biz:${r.itemId}`);
    const auto = isAutoLine(r) || String(r.itemId || "").startsWith("card-fees-");
    out.push({
      key: `${item ? `item:${r.sourceId}` : "biz"}:${r.itemId ?? i}`, id: String(r.itemId ?? ""), scope: auto ? "auto" : item ? "item" : "business",
      itemId: item ? String(r.sourceId) : "", itemTitle: line?.itemTitle || "", date: String(r.date || "").slice(0, 10),
      desc: String(raw.desc || (item ? line?.desc : r.desc) || r.desc || ""), vendor: String(raw.vendor || ""), cat: String(r.cat || "Other"), trip: String(raw.trip || ""), ref: String(raw.ref || ""),
      base: Number(r.baseAmount) || 0, noRate: !!r.hasRateError, amount: Number(r.origAmount) || 0, currency: String(r.origCurrency || ""),
      taxPaid: Number(raw.taxPaid) || 0, counts: deductibleRate(String(r.cat || "")), receipt: auto ? "exempt" : line?.receipt || "exempt", receipts: receiptsOf(raw), big: item ? null : bigOf(raw),
      made: raw.shippingOrderNumber ? `ship:${raw.shippingOrderNumber}` : raw.recurringId || raw.fromRecurring || raw.subscriptionId ? "repeat" : "",
    });
  });
  return out;
}

export type Limits = Record<string, number>;
/** The limits the owner set for a year. */
export function limitsOf(tc: Row | null, year: string): Limits {
  const l = tc?.costLimits?.[year];
  if (!l || typeof l !== "object") return {};
  return Object.fromEntries(Object.entries(l as Row).filter(([, n]) => Number(n) > 0).map(([k, n]) => [k, Number(n)]));
}
/** The Tax centre with one year's limits; a category left empty has none. */
export function saveLimits(tc: Row | null, year: string, limits: Limits): Row {
  // Every category named before stays named (as null), so a limit taken off here isn't brought back by another device.
  const was = Object.keys(tc?.costLimits?.[year] || {});
  const next = Object.fromEntries([...was.map((k) => [k, null]), ...Object.entries(limits).filter(([, n]) => n > 0).map(([k, n]) => [k, cents(n)])]);
  return { ...(tc || {}), costLimits: { ...(tc?.costLimits || {}), [year]: next } };
}

export type CategoryBar = { name: string; spent: number; limit: number; /** Money past the limit, 0 when inside it. */ over: number; /** Within a tenth of the limit. */ near: boolean };
/** Every category with money or a limit, the most spent first. Big purchases aren't running costs, so they stay out. */
export function categoryBars(lines: CostLine[], limits: Limits): CategoryBar[] {
  const by = new Map<string, number>();
  for (const l of lines) if (!l.big) by.set(l.cat, (by.get(l.cat) || 0) + l.base);
  for (const name of Object.keys(limits)) if (!by.has(name)) by.set(name, 0);
  return [...by].map(([name, n]) => {
    const spent = cents(n), limit = limits[name] || 0, over = limit > 0 && spent > limit ? cents(spent - limit) : 0;
    return { name, spent, limit, over, near: limit > 0 && !over && spent >= limit * 0.9 };
  }).filter((b) => b.spent > 0 || b.limit > 0).sort((a, b) => b.spent - a.spent || b.limit - a.limit);
}

/** The bars the card has room for: the biggest ones, any over its limit, and the rest added up. */
export function shownBars(bars: CategoryBar[], room = 8): { shown: CategoryBar[]; rest: { count: number; spent: number } | null } {
  if (bars.length <= room) return { shown: bars, rest: null };
  const must = new Set(bars.filter((b) => b.over > 0).slice(0, room - 1).map((b) => b.name));
  for (const b of bars) if (must.size < room - 1) must.add(b.name);
  const left = bars.filter((b) => !must.has(b.name));
  return { shown: bars.filter((b) => must.has(b.name)), rest: { count: left.length, spent: cents(left.reduce((n, b) => n + b.spent, 0)) } };
}

/** A starting limit from what a category came to the year before, rounded up to a tidy number. */
export const tidyLimit = (spent: number) => { const step = spent >= 5000 ? 500 : spent >= 1000 ? 100 : spent >= 100 ? 50 : 10; return Math.ceil(spent / step) * step; };
