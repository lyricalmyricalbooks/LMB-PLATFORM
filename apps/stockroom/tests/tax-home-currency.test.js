// A US-dollar shop's Tax Centre: every amount is worked out and stored in US dollars, never in Canadian dollars that
// are then read as US dollars.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadApp, makeBook } from './helpers/load-app.js';
import { buildHarness } from './helpers/extract-decl.js';
import { buildTaxLedger, tripsForYear, tripsSummary } from '../src/lib/tax-ledger.js';
import { bookkeeperTaxCopy } from '../src/lib/bookkeeper-copy.js';
import { suggestedTaxBookName } from '../src/lib/bookkeeping-days.js';
import { desiredWebsiteRows, rowPatch } from '../src/lib/website-link.js';
import { roundCents } from '../src/lib/money.js';

vi.mock('../src/lib/shop-profile.js', async original => ({
  ...await original(), HOME_CURRENCY: 'USD', HOME_SIGN: 'US$',
}));

const date = '2026-03-10';
const sources = (businessExpenses, settings = { baseCurrency: 'USD' }) => ({
  books: {}, states: {}, taxCenter: { settings, businessExpenses }, fxRateCache: { USD_CAD: 1.4, CAD_USD: 0.7 },
});

/** The Stripe fee planner and writer with a made-up rate service. */
function stripeHarness({ rate = 0, TAX_CENTER = { businessExpenses: [], settings: { baseCurrency: 'USD' } }, home = 'USD' } = {}) {
  const asked = [];
  const answer = async (from, to) => { asked.push(`${from}_${to}`); return rate ? { rate } : null; };
  const h = buildHarness({
    names: ['planStripeFeeRows', 'writeStripeFeeRows', '_stripeMinorToMajor'],
    deps: {
      TAX_CENTER, HOME_CURRENCY: home, _fxRateCache: {}, roundCents, today: () => '2026-06-01', isZeroDecimalCurrency: () => false,
      fetchHistoricalRate: answer, fetchLiveRate: answer,
      resolveExpenseRate: async (cur, day, base) => cur === base ? 1 : (await answer(cur, base))?.rate || 0,
    },
    returns: '{ planStripeFeeRows, writeStripeFeeRows }',
  });
  return { ...h, TAX_CENTER, asked };
}
const usdFees = { year: 2025, cur: 'usd', salesFeeMinor: 30000, salesCount: 12, stripeBillingMinor: 0 };

describe('in a US-dollar shop', () => {
  it('files US$300 of Stripe fees as US$300, not as their Canadian value', async () => {
    const h = stripeHarness({ rate: 1.37 });
    h.writeStripeFeeRows(await h.planStripeFeeRows([usdFees]));
    expect(h.TAX_CENTER.businessExpenses[0]).toMatchObject({ amount: 300, currency: 'USD', baseAmount: 300, baseCurrency: 'USD' });
    expect(buildTaxLedger(sources(h.TAX_CENTER.businessExpenses), '2025').totalOperatingExpenses).toBe(300);
  });

  it('reads fees and subscriptions an older version valued in Canadian dollars at what was charged', () => {
    const old = [
      { id: 1, date, desc: 'Web host (Recurring)', currency: 'USD', amount: 100, fxRate: 1.4, baseAmount: 140, trip: 'Fair' },
    ];
    expect(buildTaxLedger(sources(old), '2026').totalOperatingExpenses).toBe(100);
    expect(tripsSummary(sources(old).taxCenter).Fair.total).toBe(100);
  });

  it('adds up in US dollars when the saved settings name no currency', () => {
    const rows = [{ id: 1, date, currency: 'USD', amount: 100, trip: 'Fair' }];
    const s = sources(rows, { inPersonTax: { rate: '5' } });
    expect(buildTaxLedger(s, '2026').totalOperatingExpenses).toBe(100);
    expect(tripsSummary(s.taxCenter, s.fxRateCache).Fair.total).toBe(100);
    expect(tripsForYear(s.taxCenter, s.fxRateCache, '2026').Fair.total).toBe(100);
    expect(bookkeeperTaxCopy(s.taxCenter).baseCurrency).toBe('USD');
  });
});

describe('a website order in a US-dollar shop', () => {
  const web = {
    orderId: 'o1', hash: 'h1', paidDay: date, paymentStatus: 'paid', refundState: 'none', totals: { subtotal: 30, shipping: 5, total: 35 },
    charged: { currency: 'USD', amountMinor: 3500 }, books: { b: { net: 1, sold: 1, restocked: 0, merchCAD: 30 } }, firstBook: 'b',
  };
  const income = (row, currency) => buildTaxLedger({
    ...sources([]), books: { b: { id: 'b', title: 'Dawn', currency } }, states: { b: { hist: [row] } },
    fxRateCache: { USD_CAD: 1.4, CAD_USD: 0.7, ['CAD_USD@' + date]: 0.7 },
  }, '2026').totalGrossSales;

  it('counts a US$30 book and US$5 delivery as US$35', () => {
    const { rows, needsRate } = desiredWebsiteRows(web, { bookCurrencyOf: () => 'USD', cadRateFor: () => null });
    expect(needsRate).toEqual([]);
    expect(rows[0].row).toMatchObject({ price: 30, cur: 'USD', shippingPaid: 5, shippingCurrency: 'USD' });
    expect(income(rows[0].row, 'US$')).toBe(35);
  });

  it('leaves a linked sale’s own CA$8 delivery in Canadian dollars, and marks a matching US$5 as US dollars', () => {
    const { rows } = desiredWebsiteRows(web, { bookCurrencyOf: () => 'USD', cadRateFor: () => null });
    const byHand = { num: '#1', qty: 1, price: 30, shippingPaid: 8 };
    const first = rowPatch(byHand, rows[0].row);
    expect(first).not.toHaveProperty('shippingPaid');
    expect(first).not.toHaveProperty('shippingCurrency');
    expect(rowPatch({ ...byHand, ...first }, rows[0].row) || {}).not.toHaveProperty('shippingCurrency');
    expect(rowPatch({ ...rows[0].row, shippingCurrency: undefined }, rows[0].row)).toMatchObject({ shippingCurrency: 'USD' });
  });

  it('turns the US dollars into the currency of a book priced in Canadian dollars', () => {
    const { rows } = desiredWebsiteRows(web, { bookCurrencyOf: () => 'CAD', cadRateFor: cur => (cur === 'CAD' ? 0.75 : null) });
    expect(rows[0].row).toMatchObject({ price: 40, cur: 'CAD', payment: { currency: 'USD', amount: 30 } });
    expect(rows[0].row.cadRate).toBeUndefined();
    expect(income(rows[0].row, 'CA$')).toBe(35);
  });

  it('takes a US-dollar part refund off as it is', () => {
    const part = { ...web, charged: {}, refundState: 'partial', refund: { currency: 'USD', amountMinor: 1000 } };
    const { rows, refundUnknown } = desiredWebsiteRows(part, { bookCurrencyOf: () => 'USD' });
    expect(refundUnknown).toBe(false);
    expect(rows[0].row.price).toBe(20);
  });
});

describe('with no exchange rate to be had', () => {
  it('flags Stripe fees in another currency instead of filing them one for one', async () => {
    const h = stripeHarness({ home: 'CAD', TAX_CENTER: { businessExpenses: [], settings: { baseCurrency: 'CAD' } } });
    h.writeStripeFeeRows(await h.planStripeFeeRows([usdFees]));
    expect(h.TAX_CENTER.businessExpenses[0]).toMatchObject({ amount: 300, baseAmount: null, fxRate: null, fxMissing: true });
  });

  it('clears the flag once a later run finds the rate, rounded to the cent', async () => {
    const TAX_CENTER = { businessExpenses: [], settings: { baseCurrency: 'CAD' } };
    const offline = stripeHarness({ home: 'CAD', TAX_CENTER });
    offline.writeStripeFeeRows(await offline.planStripeFeeRows([usdFees]));
    const online = stripeHarness({ home: 'CAD', TAX_CENTER, rate: 1.37123 });
    online.writeStripeFeeRows(await online.planStripeFeeRows([{ ...usdFees, salesFeeMinor: 30033 }]));
    expect(TAX_CENTER.businessExpenses).toHaveLength(1);
    expect(TAX_CENTER.businessExpenses[0]).toMatchObject({ baseAmount: 411.82, fxMissing: false });
  });
});

describe('on the screen', () => {
  let app;
  beforeAll(async () => { app = await loadApp({ books: [makeBook({ id: 'bk', currency: 'US$' })] }); }, 30000);

  it('posts a US$100 subscription charge as US$100', async () => {
    const tc = app.main.TAX_CENTER;
    Object.assign(app.main._fxRateCache, { USD_CAD: 1.4 });
    tc.recurring = [{ id: 'r1', desc: 'Web host', cat: 'Software & Subscriptions', currency: 'USD', amount: 100, startDate: app.main.today() }];
    app.window.processRecurringExpenses();
    await app.settle();
    const line = tc.businessExpenses.find(e => e.recurringId === 'r1');
    expect(line).toMatchObject({ amount: 100, baseAmount: 100, baseCurrency: 'USD' });
  });

  it('reads a leftover Canadian setting as the shop\'s own currency, as the admin does', async () => {
    app.cloud.settings.taxCenter = { settings: { baseCurrency: 'CAD', lastRateSync: app.main.today(), rates: { USD_CAD: 1.4 } }, businessExpenses: [] };
    app.window._fbLoadSettings = async key => app.cloud.settings[key];
    await app.window.loadTaxCenter();
    expect(app.main.TAX_CENTER.settings.baseCurrency).toBe('USD');
  });

  it('does not suggest a Canadian tax name', () => {
    document.getElementById('tc-ip-tax-rate').value = '5';
    document.getElementById("tc-ip-tax-rate").dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.getElementById('tc-ip-tax-hint').textContent).toContain('Sales tax');
    expect(document.getElementById('tc-ip-tax-hint').textContent).not.toContain('GST');
    expect(suggestedTaxBookName({ country: 'United States', rate: 5 })).not.toContain('GST');
  });
});
