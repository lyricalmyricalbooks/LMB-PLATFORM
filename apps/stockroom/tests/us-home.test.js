import { test, expect, vi } from 'vitest';
import { loadApp, makeBook } from './helpers/load-app.js';

vi.mock('../src/lib/shop-profile.js', async original => ({
  ...await original(), HOME_CURRENCY: 'USD', HOME_SIGN: 'US$',
}));

test('a fresh US till uses US dollars even with a Canadian book, preserving stamped sales', async () => {
  const app = await loadApp({ books: [makeBook({ id: 'bk', currency: 'CA$' })] });
  app.window.switchBook('bk');
  app.window.switchTab('pos');
  await app.settle();
  expect(document.getElementById('tc-exp-cur').value).toBe('USD');
  expect(document.querySelector('#nb-cur option[value="US$"]')).toBeTruthy();
  expect(document.getElementById('pos-currency').value).toBe('USD');
  const { getBookCurrencyCode, entryNativeCode } = await import('../src/lib/money.js');
  expect(getBookCurrencyCode({})).toBe('USD');
  expect(entryNativeCode({ cur: 'CAD' }, { currency: 'US$' })).toBe('CAD');
}, 30000);

test('US reporting uses USD rates and frozen sale currencies for the ledger and cash flow', async () => {
  const { buildTaxLedger, ledgerCsvRows } = await import('../src/lib/tax-ledger.js');
  const { computeCashFlowMetrics } = await import('../src/lib/cashflow.js');
  const date = '2026-09-10';
  const sources = {
    books: { bk: { id: 'bk', title: 'Dawn', currency: 'US$' } },
    states: { bk: { hist: [
      { date, qty: 1, price: 30, cur: 'USD', cadRate: 1.4 },
      { date, qty: 1, price: 10, cur: 'CAD', shippingPaid: 2 },
      { date, qty: 1, price: 20, cur: 'CAD', payment: { currency: 'USD', amount: 16 } },
    ] } },
    taxCenter: { settings: { baseCurrency: 'USD' }, businessExpenses: [{ date, currency: 'CAD', amount: 4 }] },
    fxRateCache: { USD_CAD: 1.4, CAD_USD: 0.8, ['CAD_USD@' + date]: 0.75 },
  };
  const result = buildTaxLedger(sources, 'all');
  expect(result.totalGrossSales).toBe(55);
  expect(result.totalOperatingExpenses).toBe(3);
  expect(ledgerCsvRows(result.allLedger, 'USD')[0]).toContain('Amount (USD)');
  expect(computeCashFlowMetrics(sources, 'all')).toMatchObject({ grossSales: 55, operatingExpenses: 3 });
});
