// Discounts › what each one brought in: the paid orders that used it, the money they kept, who was new, and the few
// discounts worth a look. Pure and tested. Money follows the Overview rule (paid, less refunds).
import { addDays, isRealPaidOrder, orderDay, refundedAmount } from "./overview/overviewInsights";
import { discountState, today } from "./discountState";
import { shopDayLabel } from "./discountDescribe";
import type { Bar } from "./riso/board";

const kept = (o: any) => Math.max(0, (Number(o.total) || 0) - refundedAmount(o));
const emailOf = (o: any) => String(o?.customer?.email || "").trim().toLowerCase();
const codeOf = (v: any) => String(v?.code || "").trim().toUpperCase();

/** An order used this discount: by its id, or by its code on orders from before ids were kept. */
export function usedBy(o: any, d: any): boolean {
  const a = o?.appliedDiscount;
  if (!a) return false;
  if (a.id) return a.id === d.id;
  return d.method !== "automatic" && !!codeOf(d) && codeOf(a) === codeOf(d);
}

export type DiscountResults = {
  /** Newest first. */
  orders: any[];
  revenue: number; given: number; average: number;
  /** People whose first order here was one of these. */
  newPeople: number;
};

/** Every discount's results, by discount id. */
export function discountResults(discounts: readonly any[], orders: readonly any[]): Map<string, DiscountResults> {
  const paid = orders.filter(isRealPaidOrder).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const first = new Map<string, string>();
  for (const o of paid) if (emailOf(o)) first.set(emailOf(o), o.id); // Newest first, so the last one written is their first.
  const withOne = paid.filter((o) => o.appliedDiscount);
  return new Map(discounts.map((d) => {
    const mine = withOne.filter((o) => usedBy(o, d));
    const revenue = mine.reduce((n, o) => n + kept(o), 0);
    return [d.id, {
      orders: mine, revenue, given: mine.reduce((n, o) => n + (Number(o.discount) || 0), 0), average: mine.length ? revenue / mine.length : 0,
      newPeople: mine.filter((o) => first.get(emailOf(o)) === o.id).length,
    }];
  }));
}

/** What an order without any discount comes to on average; null under five of them. */
export function averageWithout(orders: readonly any[]): number | null {
  const plain = orders.filter((o) => isRealPaidOrder(o) && !o.appliedDiscount);
  return plain.length < 5 ? null : plain.reduce((n, o) => n + kept(o), 0) / plain.length;
}

/** Sales with a discount in each of the last twelve weeks, this one last, and the totals the tile says. */
export function discountWeeks(orders: readonly any[], money: (n: number) => string, now: string = today()) {
  const used = orders.filter((o) => isRealPaidOrder(o) && o.appliedDiscount);
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const to = addDays(now, -7 * (11 - i)), from = addDays(to, -6);
    const mine = used.filter((o) => { const k = orderDay(o.createdAt); return k !== "" && k >= from && k <= to; });
    return { from, to, value: mine.reduce((n, o) => n + kept(o), 0), orders: mine.length, given: mine.reduce((n, o) => n + (Number(o.discount) || 0), 0) };
  });
  const bars: Bar[] = weeks.map((w, i) => ({
    key: w.from, value: w.value, tip: `${shopDayLabel(w.from, false)} to ${shopDayLabel(w.to, false)}: ${money(w.value)}`, strong: i === 11,
    axis: i === 0 ? shopDayLabel(w.from, false) : i === 11 ? "This week" : undefined,
  }));
  const sum = (k: "value" | "orders" | "given") => weeks.reduce((n, w) => n + w[k], 0);
  return { bars, revenue: sum("value"), orders: sum("orders"), given: sum("given") };
}

export type Nudge = { id: string; why: "ending" | "nearly" | "unused"; note: string };
const daysTo = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** The live discounts worth a look: ending within a week, nearly used up, or live for a month with nobody using it. */
export function discountNudges(discounts: readonly any[], now: string = today()): Nudge[] {
  const out: (Nudge & { rank: number })[] = [];
  for (const d of discounts) {
    if (discountState(d, now).key !== "active") continue;
    const used = Number(d.usageCount) || 0, limit = Number(d.usageLimit) || 0;
    const left = d.expiryDate ? daysTo(now, d.expiryDate) : null;
    if (left !== null && left <= 7) out.push({ id: d.id, why: "ending", rank: left, note: left <= 0 ? "Last day today" : left === 1 ? "Ends tomorrow" : `Ends in ${left} days` });
    // A single-use code is meant to run out.
    else if (limit > 1 && used >= limit * 0.8) out.push({ id: d.id, why: "nearly", rank: 10, note: `${limit - used} ${limit - used === 1 ? "use" : "uses"} left` });
    else if (!used && limit !== 1 && d.createdAt && daysTo(orderDay(d.createdAt) || now, now) >= 30) out.push({ id: d.id, why: "unused", rank: 20, note: "Live for a month, not used yet" });
  }
  return out.sort((a, b) => a.rank - b.rank).map(({ rank: _rank, ...n }) => n);
}

export type KeepGoing = { label: string; done: string; patch: Record<string, unknown> };
/** The one press that keeps a discount going: a week longer, on again for two weeks, or more uses. */
export function keepGoing(d: any, now: string = today()): KeepGoing | null {
  const s = discountState(d, now).key;
  if (s === "expired") { const to = addDays(now, 14); return { label: "Run it again for two weeks", done: `On again until ${shopDayLabel(to)}`, patch: { expiryDate: to, isActive: true } }; }
  if (s === "active" && d.expiryDate && daysTo(now, d.expiryDate) <= 7) { const to = addDays(d.expiryDate, 7); return { label: "Keep it a week longer", done: `Now ends ${shopDayLabel(to)}`, patch: { expiryDate: to } }; }
  const used = Number(d.usageCount) || 0, limit = Number(d.usageLimit) || 0;
  if (limit > 1 && (s === "exhausted" || (s === "active" && used >= limit * 0.8))) { const more = Math.max(10, Math.round(limit / 2)); return { label: `Allow ${more} more uses`, done: `It can now be used ${limit + more} times`, patch: { usageLimit: limit + more } }; }
  return null;
}
