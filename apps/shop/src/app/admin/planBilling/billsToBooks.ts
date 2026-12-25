// "File each bill in Bookkeeping": every paid Colophon bill becomes one expense, with the tax split out. The switch and
// the bills already filed are kept with the Tax centre itself (`colophonBills`), so a bill the owner deletes there isn't
// put back, and two devices filing at once add it once (the id comes from the bill). Pure parts tested.
import { billAmount, billingCall, type Bill } from "../platformBilling";
import { planDate, type PlatformPlan } from "../platformPlan";
import { closedMonthsOf } from "../stockroom/closedMonths";
import { saveTaxCenter } from "../stockroom/saveTaxCenter";
import { addBusinessExpense, baseCurrencyOf, isDuplicate, type ExpenseForm } from "../stockroom/taxExpense";
import { taxRatesApi } from "../stockroom/taxRates";

type Row = Record<string, any>;
export type Filing = { file: boolean; filed: string[] };

export const filingOf = (tc: Row | null | undefined): Filing => ({ file: tc?.colophonBills?.file === true, filed: Array.isArray(tc?.colophonBills?.filed) ? tc!.colophonBills.filed.map(String) : [] });

/** One number per bill, the same on every device: expense ids are numbers, and these stay clear of the clock's. */
export function expenseIdOf(billId: string): number {
  let a = 0x811c9dc5, b = 0x1234567;
  for (let i = 0; i < billId.length; i += 1) { const c = billId.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b ^ c, 2246822519) >>> 0; }
  return 4e15 + (a % 2 ** 20) * 2 ** 32 + b;
}

/** The bill's day the way its paper says it (planDate's zone), as 2026-12-12. */
const dayOf = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Toronto" }) : "");

/** The expense a paid bill becomes, or null for one that isn't paid, came to nothing, or gives no day or currency. */
export function expenseOf(bill: Bill): { form: ExpenseForm; amount: number } | null {
  const amount = (bill.totalCents ?? Math.round(billAmount(bill.amount) * 100)) / 100;
  const date = dayOf(bill.paper?.paidAt || bill.date), currency = bill.paper?.currency;
  if (bill.status !== "paid" || !(amount > 0) || !date || !currency) return null;
  const tax = (bill.taxCents ?? Math.round(billAmount(bill.tax) * 100)) / 100;
  return { amount, form: { desc: `Colophon bill${bill.date ? `, ${planDate(bill.date)}` : ""}`, cat: "Software & Subscriptions", date, amount: String(amount), currency, trip: "", ref: bill.number || "", taxPaid: tax > 0 ? String(tax) : "", vendor: bill.paper?.from.name || "Colophon" } };
}

/** The bills still to file: paid, not filed before, and not in a month the owner has closed. */
export function billsToFile(tc: Row | null, bills: readonly Bill[]): Bill[] {
  const { filed } = filingOf(tc), closed = new Set(closedMonthsOf(tc).map((m) => m.id));
  return bills.filter((b) => { const e = expenseOf(b); return !!e && !filed.includes(b.id) && !closed.has(e.form.date.slice(0, 7)); });
}

/** The Tax centre with those bills in its expenses, oldest first. One logged by hand already is only marked as filed. */
export function fileBills(tc: Row | null, bills: readonly Bill[], now: Date, rates?: Record<string, number>): Row {
  let next: Row = tc ?? {};
  const todo = billsToFile(tc, bills).slice().reverse();
  for (const bill of todo) {
    const { form, amount } = expenseOf(bill)!;
    if (!isDuplicate(next, form, amount) && !alreadyLogged(next, bill, amount)) next = addBusinessExpense(next, form, amount, expenseIdOf(bill.id), now, undefined, rates);
  }
  return { ...next, colophonBills: { file: true, filed: [...filingOf(next).filed, ...todo.map((b) => b.id)] } };
}
/** The same bill typed in by hand, or arrived by the bank: its number, or the same amount to Colophon that day or the two after. */
function alreadyLogged(tc: Row, bill: Bill, amount: number): boolean {
  const day = Date.parse(dayOf(bill.paper?.paidAt || bill.date));
  return (Array.isArray(tc.businessExpenses) ? tc.businessExpenses : []).some((e: Row) => (bill.number && String(e.ref || "").trim() === bill.number)
    || (/colophon/i.test(`${e.vendor || ""} ${e.desc || ""}`) && Math.abs(Number(e.origAmount ?? e.amount) - amount) < 0.005 && Math.abs(Date.parse(String(e.date)) - day) <= 2 * 86_400_000));
}

/** Files what is waiting. Null when there was nothing to do. */
export async function runFiling(tc: Row | null, bills: readonly Bill[], turnOn = false) {
  const todo = billsToFile(tc, bills);
  if (!turnOn && (!filingOf(tc).file || !todo.length)) return null;
  const base = baseCurrencyOf(tc);
  const foreign = todo.map((b) => expenseOf(b)!.form).filter((f) => f.currency !== base).map((f) => ({ currency: f.currency, date: f.date }));
  let rates: Record<string, number> | undefined;
  if (foreign.length) { try { rates = await taxRatesApi.expenseRatesFor(foreign, tc); } catch { rates = undefined; } }
  return { count: todo.length, ...(await saveTaxCenter((current) => fileBills(current, bills, new Date(), rates), "Filed.")) };
}
export const stopFiling = () => saveTaxCenter((tc) => ({ ...(tc ?? {}), colophonBills: { ...filingOf(tc), file: false } }), "Off.");

/** Bookkeeping opening: files any bill paid since, when the owner has the switch on. Quiet, whatever happens. */
export async function fileWaitingBills(plan: PlatformPlan | null | undefined, tc: Row | null): Promise<Row | null> {
  if (!plan?.hub || !plan.shopId || !filingOf(tc).file) return null;
  try {
    const { invoices } = await billingCall<{ invoices: Bill[] }>(plan, "invoices");
    const done = await runFiling(tc, invoices);
    return done?.ok ? done.taxCenter ?? null : null;
  } catch { return null; }
}
