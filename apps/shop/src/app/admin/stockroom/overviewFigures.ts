// Tax & Bookkeeping › Overview's figures (round two, 24 December 2026): the steps from what was sold to what is the
// owner's to use, what each way of selling keeps, the money put aside for income tax, the jobs to do next and each month's
// checks. Pure; MoneyOverview.tsx draws them. Profit is always yearReport.ts `yearFigures`, never worked out again here.
import { saleCadAmounts } from "@stockroom/sale-fx.js";
import { getBookCurrencyCode, fmt, roundCents as cents } from "@stockroom/money.js";

import type { ClosedMonth } from "./closedMonths";
import { inMoneyPeriod } from "./moneyPeriod";
import type { MonthFlow } from "./moneyReports";
import type { Need, NeedKind } from "./needsYouList";
import { channelLabel } from "./sales";
import { OTHER_SALES, SERVICE_SOURCE, serviceLedgerRows } from "./serviceSales";
import type { TaxSeasonInput } from "./taxSeason";
import { SHOP_CURRENCY } from "../moneySign";
import type { YearFigures } from "./yearReport";

type Row = Record<string, any>;

export type ProfitStep = { key: "sold" | "shares" | "making" | "running" | "fees" | "profit" | "tax" | "yours"; label: string; value: number;
  /** Where the block starts and ends on the money line, low to high. */ from: number; to: number; look: "total" | "off" | "tax" };

/** From "You sold" to "Yours to use". A cost of nothing has no step; without a percent the steps stop at Profit. */
export function profitSteps(f: YearFigures, percent: number | null): ProfitStep[] {
  const steps: ProfitStep[] = [{ key: "sold", label: "You sold", value: f.revenue, from: Math.min(0, f.revenue), to: Math.max(0, f.revenue), look: "total" }];
  let at = f.revenue;
  const off = (key: ProfitStep["key"], label: string, amount: number, look: "off" | "tax" = "off") => {
    if (Math.abs(amount) < 0.005) return;
    const next = at - amount;
    steps.push({ key, label, value: -amount, from: Math.min(at, next), to: Math.max(at, next), look });
    at = next;
  };
  const total = (key: ProfitStep["key"], label: string, value: number) => { steps.push({ key, label, value, from: Math.min(0, value), to: Math.max(0, value), look: "total" }); at = value; };
  off("shares", "Makers' shares", f.shares);
  off("making", "Making it", f.cogs);
  off("running", "Running costs", f.opex - f.fees);
  off("fees", "Card fees", f.fees);
  total("profit", f.profit < 0 ? "Loss" : "Profit", f.profit);
  if (percent && f.profit > 0) {
    const keep = keepFor(f.profit, percent);
    off("tax", "Kept for tax", keep, "tax");
    total("yours", "Yours to use", f.profit - keep);
  }
  return steps;
}

/** What to keep back of a profit at the owner's own percent. */
export const keepFor = (profit: number, percent: number) => (profit > 0 ? cents((profit * percent) / 100) : 0);

export type TaxPot = { percent: number | null; aside: number };
/** The owner's own percent (nothing is picked for them) and what they say is put aside for `year`. */
export function taxPotOf(tc: Row | null, year: string): TaxPot {
  const p = Number(tc?.taxPot?.percent);
  const aside = Number(tc?.taxPot?.aside?.[year]);
  return { percent: Number.isFinite(p) && p > 0 && p <= 100 ? p : null, aside: Number.isFinite(aside) && aside > 0 ? aside : 0 };
}
export const withTaxPercent = (tc: Row | null, percent: number): Row => ({ ...(tc || {}), taxPot: { ...(tc?.taxPot || {}), percent } });
export const withTaxAside = (tc: Row | null, year: string, amount: number): Row =>
  ({ ...(tc || {}), taxPot: { ...(tc?.taxPot || {}), aside: { ...(tc?.taxPot?.aside || {}), [year]: cents(Math.max(0, amount)) } } });

export type ChannelProfit = { name: string; sold: number; kept: number; per100: number };
/**
 * What each way of selling keeps after makers' shares, what the goods cost and (for the website) card fees. Running
 * costs belong to no one channel, so they stay out. A title's shares spread over its channels by what each sold.
 */
export function channelProfit(input: TaxSeasonInput, year: string, f: YearFigures): ChannelProfit[] {
  const by = new Map<string, { sold: number; off: number }>();
  const line = (name: string) => { const l = by.get(name) || { sold: 0, off: 0 }; by.set(name, l); return l; };
  const byBook = new Map(f.bookStats.filter(b => b.id != null).map(b => [b.id, b]));
  for (const book of input.books) {
    const stats = byBook.get(book.id);
    if (!stats) continue;
    for (const h of ((input.states[book.id]?.hist || []) as Row[])) {
      if (h.voided || h.gratuity || !inMoneyPeriod(h.date, year)) continue;
      const a = saleCadAmounts(h, getBookCurrencyCode(book), input.fxRateCache, SHOP_CURRENCY);
      const l = line(channelLabel(h.chan));
      l.sold += a.merchandiseCad + a.shippingCad;
      l.off += (parseInt(h.qty) || 0) * (stats?.unitCost || 0) + (stats?.revenue ? (stats.shares * a.merchandiseCad) / stats.revenue : 0);
    }
  }
  for (const r of serviceLedgerRows(input.serviceSales, year, SHOP_CURRENCY)) {
    if (r.sourceType === SERVICE_SOURCE) line("Bookings").sold += r.baseAmount;
    const other = OTHER_SALES.find((way) => way.source === r.sourceType);
    if (other) line(other.name).sold += r.baseAmount;
  }
  const site = by.get("Website");
  if (site) site.off += f.fees;
  return [...by.entries()].filter(([, l]) => l.sold > 0.005)
    .map(([name, l]) => ({ name, sold: cents(l.sold), kept: cents(l.sold - l.off), per100: Math.round(((l.sold - l.off) / l.sold) * 100) }))
    .sort((a, b) => b.sold - a.sold);
}

/** A detail that follows a sum starts small, but a code such as CA$ or HST stays as it is. */
const small = (x: string) => (/^[A-Z](?![A-Z])/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x);
export type Job = { id: string; kind: NeedKind; title: string; detail: string; button: string; /** One thing only: its own row. */ need?: Need };
const totalOf = (list: Need[]) => {
  const by = new Map<string, number>();
  for (const n of list) if (n.amount != null) by.set(n.currency, (by.get(n.currency) || 0) + Math.abs(n.amount));
  return [...by].map(([cur, sum]) => fmt(sum, cur)).join(" + ");
};
/** Everything that waits, folded into jobs: what is owed first, then lines to sort, receipts, costs and checks. */
export function nextJobs(items: Need[], owing: Array<{ name: string; owed: number; currency: string }> = []): Job[] {
  const jobs: Job[] = [];
  const add = (id: string, list: Need[], one: (n: Need) => string, many: (n: number) => string, button: string, worth: (sum: string, n: number) => string) => {
    if (!list.length) return;
    const sum = totalOf(list);
    jobs.push(list.length === 1
      ? { id, kind: list[0].kind, title: one(list[0]), detail: [sum, list[0].detail.split(" · ").map((x, i) => (i || sum ? small(x) : x)).join(", ")].filter(Boolean).join(", "), button, need: list[0] }
      : { id, kind: list[0].kind, title: many(list.length), detail: worth(sum, list.length), button });
  };
  const of = (f: (n: Need) => boolean) => items.filter(f);
  add("salestax", of((n) => n.kind === "tax" && !!n.ref.salesTax), (n) => n.title, (n) => `${n} sales tax jobs`, "Open", (s) => s);
  const bills = of((n) => n.kind === "bill"), late = bills.filter((n) => n.ref.late).length;
  add("bill", bills, (n) => `Pay ${n.title}`, (n) => `Pay ${n} bills`, "Pay", (s) => [s, late && `${late} late`].filter(Boolean).join(", "));
  if (owing.length) {
    // One row per title comes in, so a maker with two titles is still one person to pay.
    const people = new Set(owing.map((o) => o.name));
    const sum = totalOf(owing.map((o) => ({ amount: o.owed, currency: o.currency }) as Need));
    jobs.push({ id: "makers", kind: "bill", title: people.size === 1 ? `Pay ${owing[0].name}` : `Pay ${people.size} makers`, detail: `${sum} of their shares`, button: "Pay" });
  }
  add("bank", of((n) => n.kind === "bank"), () => "Sort a bank line", (n) => `Sort ${n} bank lines`, "Sort", (s) => s);
  add("emailed", of((n) => n.kind === "receipt" && !!n.ref.emailed), (n) => (n.ref.finder ? n.title : `Check ${n.title}'s receipt`), (n) => `Check ${n} emailed receipts`, "Check", (s) => (s ? `Worth ${s}` : ""));
  add("receipt", of((n) => n.kind === "receipt" && !n.ref.emailed), (n) => `Find the receipt for ${n.title}`, (n) => `Find ${n} receipts`, "Add", (s) => (s ? `Worth ${s}` : ""));
  add("noted", of((n) => n.kind === "cost" && !!n.ref.noted), (n) => `Log ${n.title}`, (n) => `Log ${n} costs you noted`, "Log", (s) => (s ? `About ${s}` : ""));
  add("gap", of((n) => n.kind === "cost" && !!n.ref.gap), (n) => n.title, (n) => `${n} costs may be missing`, "Check", (s) => (s ? `About ${s}` : "Not in your books yet"));
  add("check", of((n) => n.kind === "tax" && !n.ref.salesTax), (n) => n.title, (n) => `Check ${n} categories`, "Check", (s) => (s ? `Worth ${s}` : ""));
  return jobs;
}

export type MonthState = "closed" | "ready" | "todo" | "running" | "ahead";
export type MonthView = MonthFlow & { state: MonthState; lines: number; noCategory: number; noReceipt: number; noRate: number;
  /** Bank lines of this month still to sort, and whether its accounts come to what the bank says (null: nothing to compare). */ toSort: number; agrees: boolean | null;
  /** Closed: who and when, and how far its money in and out have moved since (closedMonths.ts). */ closed?: ClosedMonth; movedIn: number; movedOut: number };
/** What the bank says about a month (bankAccounts.ts `bankMonth`). */
export type MonthBank = (month: string) => { toSort: number; agrees: boolean | null };
const NO_BANK: MonthBank = () => ({ toSort: 0, agrees: null });
/** Each month with what is still open in it. A month that has begun and not ended is running; later ones are ahead. */
export function monthViews(flow: MonthFlow[], rows: Row[], receiptDates: string[], today: string, closedMonths: ClosedMonth[] = [], bank: MonthBank = NO_BANK): MonthView[] {
  const now = today.slice(0, 7);
  const closedBy = new Map(closedMonths.map((c) => [c.id, c]));
  return flow.map((m) => {
    const own = rows.filter((r) => !r.voided && String(r.date || "").startsWith(m.key));
    const noCategory = own.filter((r) => !r.isIncome && !String(r.cat || "").trim()).length;
    const noRate = own.filter((r) => r.hasRateError).length;
    const noReceipt = receiptDates.filter((d) => d.startsWith(m.key)).length;
    const { toSort, agrees } = bank(m.key);
    const closed = closedBy.get(m.key);
    const state: MonthState = closed ? "closed" : m.key > now ? "ahead" : m.key === now ? "running" : noCategory + noRate + noReceipt + toSort || agrees === false ? "todo" : "ready";
    return { ...m, state, lines: own.length, noCategory, noReceipt, noRate, toSort, agrees, ...(closed ? { closed } : {}), movedIn: Number.isFinite(closed?.in) ? cents(m.in - closed!.in) : 0, movedOut: Number.isFinite(closed?.out) ? cents(m.out - closed!.out) : 0 };
  });
}
