// Accrual reports include sales held by the artist. The operating ledger
// waits for settlement. Both use the same dated valuations and receipt rules.
import { buildTaxLedger } from './tax-ledger.js';
import { getBookCurrencyCode, roundCents } from './money.js';
import { sumMoney } from './cents.js';
import { datedCadRate } from './sale-fx.js';
import { tierEffectiveCap } from './earnings.js';
import { isTestItem } from './test-book.js';
import { expenseMissingReceipt } from './receipt-storage.js';

export function inPeriod(date, period) {
  if (period === 'all') return true;
  const d = String(date || '');
  if (d.slice(0, 4) !== period.slice(0, 4)) return false;
  if (period.length === 4) return true;
  const month = Number(d.slice(5, 7));
  return period.includes('-Q') ? Math.ceil(month / 3) === Number(period.slice(-1)) : d.slice(0, 7) === period;
}

// Tiers span the lifetime of a title. Only earnings inside the period are
// reported, but earlier copies consume their share of each tier's capacity.
export function artistEarningsInYear(book, state, year) {
  const tiers = [...(book.profitTiers || [])].sort((a, b) => (a.revenueUpTo || Infinity) - (b.revenueUpTo || Infinity));
  if (!tiers.length) return 0;
  const hist = state.hist || [];
  let earned = 0, cumulative = 0;
  for (let i = hist.length - 1; i >= 0; i--) {
    const h = hist[i];
    if (h.voided || h.gratuity || !(h.qty > 0) || !(h.price > 0)) continue;
    let left = roundCents(h.qty * h.price);
    for (const tier of tiers) {
      if (!left) break;
      const cap = tierEffectiveCap(tier, book.productionCost);
      const slice = tier === tiers.at(-1) || cap == null ? left : Math.min(left, roundCents(cap - cumulative));
      if (slice <= 0) continue;
      if (inPeriod(h.date, String(year))) earned = roundCents(earned + slice * tier.artistPct / 100);
      cumulative = roundCents(cumulative + slice);
      left = roundCents(left - slice);
    }
  }
  return earned;
}

export function financialPeriod(input, period, base) {
  const books = input.books.filter(b => !isTestItem(b.id, b));
  const states = structuredClone(input.states || {});
  const taxCenter = { ...input.taxCenter, settings: { ...input.taxCenter?.settings, baseCurrency: base } };
  const { allLedger } = buildTaxLedger({
    books: Object.fromEntries(books.map(b => [b.id, b])), states, taxCenter,
    fxRateCache: input.fxRateCache, includeHeldSales: true,
  }, 'all');
  const rows = allLedger.filter(row => !row.voided && inPeriod(row.date, period));
  const expenses = rows.filter(row => row.sourceType === 'businessExpense' || row.sourceType === 'bookExpense');
  const byBook = new Map();
  for (const row of rows) {
    if (!row.sourceId) continue;
    if (!byBook.has(row.sourceId)) byBook.set(row.sourceId, []);
    byBook.get(row.sourceId).push(row);
  }
  const missing = new Map();
  const bookStats = books.map(book => {
    const state = states[book.id] || {};
    const entries = byBook.get(book.id) || [];
    const sales = entries.filter(r => r.sourceType === 'sale');
    const units = sales.reduce((n, r) => n + Number(r.qty), 0);
    const revenue = sumMoney(sales, r => r.baseAmount);
    const currency = getBookCurrencyCode(book);
    const fx = datedCadRate(currency, '', input.fxRateCache, base);
    const rate = fx.missing ? 0 : fx.rate;
    const sold = (state.hist || []).reduce((n, h) => n + (h.voided || h.gratuity ? 0 : Number(h.qty) || 0), 0);
    const consigned = (state.stores || []).reduce((n, s) => n + (Number(s.outstanding) || 0), 0);
    const run = Number(book.maxPrint || book.totalPrinted) || sold + consigned + (Number(state.stock) || 0);
    const unitCost = run > 0 ? (Number(book.productionCost) || 0) * rate / run : 0;
    const cogs = roundCents(units * unitCost);
    const nativeShare = artistEarningsInYear(book, state, period);
    const shares = roundCents(nativeShare * rate);
    if (fx.missing && (nativeShare || (units && book.productionCost))) missing.set(book.id, { title: book.title, cur: currency });
    for (const r of entries) {
      if (r.hasRateError && r.sourceType !== 'bookExpense') missing.set(book.id, { title: book.title, cur: r.origCurrency });
    }
    return { id: book.id, title: book.title, units, revenue, unitCost, cogs, shares, net: roundCents(revenue - cogs - shares),
      expenses: sumMoney(entries.filter(r => r.sourceType === 'bookExpense'), r => r.baseAmount) };
  });
  const shipping = sumMoney(rows.filter(r => r.sourceType === 'shippingIncome'), r => r.baseAmount);
  const revenue = roundCents(sumMoney(bookStats, b => b.revenue) + shipping);
  const cogs = sumMoney(bookStats, b => b.cogs);
  const shares = sumMoney(bookStats, b => b.shares);
  const opex = sumMoney(expenses, r => r.baseAmount);
  return { rows, expenses, bookStats, revenue, shipping, cogs, shares, opex, profit: roundCents(revenue - cogs - shares - opex),
    missingReceiptsCount: expenses.filter(r => expenseMissingReceipt(r.record)).length,
    fxWaitingCount: expenses.filter(r => r.hasRateError).length + missing.size, unconverted: [...missing.values()] };
}
