// Tax & Bookkeeping's date picker (plan v3, 5 December 2026): a whole year first ("2026 · Whole year"), narrowed to one
// quarter when the owner wants ("2026 · Q2"). A period is "2026" or "2026-Q2". Pure helpers; the pick itself is kept
// with the year in YearSwitch.tsx.

export type Quarter = "" | "Q1" | "Q2" | "Q3" | "Q4";
export const QUARTERS: Quarter[] = ["Q1", "Q2", "Q3", "Q4"];

/** "2026" or "2026-Q2". */
export const periodKey = (year: string, quarter: Quarter) => (quarter ? `${year}-${quarter}` : year);

/** The first and last month (1 to 12) a period covers. */
function months(period: string): [number, number] {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.exec(period);
  if (month) return [Number(month[1]), Number(month[1])];
  const q = /-Q([1-4])$/.exec(period);
  if (!q) return [1, 12];
  const first = (Number(q[1]) - 1) * 3 + 1;
  return [first, first + 2];
}

/** Whether a YYYY-MM-DD date falls in the period ("all", "2026", "2026-Q2" or one month, "2026-04"). Pure. */
export function inMoneyPeriod(date: unknown, period: string): boolean {
  if (period === "all") return true;
  const d = String(date || "");
  if (d.slice(0, 4) !== period.slice(0, 4)) return false;
  const [a, b] = months(period);
  const m = Number(d.slice(5, 7));
  return m >= a && m <= b;
}

/** "Whole year" or "Apr to Jun". */
export function quarterWords(quarter: Quarter): string {
  if (!quarter) return "Whole year";
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [a, b] = months(`x-${quarter}`);
  return `${names[a - 1]} to ${names[b - 1]}`;
}

type Bucket = { key: string; label: string; income: number; expense: number };
type Model = { rows: Array<Record<string, any>>; buckets: Bucket[]; summary: Record<string, any>; categories: { list: Array<Record<string, any>> } };

/**
 * A year's money model narrowed to one quarter: its ledger rows, its three months of cash flow, money in and out from
 * those months (the cash flow's own rules), and categories counted again from its rows. The year-on-year arrows go,
 * since they compare whole years. Pure.
 */
export function narrowModel<M extends Model>(model: M, period: string, categorySummary: (rows: Array<Record<string, any>>) => M["categories"]): M {
  if (!/-Q[1-4]$/.test(period)) return model;
  const rows = model.rows.filter((r) => inMoneyPeriod(r.date, period));
  const buckets = model.buckets.filter((b) => inMoneyPeriod(`${b.key}-01`, period));
  const sales = buckets.reduce((t, b) => t + b.income, 0);
  const expenses = buckets.reduce((t, b) => t + b.expense, 0);
  return {
    ...model, rows, buckets, categories: categorySummary(rows),
    summary: { ...model.summary, sales, expenses, net: sales - expenses, deltas: null, prevYear: null },
  };
}
