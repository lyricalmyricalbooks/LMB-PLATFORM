// Money in and out › What is this?: what sorting a bank line writes in the books. Pure changes to the Tax centre record,
// for saveTaxCenter.ts. Each one carries ids fixed before the first try, so a second press or a retry writes nothing twice.
import { roundCents as round } from "@stockroom/money.js";
import { payBill } from "./bills";
import { addBusinessExpense, baseCurrencyOf, EXPENSE_CATEGORIES, type ExpenseForm } from "./taxExpense";
import { expenseToForm, editExpense } from "./taxLedger";
import { addRule } from "./taxRules";

type Row = Record<string, any>;
const costs = (tc: Row | null): Row[] => (Array.isArray(tc?.businessExpenses) ? tc!.businessExpenses : []);

/** One part of a bank line: its share and where it goes. `personal`: not the shop's, so it never enters the books. */
export type CostPart = { id: number; cat: string; amount: string };
export const PERSONAL = "Personal, not the shop's";

/** What is wrong with the parts, in words for the owner; "" when they can be saved. */
export function partsProblem(parts: CostPart[], cents: number): string {
  if (parts.some((p) => p.cat !== PERSONAL && !EXPENSE_CATEGORIES.includes(p.cat))) return parts.length > 1 ? "Pick a category for each part." : "Pick a category first.";
  const amounts = parts.map((p) => Math.round(Number(p.amount) * 100));
  if (amounts.some((a) => !Number.isFinite(a) || a <= 0)) return "Give each part an amount.";
  return amounts.reduce((t, a) => t + a, 0) === cents ? "" : "The parts don't add up to the bank's amount yet.";
}

/** The costs one bank line becomes, and (when asked) a rule that sorts the next one like it. */
export function withCosts(tc: Row | null, line: { date: string; currency: string }, desc: string, parts: CostPart[], ctx: { now: Date; rates?: Record<string, number>; rule?: { match: string; id: string } }): Row {
  const kept = parts.filter((p) => p.cat !== PERSONAL);
  let next = kept.reduce<Row>((acc, p) => {
    const form: ExpenseForm = { desc, cat: p.cat, date: line.date, amount: p.amount, currency: line.currency, trip: "", ref: "" };
    return addBusinessExpense(acc, form, Number(p.amount), p.id, ctx.now, undefined, ctx.rates);
  }, tc || {});
  if (ctx.rule && kept.length) { const added = addRule(next, { match: ctx.rule.match, cat: kept[0].cat }, ctx.rule.id, ctx.now.toISOString()); if ("taxCenter" in added) next = added.taxCenter; }
  return next;
}

/** A bill paid by a bank line: the bill's cost is logged on the bank's day, for what the bank says left the account. */
export function withBillPaid(tc: Row | null, billId: string, ctx: { date: string; cents: number; expenseId: number; now: Date; rates?: Record<string, number> }): Row {
  const paid = payBill(tc, billId, { paidDate: ctx.date, expenseId: ctx.expenseId, now: ctx.now, rates: ctx.rates });
  const cost = costs(paid).find((e) => e.id === ctx.expenseId);
  if (!cost || Math.round(Number(cost.amount) * 100) === ctx.cents) return paid;
  return editExpense(paid, ctx.expenseId, expenseToForm(cost), ctx.cents / 100, cost.currency === baseCurrencyOf(paid) ? 1 : Number(cost.fxRate) || 0);
}

/** Money a supplier sent back: the cost it belongs to goes down by it, and keeps a note of when. */
export function withRefund(tc: Row | null, costId: string, refund: { lineId: string; date: string; cents: number }): Row {
  const list = costs(tc), at = list.findIndex((e) => String(e.id) === costId);
  if (at < 0) throw new Error("That cost is no longer in your books. Pick another one.");
  const e = list[at], had = (Array.isArray(e.refunds) ? e.refunds : []) as Row[];
  if (had.some((r) => r.lineId === refund.lineId)) return tc || {};
  const before = Number(e.amount) || 0, back = refund.cents / 100;
  if (back > before + 0.005) throw new Error("That's more than the cost itself. Pick another one.");
  return replace(tc, at, scaled(e, before - back, [...had, { lineId: refund.lineId, date: refund.date, amount: back }]));
}
/** The refund taken off again. */
export function withoutRefund(tc: Row | null, lineId: string): Row {
  const list = costs(tc), at = list.findIndex((e) => (e.refunds || []).some((r: Row) => r.lineId === lineId));
  if (at < 0) return tc || {};
  const e = list[at], gone = e.refunds.find((r: Row) => r.lineId === lineId);
  return replace(tc, at, scaled(e, (Number(e.amount) || 0) + Number(gone.amount), e.refunds.filter((r: Row) => r !== gone)));
}
const replace = (tc: Row | null, at: number, row: Row): Row => { const next = costs(tc).slice(); next[at] = row; return { ...(tc || {}), businessExpenses: next }; };
/** The cost at a new amount. What it was first (`paidAmount`, `paidTax`) stays beside it, so its tax goes down in step and comes back exactly. */
function scaled(e: Row, amount: number, refunds: Row[]): Row {
  const { refunds: _old, paidAmount, paidTax, ...rest } = e;
  const first = Number(paidAmount ?? e.amount) || 0, tax = Number(paidTax ?? e.taxPaid) || 0;
  const amt = round(amount), whole = Math.abs(amt - first) < 0.005;
  const rate = e.currency === baseOf(e) ? 1 : Number(e.fxRate) || (Number(e.amount) > 0 && e.baseAmount != null ? Number(e.baseAmount) / Number(e.amount) : 0);
  return {
    ...rest, amount: amt, origAmount: amt, ...(e.baseAmount != null && rate ? { baseAmount: round(amt * rate) } : {}),
    ...(tax ? { taxPaid: whole ? tax : round(first ? (tax * amt) / first : 0) } : {}),
    ...(refunds.length ? { refunds, paidAmount: first, ...(tax ? { paidTax: tax } : {}) } : {}),
  };
}
const baseOf = (e: Row) => (Number(e.fxRate) === 1 ? e.currency : "");

/** Costs a bank line may already be: the closest in amount and day first, the ones other lines took left out. */
export function costChoices(tc: Row | null, line: { date: string; cents: number; currency: string }, used: Set<string>, shown = 5): Row[] {
  const spent = Math.abs(line.cents) / 100, day = Date.parse(line.date);
  return costs(tc).filter((e) => e && e.id != null && !e.voided && !used.has(String(e.id)) && String(e.origCurrency || e.currency || "") === line.currency && Math.abs(Date.parse(String(e.date)) - day) <= 45 * 86_400_000)
    .map((e) => ({ e, far: Math.abs(Number(e.origAmount ?? e.amount) - spent) / (spent || 1) + Math.abs(Date.parse(String(e.date)) - day) / 86_400_000 / 60 }))
    .filter((x) => x.far < 1).sort((a, b) => a.far - b.far).slice(0, shown).map((x) => x.e);
}
/** Costs a refund may belong to: at least as big, paid before it, the ones that share its words first. */
export function refundChoices(tc: Row | null, line: { date: string; cents: number; currency: string; name: string }, shown = 6): Row[] {
  const words = new Set(line.name.toLowerCase().split(/[^a-z]+/).filter((x) => x.length > 3));
  const shares = (e: Row) => Number(`${e.desc || ""} ${e.vendor || ""}`.toLowerCase().split(/[^a-z]+/).some((x) => words.has(x)));
  return costs(tc).filter((e) => e && !e.voided && e.id != null && String(e.currency || "") === line.currency && Number(e.amount) * 100 >= line.cents - 0.5 && String(e.date) <= line.date)
    .sort((a, b) => shares(b) - shares(a) || String(b.date).localeCompare(String(a.date))).slice(0, shown);
}
