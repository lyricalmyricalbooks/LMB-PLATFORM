// The Tax Centre's own forms on the real app: a second press never records a cost twice, an edit without a connection
// keeps a known value, and Stripe's total is compared with sales in one currency.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadApp, makeBook } from './helpers/load-app.js';

const $ = id => document.getElementById(id);
let app, tc;

beforeAll(async () => {
  app = await loadApp({ books: [
    makeBook({ id: 'bk', productionCost: 1000 }),
    makeBook({ id: 'eur', title: 'Roads', currency: '€' }),
    makeBook({ id: 'practice', title: 'Test page' }),
  ] });
}, 30000);

beforeEach(async () => {
  app.setOnline(true);
  tc = app.main.TAX_CENTER;
  tc.businessExpenses = [];
  tc.recurring = [];
  for (const k of Object.keys(app.main._fxRateCache)) delete app.main._fxRateCache[k];
  await app.resetBook('bk', { hist: [], stock: 100 });
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network disabled in tests'))));
});

/** A rate service that answers only when released, like a slow phone connection. */
function slowRates(rate) {
  let release;
  const gate = new Promise(r => { release = r; });
  vi.stubGlobal('fetch', vi.fn(async () => {
    await gate;
    return { ok: true, status: 200, json: async () => ({ rates: { CAD: rate }, amount: 1 }) };
  }));
  return release;
}

describe('Log Business Expense', () => {
  it('records one expense when pressed twice while the exchange rate loads', async () => {
    const release = slowRates(1.4);
    $('tc-exp-desc').value = 'Paper';
    $('tc-exp-cat').value = 'Office Supplies';
    $('tc-exp-cur').value = 'USD';
    $('tc-exp-amount').value = '100';
    $('tc-exp-date').value = '2026-03-10';
    const presses = [app.window.submitTaxExpense(), app.window.submitTaxExpense()];
    await app.settle();
    release();
    await Promise.all(presses);
    await app.settle();
    expect(tc.businessExpenses.map(e => e.amount)).toEqual([100]);
    // And the next one still goes in.
    $('tc-exp-desc').value = 'Ink';
    $('tc-exp-cur').value = 'CAD';
    $('tc-exp-amount').value = '20';
    await app.window.submitTaxExpense();
    expect(tc.businessExpenses).toHaveLength(2);
  });
});

describe('editing an expense with no connection', () => {
  const cost = { id: 7, date: '2026-03-10', desc: 'Papr', cat: 'Office Supplies', currency: 'USD', amount: 100, fxRate: 1.4, baseCurrency: 'CAD', baseAmount: 140, receipt: '' };
  const edit = async fill => {
    tc.businessExpenses = [{ ...cost }];
    app.setOnline(false);
    app.window.openEditExpense('businessExpense', '', 7);
    fill();
    await app.window.saveExpenseEdit();
    return tc.businessExpenses[0];
  };

  it('keeps the value when only the words changed', async () => {
    expect(await edit(() => { $('edit-exp-desc').value = 'Paper'; })).toMatchObject({ desc: 'Paper', baseAmount: 140, fxRate: 1.4 });
  });

  it('keeps the value of a receipt already converted into the book currency', async () => {
    app.main.states.bk.expenses = [{ ...cost, currency: 'CAD', amount: 140, origCurrency: 'USD', origAmount: 100 }];
    app.setOnline(false);
    app.window.openEditExpense('bookExpense', 'bk', 7);
    $('edit-exp-desc').value = 'Paper';
    await app.window.saveExpenseEdit();
    expect(app.main.states.bk.expenses[0]).toMatchObject({ desc: 'Paper', baseAmount: 140 });
  });

  it('waits for a rate when the amount changed', async () => {
    expect(await edit(() => { $('edit-exp-amount').value = '50'; })).toMatchObject({ amount: 50, baseAmount: null, fxMissing: true });
  });
});

describe('recording a physical disposal', () => {
  it('takes the copies off once when pressed twice', async () => {
    app.window.openInventoryWriteOffModal();
    $('wo-book-id').value = 'bk';
    app.window.setInventoryAdjustmentMode('disposal');
    $('wo-qty').value = '5';
    $('wo-evidence').value = 'Photo';
    // The real save answers true; the fake one answers nothing.
    app.window._fbSaveSettings = async (key, data) => { app.cloud.settings[key] = data; return true; };
    await Promise.all([app.window.submitInventoryWriteOff(), app.window.submitInventoryWriteOff()]);
    await app.settle();
    expect(tc.businessExpenses).toHaveLength(1);
    expect(app.main.states.bk.stock).toBe(95);
  });
});

describe('the ledger row buttons, when two sales share an order number', () => {
  const sales = () => [
    { num: 'Receipt 12', date: '2026-03-01', chan: 'Book Fair', qty: 1, price: 40, sheetsId: 'evt-a', cur: 'CAD', shippingPaid: 5 },
    { num: 'Receipt 12', date: '2026-03-02', chan: 'Book Fair', qty: 1, price: 25, sheetsId: 'evt-b', cur: 'CAD', shippingPaid: 9 },
  ];
  const press = (label, text) => {
    const row = [...document.querySelectorAll('.tc-ledger-row')].find(r => r.textContent.includes(text));
    new Function(row.querySelector(`[aria-label="${label}"]`).getAttribute('onclick'))();
  };
  beforeEach(async () => {
    await app.resetBook('bk', { hist: sales(), stock: 98, sold: 2, revenue: 65 });
    app.window.switchTab('taxcentre');
    $('tc-year').value = 'all';
    app.window.renderTaxCenter();
  });

  it('deletes the sale whose row was pressed', async () => {
    press('Delete entry', '25.00');
    await app.answerConfirm(true);
    expect(app.main.states.bk.hist.map(h => h.price)).toEqual([40]);
  });

  it('opens the sale whose row was pressed', () => {
    press('Edit entry', '25.00');
    expect($('edit-price').value).toBe('25.00');
  });

  it('clears the delivery money of the row that was pressed', async () => {
    press('Delete entry', '9.00');
    await app.answerConfirm(true);
    expect(app.main.states.bk.hist.map(h => h.shippingPaid)).toEqual([5, 0]);
  });
});

describe('Compare with sales', () => {
  it('turns euro sales into Canadian dollars and leaves practice books out', async () => {
    const date = '2025-05-01';
    Object.assign(app.main._fxRateCache, { ['EUR_CAD@' + date]: 1.5 });
    app.main.states.eur.hist = [{ date, qty: 2, price: 50 }];
    app.main.states.practice.hist = [{ date, qty: 1, price: 999 }];
    window._stripeFeesLedgerData = [{ year: 2025, cur: 'cad', salesGrossMinor: 15000, salesFeeMinor: 0, stripeBillingMinor: 0 }];
    await app.window.reconcileStripeAgainstSales();
    const row = [...document.querySelectorAll('#stripe-fees-reconcile-wrap tbody tr')].map(r => [...r.cells].map(c => c.textContent.trim()));
    expect(row).toEqual([['2025', '150.00', '150.00', '+0.00', '✓ Matches']]);
  });

  it('says when a rate is missing instead of comparing one for one', async () => {
    const date = '2025-05-01';
    app.main.states.eur.hist = [{ date, qty: 2, price: 50 }];
    app.main.states.practice.hist = [];
    window._stripeFeesLedgerData = [{ year: 2025, cur: 'usd', salesGrossMinor: 15000, salesFeeMinor: 0, stripeBillingMinor: 0 }];
    await app.window.reconcileStripeAgainstSales();
    const text = $('stripe-fees-reconcile-wrap').textContent;
    expect(text).not.toContain('150.00');
    expect(text).toContain('waiting for an exchange rate');
    expect(document.querySelector('#stripe-fees-reconcile-wrap tbody tr').cells[3].textContent.trim()).toBe('—');
  });
});

describe('Tax on in-person sales', () => {
  it('accepts a rate typed with a comma', async () => {
    $('tc-ip-tax-rate').value = '9,975';
    $('tc-ip-tax-rate').dispatchEvent(new Event('input', { bubbles: true }));
    expect($('tc-ip-tax-hint').textContent).toContain('9.975%');
    $('tc-ip-tax-rate').dispatchEvent(new Event('change', { bubbles: true }));
    await app.settle();
    const { inPersonTaxOf } = await import('../src/lib/bookkeeping-days.js');
    expect(inPersonTaxOf(tc.settings.inPersonTax)).toMatchObject({ rate: 9.975 });
  });
});
