// Settings › Plan and billing, the working-out (24 December 2026). Pure and tested (planBilling.test.ts). Every amount
// starts as one the platform sent; this only adds them up into "what the next bill will come to", "why did it change" and
// "what if the shop gets busier". Estimates are called estimates wherever they are shown.
import { billAmount, moneyLike, type BankFeedAddOn, type Bill, type CostTracker, type UpcomingBill } from "../platformBilling";
import { planDate } from "../platformPlan";
import type { ShopHelperStatus } from "../shopHelper";

export type PartId = "fee" | "running" | "helper" | "bank" | "texts" | "tax";
export type BillPart = { id: PartId; label: string; detail: string; cents: number; text: string };
export type NextBill = {
  date: string | null; cents: number; total: string; parts: BillPart[];
  /** Running cost and extras are still being counted, so the amounts will move. */ estimate: boolean;
  /** Tax comes on top and can't be worked out yet. */ taxLater: boolean;
  /** Tax over the amount before tax, when the platform's bill says. */ taxRate: number | null;
};

const KIND: Record<string, PartId> = { "running-cost": "running", helper: "helper", "bank-feed": "bank", texts: "texts" };
export const PART_LABEL: Record<PartId, string> = { fee: "Colophon", running: "Running your shop", helper: "Shop helper", bank: "Bank feed", texts: "Text reminders", tax: "Tax" };

const nextMonth = (month: string) => { const [y, m] = month.split("-").map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`; };

/** What the bank feed comes to in a month with this many banks, in cents. */
export function bankFeedCents(addOn: Pick<BankFeedAddOn, "price" | "extraPrice" | "included">, banks: number): number {
  const extra = Math.max(0, banks - addOn.included);
  return Math.round(billAmount(addOn.price) * 100) + extra * Math.round(billAmount(addOn.extraPrice) * 100);
}

/**
 * The next bill. Once the platform has put last month's running cost on it, its own lines stand. Before that the bill holds
 * only the fee, so what this month is heading for is added, taxed at the bill's own rate.
 */
export function nextBill({ bill, costs, helper, bankFeed, plusTax }: {
  bill: UpcomingBill; costs?: CostTracker | null; helper?: ShopHelperStatus | null; bankFeed?: BankFeedAddOn | null; plusTax: boolean;
}): NextBill {
  const sample = bill.total;
  const say = (cents: number) => (cents < 0 ? `−${moneyLike(sample, -cents)}` : moneyLike(sample, cents));
  const rate = bill.cents && bill.cents.beforeTax > 0 ? bill.cents.tax / bill.cents.beforeTax : null;
  const known = bill.lines.every((l) => Number.isInteger(l.cents)) && bill.cents;
  const groups = new Map<PartId, number>();
  const add = (id: PartId, cents: number) => { if (cents) groups.set(id, (groups.get(id) ?? 0) + cents); };
  for (const line of bill.lines) { const id = KIND[line.kind ?? ""]; if (id) add(id, line.cents ?? 0); }
  const extras = [...groups.values()].reduce((sum, n) => sum + n, 0);
  // Everything that isn't an extra: the fee, with a free month or a discount already off it.
  const before = bill.cents?.beforeTax ?? Math.round(billAmount(bill.total) * 100);
  groups.set("fee", before - extras);
  const settled = bill.lines.some((l) => l.kind === "running-cost");
  const open = !!known && !settled && !!costs?.measured && !costs.estimate.freeTrial && !!bill.date && nextMonth(costs.month) === bill.date.slice(0, 7);
  if (open) {
    add("running", costs!.estimate.running?.cents ?? 0);
    add("texts", costs!.texts?.cents ?? 0);
    if (helper?.available && helper.on && !helper.trial && helper.currency === costs!.currency) add("helper", helper.usedCents);
    if (bankFeed?.on && bankFeed.banks > 0) add("bank", bankFeedCents(bankFeed, bankFeed.banks));
  }
  const beforeTax = [...groups.values()].reduce((sum, n) => sum + n, 0);
  const tax = open ? (rate === null ? 0 : Math.round(beforeTax * rate)) : bill.cents?.tax ?? 0;
  const month = costs?.monthName ?? "";
  // What is already off the fee: a discount, or a free month (its words come in both languages: "Free month, … / Mois gratuit, …").
  const free = bill.lines.find((l) => l.kind === "free-month")?.words.split(" / ")[0] ?? "";
  const off = [free, bill.discount && `${bill.discount} off`].filter(Boolean).join(", ");
  const detail: Record<PartId, string> = {
    fee: off || "Website and stockroom", running: open ? `${month}, as it's heading` : bill.lines.find((l) => l.kind === "running-cost")?.words.replace(/^[^,]*,\s*/, "") ?? "",
    helper: open ? `Used so far in ${month}` : "", bank: open && bankFeed ? `${bankFeed.banks} ${bankFeed.banks === 1 ? "bank" : "banks"} connected` : "", texts: open ? `${costs!.texts?.count ?? 0} sent in ${month}` : "", tax: "Listed on every bill",
  };
  const parts = (["fee", "running", "helper", "bank", "texts"] as PartId[]).filter((id) => id === "fee" || groups.has(id))
    .map((id) => ({ id, label: PART_LABEL[id], detail: detail[id], cents: groups.get(id) ?? 0, text: say(groups.get(id) ?? 0) }));
  if (tax > 0) parts.push({ id: "tax", label: "Tax", detail: detail.tax, cents: tax, text: say(tax) });
  const cents = open ? beforeTax + tax : Math.round(billAmount(bill.total) * 100);
  return { date: bill.date, cents, total: open ? say(cents) : bill.total, parts, estimate: open, taxLater: plusTax && tax === 0 && (rate === null || rate === 0) && !bill.tax, taxRate: rate };
}

/** "More visitors: heading for 20 GB, 10 GB last month" as "more visitors". */
export const reasonShort = (reason: string) => reason.split(":")[0].replace(/^./, (c) => c.toLowerCase());

/** The line beside the big amount: how it compares with the last bill, and the main reason. */
export function nextBillLine(next: NextBill, lastBillCents: number | null, costs: CostTracker | null | undefined): string {
  const start = next.estimate ? `An estimate until ${costs?.monthName ?? "the month"} ends.` : "";
  if (lastBillCents === null) return start;
  const diff = next.cents - lastBillCents;
  if (Math.abs(diff) < 25) return `${start} About the same as your last bill.`.trim();
  const amount = moneyLike(next.total, Math.abs(diff));
  const first = next.estimate ? costs?.reasons?.[0] : undefined;
  const up = diff > 0;
  const why = first && /^More/.test(first) === up ? `, mostly from ${reasonShort(first)}` : "";
  return `${start} About ${amount} ${up ? "more" : "less"} than your last bill${why}.`.trim();
}

const centsOf = (bill: Bill) => bill.totalCents ?? Math.round(billAmount(bill.amount) * 100);
const byKind = (bill: Bill) => {
  if (!bill.paper || !bill.paper.lines.every((l) => Number.isInteger(l.cents))) return null;
  const sums = new Map<string, number>();
  for (const line of bill.paper.lines) sums.set(line.kind ?? "fee", (sums.get(line.kind ?? "fee") ?? 0) + (line.cents ?? 0));
  return sums;
};

/** Why a bill came to more or less than the one before it. "" when there is nothing to compare it with. */
export function whyChanged(bill: Bill, before: Bill | undefined, firstEver = false): string {
  if (!before) return firstEver ? "Your first bill." : "";
  const diff = centsOf(bill) - centsOf(before);
  if (diff === 0) return "The same as the one before.";
  const start = `${diff > 0 ? "Up" : "Down"} ${moneyLike(bill.amount, Math.abs(diff))}.`;
  const now = byKind(bill), was = byKind(before);
  if (!now || !was) return start;
  // The line that moved most, in the direction the bill went.
  const moved = [...new Set([...now.keys(), ...was.keys()])]
    .map((kind) => ({ kind, had: was.has(kind), has: now.has(kind), by: (now.get(kind) ?? 0) - (was.get(kind) ?? 0) }))
    .filter((m) => m.by !== 0 && m.by > 0 === diff > 0).sort((a, b) => Math.abs(b.by) - Math.abs(a.by))[0];
  if (!moved) return start;
  const more = diff > 0;
  const words: Record<string, string> = {
    "running-cost": !moved.had ? "Your first month of running costs." : more ? "Your shop was busier." : "Your shop was quieter.",
    helper: !moved.had ? "Your first month with the helper." : !moved.has ? "The helper wasn't used." : more ? "The helper did more for you." : "The helper did less.",
    "bank-feed": !moved.had ? "Your first month with the bank feed." : !moved.has ? "The bank feed was off." : more ? "Another bank was connected." : "One bank fewer.",
    texts: more ? "More text reminders went out." : "Fewer text reminders went out.",
    "free-month": more ? "The month before was free." : "A free month came off.",
    fee: more ? "More of the month was on your plan." : "Less of the month was on your plan.",
  };
  return `${start} ${words[moved.kind] ?? ""}`.trim();
}

export type Busy = "now" | "twice" | "launch";
const TIMES: Record<Busy, number> = { now: 1, twice: 2, launch: 5 };

/** A whole month like this one, or a busier one: more visits, orders, emails and helper; the files kept stay the same. */
export function busierBill(next: NextBill, costs: CostTracker, helper: ShopHelperStatus | null | undefined, busy: Busy): { cents: number; text: string; more: number; moreText: string } {
  const times = TIMES[busy];
  const soFar = costs.groups.reduce((sum, g) => sum + g.cents, 0);
  const running = costs.monthEnd?.cents ?? 0;
  const kept = soFar > 0 ? Math.round(((costs.groups.find((g) => g.id === "storage")?.cents ?? 0) / soFar) * running) : 0;
  const part = (id: PartId) => next.parts.find((p) => p.id === id)?.cents ?? 0;
  const had = { running: part("running"), helper: part("helper"), texts: part("texts") };
  const now = {
    running: busy === "now" ? had.running : (running - kept) * times + kept,
    helper: Math.max(had.helper, Math.min(had.helper * times, helper?.limitCents ?? had.helper)),
    texts: had.texts * times,
  };
  const more = now.running + now.helper + now.texts - had.running - had.helper - had.texts;
  const taxed = Math.max(0, more) + Math.round(Math.max(0, more) * (next.taxRate ?? 0));
  return { cents: next.cents + taxed, text: moneyLike(next.total, next.cents + taxed), more: taxed, moreText: moneyLike(next.total, taxed) };
}
export const busyTimes = (busy: Busy) => TIMES[busy];

const paidIn = (o: any, month: string) => o && o.isTest !== true && (o.paymentStatus === "paid" || o.paidAt) && String(o.paidAt || o.createdAt || "").startsWith(month);
/** Paid orders in a month ("2026-12"). */
export const ordersIn = (orders: readonly any[], month: string) => orders.filter((o) => paidIn(o, month)).length;

/** "6 cents an order": what running the shop has cost for each order so far this month. "" with no orders or no cost. */
export function perOrderWords(costs: Pick<CostTracker, "soFar">, orders: number): string {
  const cents = costs.soFar?.cents ?? 0;
  if (!orders || !cents) return "";
  const each = cents / orders;
  if (each < 1) return "Less than a cent an order";
  if (each < 100) return `${Math.round(each)} ${Math.round(each) === 1 ? "cent" : "cents"} an order`;
  return `${moneyLike(costs.soFar!.text, Math.round(each))} an order`;
}

/** "in 19 days", "tomorrow", "today". */
export function inDays(iso: string | null, now = Date.now()): string {
  if (!iso) return "";
  const day = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 60_000) / 86_400_000);
  const days = day(Date.parse(iso)) - day(now);
  return days < 0 ? "" : days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
}

/** The years there are bills for, newest first. */
export const billYears = (bills: readonly Bill[]) => [...new Set(bills.map((b) => b.date?.slice(0, 4)).filter(Boolean) as string[])].sort().reverse();

const cell = (v: unknown) => { const text = String(v ?? ""); const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
/** A year's bills as a spreadsheet, for the owner or their bookkeeper. */
export function billsCsv(bills: readonly Bill[]): string {
  const money = (cents: number) => (cents / 100).toFixed(2);
  const rows = bills.map((b) => {
    const total = centsOf(b), tax = b.taxCents ?? Math.round(billAmount(b.tax) * 100);
    return [b.date?.slice(0, 10) ?? "", b.number, (b.paper?.lines ?? []).map((l) => `${l.words} ${l.amount}`).join("; "), money(total - tax), money(tax), money(total), b.paper?.currency ?? "", b.status];
  });
  return [["Date", "Bill", "What it's for", "Before tax", "Tax", "Total", "Currency", "Status"], ...rows].map((r) => r.map(cell).join(",")).join("\n");
}

/** The next bill as plain text, to paste into an email. */
export function billText(next: NextBill, day: string): string {
  return [`Colophon, next bill${day ? ` ${day}` : ""}${next.estimate ? " (estimate)" : ""}`, ...next.parts.map((p) => `${p.label}: ${p.text}`), `Total: ${next.total}${next.taxLater ? " plus tax" : ""}`].join("\n");
}

/** The day a pause of this many months ends: the platform's own sum (services/billing/retention.js). */
export function pauseEnds(months: number, now = Date.now()): string {
  const day = new Date(now);
  day.setUTCMonth(day.getUTCMonth() + months);
  return day.toISOString();
}

/** "January 12", with the year only when it isn't this one's or the next bill's own. */
export function dayWords(iso: string | null, year = false): string {
  if (!iso) return "";
  const words = planDate(iso);
  return year ? words : words.replace(/, \d{4}$/, "");
}
