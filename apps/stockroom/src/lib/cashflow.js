import { toCents, fromCents } from './cents.js';
import { isOperatingRow } from './ledger-metrics.js';
import { buildTaxLedger } from './tax-ledger.js';
export { cashFlowDelta, isOperatingRow } from './ledger-metrics.js';

const yearOf = (d) => (d ? String(d).substring(0, 4) : '');
const monthOf = (d) => (d ? String(d).substring(0, 7) : '');

export function computeCashFlowMetrics(sources, yearFilter) {
  return buildTaxLedger(sources, yearFilter || 'all').metrics;
}

// Build month buckets (for a single year) or year buckets (for "all time")
// from a built ledger array of { date, baseAmount, isIncome, sourceType }.
// Returns ordered [{ key, label, income, expense }]. Artist payouts are EXCLUDED
// from the expense bars so the chart matches the headline operating figures.
export function buildCashFlowBuckets(ledger, yearFilter) {
  const map = new Map();
  const monthly = yearFilter !== 'all' && yearFilter;

  if (monthly) {
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let m = 0; m < 12; m++) {
      const key = `${yearFilter}-${String(m + 1).padStart(2, '0')}`;
      map.set(key, { key, label: MONTHS[m], income: 0, expense: 0 });
    }
  }

  (ledger || []).forEach((item) => {
    if (!isOperatingRow(item)) return;
    // When charting a single year, ignore any stray out-of-year rows so the
    // axis stays the 12 seeded months (the production ledger is already
    // year-filtered, but keep the helper robust for direct callers/tests).
    if (monthly && yearOf(item.date) !== yearFilter) return;
    const key = monthly ? monthOf(item.date) : yearOf(item.date);
    if (!key) return;
    if (!map.has(key)) {
      map.set(key, { key, label: monthly ? key.slice(5) : key, income: 0, expense: 0 });
    }
    const bucket = map.get(key);
    if (item.isIncome) bucket.income += toCents(item.baseAmount);
    else bucket.expense += toCents(item.baseAmount);
  });

  const buckets = Array.from(map.values()).sort((a, b) => (a.key > b.key ? 1 : a.key < b.key ? -1 : 0));
  return buckets.map(b => ({ ...b, income: fromCents(b.income), expense: fromCents(b.expense) }));
}
