import { expect, it } from 'vitest';
import { buildTaxLedger, cashFlowSummary, tripsForYear, tripsSummary } from '../src/lib/tax-ledger.js';
import { computeCashFlowMetrics, buildCashFlowBuckets } from '../src/lib/cashflow.js';
import { deductibleAmount } from '../src/lib/deductibility.js';

const date = '2026-04-01';
function records(hist = [], expenses = [], businessExpenses = []) {
  return { books: { b: { currency: 'CAD' } }, states: { b: { hist, expenses } }, taxCenter: { businessExpenses } };
}

it('keeps voids in the audit trail without reducing the average sale', () => {
  const sale = { date, qty: 1, price: 100 };
  const source = records([sale, { ...sale, voided: true }]);
  const ledger = buildTaxLedger(source, '2026');
  expect(ledger.allLedger).toHaveLength(2);
  expect(cashFlowSummary(source, '2026', ledger)).toMatchObject({ txnCount: 1, avgSale: 100 });
});

it('adds quantities imported as text', () => {
  const source = records(['2', '3'].map(qty => ({ date, qty, price: 10 })));
  expect(computeCashFlowMetrics(source, '2026').unitsSold).toBe(5);
});

it('adds stored expense amounts numerically across books, trips and cash-flow bars', () => {
  const source = records([], [{ date, baseAmount: '10' }], [{ date, baseAmount: '20', trip: 'Fair' }]);
  const ledger = buildTaxLedger(source, '2026');
  expect(ledger.totalOperatingExpenses).toBe(30);
  expect(computeCashFlowMetrics(source, '2026').operatingExpenses).toBe(30);
  expect(buildCashFlowBuckets(ledger.allLedger, '2026')[3].expense).toBe(30);
  expect(tripsSummary(source.taxCenter).Fair.total).toBe(20);
});

it('excludes unpriced foreign book expenses until the dated rate arrives', () => {
  const source = records([], [{ date, amount: 100, currency: 'EUR', fxMissing: true }]);
  for (const fxRateCache of [{}, { EUR_CAD: 1.5 }]) {
    const s = { ...source, fxRateCache };
    const ledger = buildTaxLedger(s, '2026');
    expect(ledger.allLedger[0]).toMatchObject({ hasRateError: true, baseAmount: 0 });
    expect(computeCashFlowMetrics(s, '2026').operatingExpenses).toBe(0);
  }
  const priced = { ...source, fxRateCache: { ['EUR_CAD@' + date]: 1.4 } };
  expect(buildTaxLedger(priced, '2026').totalOperatingExpenses).toBe(140);
});

it('uses the entire trip date range and only falls back to creation for undated trips', () => {
  const trip = { name: 'Tour', created: '2024-01-01', startDate: '2025-12-01', endDate: '2027-01-01' };
  const tc = { trips: [trip, { name: 'Fair', created: '2024-01-01' }] };
  expect(Object.keys(tripsForYear(tc, {}, '2024'))).toEqual(['Fair']);
  expect(tripsForYear(tc, {}, '2026').Tour.record).toBe(trip);
});

it('rounds the deductible half of an odd-cent meal to the nearest cent', () => {
  expect(deductibleAmount('Meals & Entertainment', 10.03)).toBe(5.02);
});

it('reconciles cash, accrued earnings, tax season and spreadsheet values across currency and year boundaries', async () => {
  const { financialPeriod } = await import('../src/lib/financial-period.js');
  const { taxSeasonFile } = await import('../src/lib/tax-season.js');
  const { ledgerCsvRows } = await import('../src/lib/tax-ledger.js');
  const book = { id: 'b', title: 'Poems', currency: '€' };
  const source = records([
    { date, qty: '2', price: 10, shippingPaid: 4, chan: 'Fair' },
    { date: '2025-12-31', qty: 1, price: 200 },
    { date, qty: 1, price: 20, artistPending: true },
  ], [
    { date, amount: 10, currency: 'EUR', desc: 'Paper' },
    { date, amount: 99, voided: true }, { date, amount: 50, pendingAuth: true },
  ], [{ date, amount: 10, baseAmount: 0 }, { date, amount: 200, deleted: true }]);
  source.books.b = book;
  source.fxRateCache = { EUR_CAD: 2, ['EUR_CAD@' + date]: 1.5 };
  const ledger = buildTaxLedger(source, '2026');
  expect(ledger.totalGrossSales).toBe(34);
  expect(ledger.totalOperatingExpenses).toBe(15);
  expect(ledgerCsvRows(ledger.allLedger, 'CAD').slice(1).reduce((n, row) => n + Number(row.at(-1)), 0)).toBe(19);
  const input = { ...source, books: [book] };
  expect(financialPeriod(input, '2026-Q2', 'CAD')).toMatchObject({ revenue: 64, opex: 15, profit: 49 });
  expect(financialPeriod(input, '2026-Q1', 'CAD').revenue).toBe(0);
  const csv = taxSeasonFile(input, '2026', { pressName: 'Press', today: date }, 'CAD').text;
  expect(csv).toContain('"Poems",60.00,45.00,3');
  expect(csv).toContain('"Paper",15.00');
});

it('never adds unknown foreign amounts at parity and preserves signed half-cent reversals', async () => {
  const { toCents } = await import('../src/lib/cents.js');
  for (const baseCurrency of ['CAD', 'USD']) {
    const source = records([{ date, price: 10, qty: 1, cur: 'EUR' }]);
    source.taxCenter.settings = { baseCurrency };
    source.states.b.artistPayouts = [{ date, amount: 5 }];
    source.books.b.currency = 'EUR';
    const ledger = buildTaxLedger(source, '2026');
    expect(ledger.allLedger.every(r => r.hasRateError && r.baseAmount === 0)).toBe(true);
  }
  for (let cents = 0; cents < 10000; cents++) {
    const n = (cents + 0.5) / 100;
    if (toCents(n) !== cents + 1 || toCents(-n) !== -cents - 1) throw new Error('Failed at ' + n);
  }
});

it('reconciles the ledger, monthly chart, annual profit and signed CSV against independently priced cents', async () => {
  const { financialPeriod } = await import('../src/lib/financial-period.js');
  const { ledgerCsvRows } = await import('../src/lib/tax-ledger.js');
  const cents = n => Math.round(100 * Number(n));
  for (const seed of [0, 1, 7, 19, 33, 60, 99]) {
    const source = records();
    const book = { id: 'b', title: 'Poems', currency: 'EUR' };
    source.books.b = book;
    source.fxRateCache = { EUR_CAD: 1.35 };
    let sales = 0, costs = 0;
    for (let i = 0; i < 100; i++) {
      const date = '2026-' + String(i % 12 + 1).padStart(2, '0') + '-01';
      const price = i * seed + 1, qty = i % 4 + 1, cost = i + seed;
      const voided = (i + seed) % 7 === 0;
      source.states.b.hist.push({ date, qty: String(qty), price: price / 100, shippingPaid: 0.10, voided });
      source.states.b.expenses.push({ date, baseAmount: String(cost / 100), voided });
      if (voided) continue;
      sales += Math.floor((price * qty * 135 + 50) / 100) + 10;
      costs += cost;
    }
    const ledger = buildTaxLedger(source, '2026');
    const report = financialPeriod({ ...source, books: [book] }, '2026', 'CAD');
    const months = buildCashFlowBuckets(ledger.allLedger, '2026');
    const csv = ledgerCsvRows(ledger.allLedger, 'CAD').slice(1);
    expect(cents(ledger.totalGrossSales)).toBe(sales);
    expect(cents(ledger.totalOperatingExpenses)).toBe(costs);
    expect(cents(report.profit)).toBe(sales - costs);
    expect(months.reduce((n, b) => n + cents(b.income) - cents(b.expense), 0)).toBe(sales - costs);
    expect(csv.reduce((n, row) => n + cents(row.at(-1)), 0)).toBe(sales - costs);
  }
});

it('includes legacy consigned stock in production cost and respects a recorded zero', async () => {
  const { financialPeriod } = await import('../src/lib/financial-period.js');
  const report = store => financialPeriod({
    books: [{ id: 'b', currency: 'CAD', productionCost: 110 }],
    states: { b: { stock: 80, hist: [{ date, qty: 10, price: 5 }], stores: [store] } },
  }, '2026', 'CAD');
  expect(report({ qty: '20', sold: '0' })).toMatchObject({ cogs: 10, profit: 40 });
  expect(report({ qty: 20, sold: 0, outstanding: 0 }).cogs).toBe(12.22);
});
