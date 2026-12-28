// A US-dollar shop whose saved settings never named a currency: its receipts
// and costs count in US dollars, never as Canadian ones.
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { loadApp, makeBook } from './helpers/load-app.js';

vi.mock('../src/lib/shop-profile.js', async original => ({ ...await original(), HOME_CURRENCY: 'USD', HOME_SIGN: 'US$' }));

let app, win, receipts;
const $ = id => document.getElementById(id);

beforeAll(async () => {
  app = await loadApp({ books: [makeBook({ id: 'harbour', currency: 'US$' })] });
  win = app.window;
  receipts = await import('../src/features/receipts.js');
  globalThis.DataTransfer = win.DataTransfer = class { constructor() { this.files = []; this.items = { add: f => this.files.push(f) }; } };
}, 30000);
beforeEach(async () => {
  await app.resetBook('harbour', {});
  win.switchBook('harbour');
  Object.assign(app.main.TAX_CENTER, { businessExpenses: [], settings: { geminiKey: '' } });
  Object.assign(app.main._fxRateCache, { USD_CAD: 1.4, CAD_USD: 0.7 });
});

describe('receipts in a US-dollar shop', () => {
  it('values a book cost in US dollars', async () => {
    $('exp-desc').value = 'Paper'; $('exp-amount').value = '20'; $('exp-date').value = '2026-03-02'; $('exp-cur').value = 'USD';
    await win.submitExpense(); await app.settle();
    expect(app.main.states.harbour.expenses[0]).toMatchObject({ currency: 'USD', baseCurrency: 'USD', baseAmount: 20 });
  });

  it('names the money of a receipt in US dollars in the alert', async () => {
    const { describeReceiptSweep } = await import('../src/lib/receipt-ready.js');
    const draft = { vendor: 'Uline', amount: 45, category: 'Other' };
    expect(JSON.stringify(describeReceiptSweep({ found: [draft], ready: [draft] }))).toContain('USD 45.00');
    expect(JSON.stringify(describeReceiptSweep({ found: [draft], ready: [draft] }))).not.toContain('CAD');
  });

  it('shows the cost column in US dollars', async () => {
    win.renderExpenses();
    expect($('exp-head-row').textContent).toContain('Amount (USD)');
  });

  it('takes a label, a subscription and a receipt with no currency as US dollars', async () => {
    const { normalizeShippingEmail, buildPostageExpense, normalizeCanadaPostShipment } = await import('../src/lib/postage-intake.js');
    const { normalizeRecurring } = await import('../src/lib/recurring.js');
    const label = normalizeShippingEmail({ trackingNumber: '9400111899223197428490', amount: 8 });
    expect(label.currency).toBe('USD');
    expect(buildPostageExpense(label)).toMatchObject({ currency: 'USD', baseAmount: 8 });
    expect(normalizeRecurring({ amount: 5 }).currency).toBe('USD');
    // Canada Post charges Canadian dollars whoever is asking, and that is not US dollars one for one.
    const cp = buildPostageExpense(normalizeCanadaPostShipment({ trackingPin: '1' }, {}, {}, { dueAmount: 12 }));
    expect(cp).toMatchObject({ currency: 'CAD', amount: 12, baseAmount: null, fxMissing: true });
  });
});
