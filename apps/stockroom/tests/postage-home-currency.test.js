// Postage in a shop that keeps its books in US dollars. Every cost used to be valued in Canadian dollars without
// saying so, so a $10 US label counted as $14 and a CA$14 Canada Post label counted as US$14.
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { loadApp, makeBook } from './helpers/load-app.js';
import { refundExpense } from '../src/lib/carriers/shippo-invoices.js';

const RATE = 0.7;
let app, shipping;
const order = (over = {}) => ({
  num: 'LM-501', chan: 'Website', qty: 1, price: 40, date: '2026-09-20',
  shipCountry: 'US', shipState: 'NY', shippingPaid: 12, shippingCurrency: 'USD', ...over,
});
const label = (over = {}) => ({
  ref: 'shippo:t1', cat: 'Shipping & Postage', desc: 'Label', currency: 'USD', amount: 10, baseAmount: 10, baseCurrency: 'USD', fxRate: 1,
  shippingMatchStatus: 'matched', shippingOrderNumber: 'LM-501', date: '2026-09-21', ...over,
});

beforeAll(async () => {
  app = await loadApp({ books: [makeBook({ id: 'a', title: 'A', currency: 'US$' })], states: { a: { hist: [order()] } } });
  shipping = await import('../src/features/shipping.js');
}, 30000);

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
  app.main.TAX_CENTER.settings = { baseCurrency: 'USD' };
  app.main.TAX_CENTER.businessExpenses = [];
  const cache = app.main._fxRateCache;
  for (const key of Object.keys(cache)) delete cache[key];
  cache.CAD_USD = RATE;
  cache.USD_CAD = 1.4;
});
afterEach(() => vi.unstubAllGlobals());

const buy = (over = {}) => shipping.processShippoTxToExpense(
  { object_created: '2026-09-21T10:00:00Z', rate: { amount: '10.00', currency: 'USD', ...over } }, '', 't1', 'shippo:t1', 0, { shipment: {}, shippoOrder: {} }, [],
);

describe('a label imported from the shipping account', () => {
  it('counts a US-dollar label at what was paid', async () => {
    expect(await buy()).toMatchObject({ currency: 'USD', amount: 10, baseAmount: 10, baseCurrency: 'USD', fxRate: 1, fxMissing: false });
  });
  it('converts a Canadian label into US dollars', async () => {
    expect(await buy({ currency: 'CAD' })).toMatchObject({ currency: 'CAD', amount: 10, baseAmount: 7, baseCurrency: 'USD', fxMissing: false });
  });
  it('leaves it unvalued, never one for one, when no rate is known', async () => {
    delete app.main._fxRateCache.CAD_USD;
    expect(await buy({ currency: 'CAD', amount: '10.00' })).toMatchObject({ amount: 10, baseAmount: null, fxRate: null, fxMissing: true, baseCurrency: 'USD' });
  });
  it('still counts in Canadian dollars in a Canadian shop', async () => {
    app.main.TAX_CENTER.settings = { baseCurrency: 'CAD' };
    expect(await buy()).toMatchObject({ baseAmount: 14, baseCurrency: 'CAD', fxRate: 1.4 });
  });
});

describe('older Canada Post labels bought in the app', () => {
  const old = () => ({ ref: 'canadapost:111', category: 'Shipping & Postage', amount: 14, currency: 'CAD', date: '2026-09-21' });
  it('waits for a rate in a US-dollar shop instead of calling CA$14 US$14', () => {
    app.main.TAX_CENTER.businessExpenses = [old()];
    expect(shipping.repairInAppCanadaPostExpenses()).toBe(1);
    expect(app.main.TAX_CENTER.businessExpenses[0]).toMatchObject({ cat: 'Shipping & Postage', baseAmount: null, fxMissing: true, baseCurrency: 'USD' });
  });
  it('is worth what it cost in a Canadian shop', () => {
    app.main.TAX_CENTER.settings = { baseCurrency: 'CAD' };
    app.main.TAX_CENTER.businessExpenses = [old()];
    shipping.repairInAppCanadaPostExpenses();
    expect(app.main.TAX_CENTER.businessExpenses[0]).toMatchObject({ baseAmount: 14, fxRate: 1, fxMissing: false, baseCurrency: 'CAD' });
  });
});

describe('does shipping pay for itself', () => {
  it('includes a US-dollar shop’s own orders and compares like with like', () => {
    app.main.TAX_CENTER.businessExpenses = [label()];
    expect(shipping.websiteOrdersForPricing()).toEqual([expect.objectContaining({ num: '#LM-501', paid: 12, postage: 10 })]);
  });
  it('converts a Canada Post label before comparing it', () => {
    app.main.TAX_CENTER.businessExpenses = [label({ ref: 'canadapost:9', currency: 'CAD', amount: 20, baseAmount: null, fxRate: null, fxMissing: false })];
    expect(shipping.websiteOrdersForPricing()[0].postage).toBe(14);
  });
  it('counts a label still waiting for its rate at today’s rate, not at its Canadian figure or as free', () => {
    app.main.TAX_CENTER.businessExpenses = [label({ ref: 'canadapost:9', currency: 'CAD', amount: 20, baseAmount: null, fxRate: null, fxMissing: true })];
    expect(shipping.websiteOrdersForPricing()[0].postage).toBe(14);
  });
});

it('a refund says which currency its value is in, like the label it cancels', () => {
  expect(refundExpense({ id: 'r1' }, label())).toMatchObject({ baseAmount: -10, baseCurrency: 'USD' });
});
