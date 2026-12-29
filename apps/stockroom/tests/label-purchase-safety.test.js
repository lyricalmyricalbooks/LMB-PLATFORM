// Money paths of label buying, run against faked carrier answers: a label is
// never paid for twice, never bought for details other than the ones priced,
// and never refunded in another label's place.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { customsDefaults, productCustoms } from '../src/lib/customs-defaults.js';
import { buildHarness, extractDecl } from './helpers/extract-decl.js';
import { normalizeShippingOrderNumber, persistManualShippingLink } from '../src/lib/shipping-reconciliation.js';
import { findOrderInAnyBook } from '../src/lib/ship-queue.js';
import { findExistingLabel } from '../src/lib/carriers/label-duplicate-guard.js';
import { batchCustomsDeclaration, comparableRatePrice, scaledParcel } from '../src/lib/batch-shipping.js';
import { orderParcelPlan, parcelLinesFromLedgerEntry } from '../src/lib/order-parcel-prefill.js';
import { hasNoPostalCodes } from '../src/lib/countries.js';
import { refundState } from '../src/lib/carriers/label-refunds.js';
import { localDay } from '../src/lib/calendar-day.js';
import * as pending from '../src/lib/carriers/pending-purchases.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const SOLD = { status: 'SUCCESS', object_id: 'tx1', rate: { object_id: 'rate1' }, tracking_number: 'TRK1', label_url: 'https://labels.example.com/1.pdf' };
const RATE = { object_id: 'rate1', provider: 'Canada Post', servicelevel: { name: 'Expedited' }, amount: '12.00', currency: 'CAD', estimated_days: 3 };

const FIELDS = {
  'sf-name': 'Test Press', 'sf-company': '', 'sf-phone': '4165550100', 'sf-street1': '9 Sender St', 'sf-street2': '', 'sf-city': 'Toronto',
  'sf-state': 'ON', 'sf-zip': 'M5V 2T6', 'sf-country': 'CA',
  'st-name': 'First Buyer', 'st-company': '', 'st-phone': '', 'st-street1': '1 First St', 'st-street2': '', 'st-city': 'Ottawa',
  'st-state': 'ON', 'st-zip': 'K1A 0B1', 'st-country': 'CA',
  'sp-length': '20', 'sp-width': '15', 'sp-height': '2', 'sp-dim-unit': 'cm', 'sp-weight': '0.5', 'sp-weight-unit': 'kg', 'sp-qty': '1',
};

function form() {
  document.body.innerHTML = Object.keys(FIELDS).map(id => `<input id="${id}">`).join('')
    + '<select id="ship-prefill-dest"></select><input type="checkbox" id="ship-save-origin">'
    + '<div id="ship-results-placeholder"></div><div id="ship-results-loading"></div><div id="ship-results-list"></div>'
    + '<div id="canadapost-rates-card"></div>';
  Object.entries(FIELDS).forEach(([id, v]) => { $(id).value = v; });
  $('ship-prefill-dest').dataset.orderNumber = '#WEB-1';
}
/** Made-up rates: CA$1.40 to the US dollar. */
const resolveExpenseRate = async (from, _day, to) => (from === to ? 1 : { USD_CAD: 1.4, CAD_USD: 0.7 }[`${from}_${to}`] || 0);
const $ = id => document.getElementById(id);

beforeEach(() => { localStorage.clear(); form(); vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 500 }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });

function shippo({ confirm = async () => true, names = [], save = async () => true } = {}) {
  const states = { a: { hist: [{ num: '#WEB-1', shipName: 'First Buyer' }, { num: '#WEB-2', shipName: 'Second Buyer' }] } };
  const TAX_CENTER = { settings: { shippoKey: 'shippo_live_made_up' }, businessExpenses: [] };
  const toasts = [];
  const noop = () => {};
  const fns = buildHarness({
    names: [
      'purchaseShippoRate', 'sendShippoPurchase', 'settleEarlierShippoPurchase', 'recordShippoPurchase', 'SHIPPO_RECHECK_MS',
      'SHIPPO_NEVER_ARRIVED_MS', 'SHIPPO_LOOKUP_PAGES', 'findShippoPurchase', 'fetchShippoTransactionsPageAPI', 'findOrderAcrossBooks', 'buyShippoLabel', 'buyShippoLabelOnce',
      'readShippoShipment', 'shippoQuoteKey', 'clearShippingQuotes', 'calculateShippoRates', 'readShippoDestinationAddress',
      'isInternationalShipment', 'cadRatesFor', 'shopCurrency', 'valueInShopMoney', ...names,
    ],
    deps: {
      $, TAX_CENTER, states, ...pending, refundState, localDay, normalizeShippingOrderNumber, findOrderInAnyBook, comparableRatePrice,
      isShippoTestKey: () => false, today: () => '2026-12-28', saveState: noop, renderHist: noop, checkNewPostageLosses: noop,
      saveShippoLabelLocally: async () => null, roundCents: n => n, enrichShippoExpense: e => e, getShippingReconciliationOrders: () => [],
      saveTaxCenter: () => save(), COST_NOT_SAVED: 'Don’t buy it again', renderTaxCenter: noop, renderShippingAnalysisHub: noop, renderExpenses: noop,
      showToast: m => toasts.push(m), currentDestinationVerification: () => null, confirmNoExistingLabel: async () => true,
      confirmDialog: confirm, normalizeCountryCode: c => c, clearFieldErrors: noop, shippoRateFormState: () => ({ rules: [], missing: [] }),
      renderShippoRateReadiness: noop, shippingFormFingerprint: () => '', renderShippingChargePrediction: noop, setCarrierTilePrice: noop,
      selectedOrderShippingPaid: () => 0, rateCoverageNoteHtml: () => '', rateCoverageTagHtml: () => '', isCanadaPostRate: () => false,
      renderShippoDiagnostics: () => 'No rates', calculateZonosDutiesHandler: async () => {},
      escapeHtml: v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
      fetchLiveRate: async () => ({ rate: 1.4 }), _fxRateCache: {}, HOME_CURRENCY: 'CAD', resolveExpenseRate,
    },
    moduleState: 'let _shippoPurchaseInFlight = false; let _shippoQuotedFor = ""; let _shippoQuoteRequest = 0; let _cpQuotedFor = ""; let _cpQuoteRequest = 0;',
    returns: '{ purchaseShippoRate, buyShippoLabel, calculateShippoRates, clearShippingQuotes, findOrderAcrossBooks }',
  });
  vi.stubGlobal('open', vi.fn());
  return { ...fns, states, TAX_CENTER, toasts };
}

/** Shippo with made-up answers: counts what it was asked to sell. */
function fakeShippo({ sell, list = () => json({ results: [] }), quote = () => json({ rates: [RATE] }) }) {
  const calls = { sold: 0, bodies: [] };
  vi.stubGlobal('fetch', vi.fn(async (url, opts = {}) => {
    if (String(url).includes('/shipments/')) return quote(JSON.parse(opts.body));
    if (opts.method === 'POST') { calls.sold++; return sell(JSON.parse(opts.body)); }
    return list(String(url));
  }));
  return calls;
}
const dropped = () => { throw new TypeError('Failed to fetch'); };
const buy = { rateId: 'rate1', provider: 'Canada Post', serviceName: 'Expedited', amount: 12, currency: 'CAD', orderNumber: '#WEB-1' };

describe('a Shippo purchase whose answer is lost', () => {
  it('finds the label Shippo sold, and books it instead of calling it a failure', async () => {
    const s = shippo();
    const calls = fakeShippo({ sell: dropped, list: () => json({ results: [SOLD] }) });
    await expect(s.purchaseShippoRate(buy)).resolves.toMatchObject({ trackingNumber: 'TRK1' });
    expect(calls.sold).toBe(1);
    expect(s.states.a.hist[0]).toMatchObject({ shipped: true, trackingNumber: 'TRK1' });
    expect(s.TAX_CENTER.businessExpenses).toHaveLength(1);
  });

  it('treats "still working on it" as unanswered, not as refused', async () => {
    const s = shippo();
    fakeShippo({ sell: () => json({ status: 'QUEUED', object_id: 'tx1', messages: [] }), list: () => json({ results: [SOLD] }) });
    await expect(s.purchaseShippoRate(buy)).resolves.toMatchObject({ transactionId: 'tx1' });
  });

  it('checks the first try before paying again, even with a new price', async () => {
    const s = shippo();
    let online = false;
    const calls = fakeShippo({ sell: dropped, list: () => (online ? json({ results: [SOLD] }) : dropped()) });
    await expect(s.purchaseShippoRate(buy)).rejects.toMatchObject({ outcomeUnknown: true });
    await expect(s.purchaseShippoRate({ ...buy, rateId: 'rate2' })).rejects.toMatchObject({ outcomeUnknown: true });
    online = true;
    await expect(s.purchaseShippoRate({ ...buy, rateId: 'rate2' })).resolves.toMatchObject({ trackingNumber: 'TRK1', recovered: true });
    expect(calls.sold).toBe(1);
  });

  it('lets another order buy, and this one too once Shippo clearly never got it', async () => {
    const s = shippo();
    let answer = dropped;
    const calls = fakeShippo({ sell: b => answer(b) });
    await expect(s.purchaseShippoRate(buy)).rejects.toMatchObject({ outcomeUnknown: true });
    answer = b => json({ ...SOLD, object_id: `tx-${b.rate}`, rate: b.rate });
    await expect(s.purchaseShippoRate({ ...buy, rateId: 'rate2', orderNumber: '#WEB-2' })).resolves.toBeTruthy();
    vi.setSystemTime(Date.now() + 6 * 60 * 1000);
    await expect(s.purchaseShippoRate({ ...buy, rateId: 'rate3' })).resolves.toMatchObject({ transactionId: 'tx-rate3' });
    expect(calls.sold).toBe(3);
  });

  it('finds an earlier label many pages back, and buys nothing when the list can’t be read to its end', async () => {
    const s = shippo();
    let answer = dropped;
    let list = dropped;
    const calls = fakeShippo({ sell: () => answer(), list: url => list(url) });
    await expect(s.purchaseShippoRate(buy)).rejects.toMatchObject({ outcomeUnknown: true });
    answer = () => json({ ...SOLD, object_id: 'tx2', rate: 'rate2' });
    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    const pageOf = url => Number(new URL(url).searchParams.get('page'));
    list = url => (pageOf(url) < 3 ? json({ results: [], next: 'more' }) : dropped());
    await expect(s.purchaseShippoRate({ ...buy, rateId: 'rate2' })).rejects.toMatchObject({ outcomeUnknown: true });
    list = url => json(pageOf(url) < 3 ? { results: [], next: 'more' } : { results: [SOLD], next: null });
    await expect(s.purchaseShippoRate({ ...buy, rateId: 'rate2' })).resolves.toMatchObject({ transactionId: 'tx1', recovered: true });
    expect(calls.sold).toBe(1);
  });

  it('books a label found later on the day it was paid for', async () => {
    const s = shippo();
    let list = dropped;
    fakeShippo({ sell: dropped, list: () => list() });
    await expect(s.purchaseShippoRate(buy)).rejects.toMatchObject({ outcomeUnknown: true });
    list = () => json({ results: [{ ...SOLD, object_created: '2025-12-31T17:00:00Z' }] });
    await expect(s.purchaseShippoRate(buy)).resolves.toMatchObject({ recovered: true });
    expect(s.TAX_CENTER.businessExpenses[0].date).toBe('2025-12-31');
  });

  it('buys a new label when the earlier one was imported and refunded since', async () => {
    const s = shippo();
    let answer = dropped;
    let list = dropped;
    const calls = fakeShippo({ sell: () => answer(), list: () => list() });
    await expect(s.purchaseShippoRate(buy)).rejects.toMatchObject({ outcomeUnknown: true });
    s.TAX_CENTER.businessExpenses.push({ ref: 'shippo:tx1', amount: 12, refundRequest: { status: 'REQUESTED' } });
    list = () => json({ results: [SOLD] });
    answer = () => json({ ...SOLD, object_id: 'tx2', rate: 'rate2' });
    await expect(s.purchaseShippoRate({ ...buy, rateId: 'rate2' })).resolves.toMatchObject({ transactionId: 'tx2' });
    expect(calls.sold).toBe(2);
  });

  it('books a US-dollar label at what was paid in a US-dollar shop', async () => {
    const s = shippo();
    s.TAX_CENTER.settings.baseCurrency = 'USD';
    fakeShippo({ sell: () => json({ ...SOLD }) });
    await s.purchaseShippoRate({ ...buy, currency: 'USD' });
    expect(s.TAX_CENTER.businessExpenses[0]).toMatchObject({ amount: 12, baseAmount: 12, baseCurrency: 'USD', fxRate: 1 });
  });

  it('a plain refusal is still a refusal, and can be tried again at once', async () => {
    const s = shippo();
    const calls = fakeShippo({ sell: () => json({ detail: 'No funds' }, 400) });
    await expect(s.purchaseShippoRate(buy)).rejects.toThrow(/No funds/);
    await expect(s.purchaseShippoRate(buy)).rejects.toThrow(/No funds/);
    expect(calls.sold).toBe(2);
  });
});

describe('Shippo prices belong to the parcel they were quoted for', () => {
  const press = s => s.buyShippoLabel('rate1', 'Canada Post', 'Expedited', 12, 'CAD');

  it('buys when nothing changed', async () => {
    const s = shippo(); const calls = fakeShippo({ sell: () => json(SOLD) });
    await s.calculateShippoRates(); await press(s);
    expect(calls.sold).toBe(1);
  });

  it.each([['the address', 'st-street1', '99 Other St'], ['the weight', 'sp-weight', '3']])('refuses after %s changed', async (_, id, value) => {
    const s = shippo(); const calls = fakeShippo({ sell: () => json(SOLD) });
    await s.calculateShippoRates();
    $(id).value = value;
    await press(s);
    expect(calls.sold).toBe(0);
    expect(s.toasts.at(-1)).toMatch(/Get rates again/);
  });

  it('refuses when another order was picked', async () => {
    const s = shippo(); const calls = fakeShippo({ sell: () => json(SOLD) });
    await s.calculateShippoRates();
    $('ship-prefill-dest').dataset.orderNumber = '#WEB-2';
    await press(s);
    expect(calls.sold).toBe(0);
    expect(s.states.a.hist[1].shipped).toBeUndefined();
  });

  it('marks the cheapest price across currencies', async () => {
    const s = shippo();
    fakeShippo({ sell: () => json(SOLD), quote: () => json({ rates: [{ ...RATE, object_id: 'usd', amount: '10.00', currency: 'USD' }, RATE] }) });
    await s.calculateShippoRates();
    expect(document.querySelector('.rate-card').textContent).toMatch(/Cheapest[\s\S]*12\.00 CAD/);
  });

  it('drops a slow answer that lands after a newer one', async () => {
    const s = shippo();
    const waiting = [];
    fakeShippo({ sell: () => json(SOLD), quote: () => new Promise(r => waiting.push(r)) });
    const first = s.calculateShippoRates();
    $('st-name').value = 'Second Buyer';
    const second = s.calculateShippoRates();
    waiting[1](json({ rates: [{ ...RATE, amount: '20.00' }] })); await second;
    waiting[0](json({ rates: [{ ...RATE, amount: '7.00' }] })); await first;
    expect($('ship-results-list').textContent).toContain('20.00');
    expect($('ship-results-list').textContent).not.toContain('7.00');
  });

  it('drops an answer that lands after the order was changed', async () => {
    const s = shippo();
    let answer;
    fakeShippo({ sell: () => json(SOLD), quote: () => new Promise(r => { answer = r; }) });
    const quoting = s.calculateShippoRates();
    s.clearShippingQuotes();
    answer(json({ rates: [RATE] })); await quoting;
    expect($('ship-results-list').style.display).toBe('none');
  });

  it('loading another order takes the old prices away', () => {
    for (const name of ['onShippoPreFillDestChange', 'clearShippoDestSelection']) {
      expect(extractDecl(name)).toContain('clearShippingQuotes();');
    }
  });

  it('shows Shippo’s own words as text, never as page code', async () => {
    const s = shippo();
    fakeShippo({ sell: () => json(SOLD), quote: () => json({ address_to: ['<img src=x onerror=alert(1)>'] }, 400) });
    await s.calculateShippoRates();
    expect($('ship-results-list').querySelector('img')).toBeNull();
    expect($('ship-results-list').textContent).toContain('<img src=x');
  });
});

describe('orders with more than one row', () => {
  it('sees a label on any title of the order', () => {
    const hist = [{ num: '#WEB-9' }, { num: '#WEB-9', trackingNumber: 'TRK9' }];
    expect(findExistingLabel('#WEB-9', { hist })).toMatchObject({ tracking: 'TRK9' });
  });

  it('marks the live row sent, not a cancelled copy of it', () => {
    const s = shippo();
    s.states.a.hist = [{ num: '#WEB-1', voided: true }];
    s.states.b = { hist: [{ num: '#WEB-1' }] };
    expect(s.findOrderAcrossBooks('#WEB-1').bookId).toBe('b');
  });
});

function canadaPost({ confirm = async () => true, buyLabel, settings = {}, save = async () => true, email = 'hello@mothpress.test' } = {}) {
  const states = { a: { hist: [{ num: '#WEB-1' }, { num: '#WEB-2' }] } };
  const TAX_CENTER = { settings, businessExpenses: [] };
  const toasts = []; const dialogs = [];
  const noop = () => {};
  const refund = vi.fn(async () => ({}));
  const quotes = vi.fn(async () => [{ totalPrice: 15, serviceCode: 'DOM.EP' }]);
  const fns = buildHarness({
    names: ['buyCanadaPostLabelHandler', 'setCanadaPostPurchaseBusy', 'readCanadaPostParcel', 'canadaPostQuoteKey', 'calculateCanadaPostRatesHandler', 'voidCanadaPostLabelAction', 'shopCurrency', 'valueInShopMoney'],
    deps: {
      $, TAX_CENTER, states, ...pending, normalizeShippingOrderNumber, findOrderInAnyBook, hasNoPostalCodes,
      showToast: m => toasts.push(m), normalizeCountryCode: c => c, customsDefaults, readShippoCustomsValue: (id, fallback) => $(id)?.value || fallback,
      resolveCanadaPostCredentials: () => ({ apiKey: 'k', apiSecret: 's', customerNumber: '0007654321', contractId: '' }),
      validateCanadaPostAccount: () => ({ ok: true, errors: [], customerNumber: '0007654321' }),
      currentLiveReadiness: () => ({ blockers: [] }), renderLiveReadinessChecklist: noop, currentDutyPrepaymentRoute: () => ({}),
      formatDeclarationId: v => v, validateDeclarationId: () => true, confirmNoExistingLabel: async () => true,
      confirmDialog: async (...args) => { dialogs.push(args); return confirm(...args); },
      buyCanadaPostLabel: buyLabel, getZonosAccountKey: () => '', today: () => '2026-12-28', saveState: noop, renderHist: noop,
      checkNewPostageLosses: noop, roundCents: n => n, websiteLedgerRows: () => states.a.hist.map(entry => ({ entry })),
      writeShippingLink: (e, n) => { e.shippingOrderNumber = n; }, saveTaxCenter: () => save(), COST_NOT_SAVED: 'Don’t buy it again', renderTaxCenter: noop,
      renderShippingAnalysisHub: noop, showCanadaPostLabelModal: async () => {}, nextOrderCardHtml: () => '', escapeHtml: String,
      shippingFormFingerprint: () => '', getCanadaPostRates: quotes, estimateOfflineCanadaPostRates: () => [], setCarrierTilePrice: noop,
      renderCanadaPostRatesCard: noop, getArchivedShipmentContext: () => null, refundCanadaPostShipment: refund, shopContactEmail: () => email,
      recordLabelRefundRequest: async () => {}, closeCanadaPostLabelModal: noop, showArchivedCanadaPostLabels: noop,
      HOME_CURRENCY: 'CAD', resolveExpenseRate, rateCoverageNoteHtml: () => '', selectedOrderShippingPaid: () => 0,
    },
    moduleState: 'let _cpPurchaseInFlight = false; let _cpQuotedFor = ""; let _cpQuoteRequest = 0; let _cpLabelContext = { trackingPin: "OTHER", shipmentId: "other-shipment" };',
    returns: '{ buyCanadaPostLabelHandler, calculateCanadaPostRatesHandler, voidCanadaPostLabelAction }',
  });
  return { ...fns, press: () => fns.buyCanadaPostLabelHandler('DOM.EP', 'Expedited', 15), states, TAX_CENTER, toasts, dialogs, refund, quotes };
}
const PIN = { trackingPin: '1111222233334444', shipmentId: 'ship1' };

describe('buying from Canada Post', () => {
  it('two presses waiting on their questions buy one label', async () => {
    const buyLabel = vi.fn(async () => { await new Promise(r => setTimeout(r, 50)); return PIN; });
    const s = canadaPost({ buyLabel });
    await s.calculateCanadaPostRatesHandler();
    await Promise.all([s.press(), s.press()]);
    expect(buyLabel).toHaveBeenCalledTimes(1);
  });

  it('refuses a price quoted for another parcel', async () => {
    const buyLabel = vi.fn(async () => PIN);
    const s = canadaPost({ buyLabel });
    await s.calculateCanadaPostRatesHandler();
    $('sp-weight').value = '4';
    await s.press();
    expect(buyLabel).not.toHaveBeenCalled();
    expect(s.toasts.at(-1)).toMatch(/new price before buying/);
  });

  it.each(['', '0'])('asks for the weight when it is %j instead of pricing half a kilo', async weight => {
    const s = canadaPost({ buyLabel: vi.fn() });
    $('sp-weight').value = weight;
    await s.calculateCanadaPostRatesHandler();
    expect(s.quotes).not.toHaveBeenCalled();
    expect(s.toasts.at(-1)).toMatch(/weight/);
  });

  it('books the label on the order it was bought for, even if another is opened meanwhile', async () => {
    const buyLabel = async () => { $('ship-prefill-dest').dataset.orderNumber = '#WEB-2'; return PIN; };
    const s = canadaPost({ buyLabel });
    await s.calculateCanadaPostRatesHandler();
    await s.press();
    expect(s.states.a.hist[0].trackingNumber).toBe(PIN.trackingPin);
    expect(s.states.a.hist[1].trackingNumber).toBeUndefined();
    expect(s.TAX_CENTER.businessExpenses[0].shippingOrderNumber).toBe('#WEB-1');
  });

  it.each([['USD', 10.5], ['CAD', 15]])('books a 15 Canadian dollar label at what it is worth in a %s shop', async (baseCurrency, baseAmount) => {
    const s = canadaPost({ buyLabel: async () => PIN, settings: { baseCurrency } });
    await s.calculateCanadaPostRatesHandler();
    await s.press();
    expect(s.TAX_CENTER.businessExpenses[0]).toMatchObject({ amount: 15, currency: 'CAD', baseAmount, baseCurrency, fxMissing: false });
  });

  it('never calls an unanswered purchase "failed", and warns before the next one', async () => {
    const lost = Object.assign(new Error('We could not confirm whether Canada Post created this label.'), { outcomeUnknown: true });
    const buyLabel = vi.fn(async () => { throw lost; });
    let agree = true;
    const s = canadaPost({ buyLabel, confirm: async () => agree });
    await s.calculateCanadaPostRatesHandler();
    await s.press();
    expect(s.toasts.at(-1)).not.toMatch(/failed/i);
    agree = false;
    await s.press();
    expect(s.dialogs.at(-1)[1].title).toBe('You may already have this label');
    expect(buyLabel).toHaveBeenCalledTimes(1);
  });

  it('never prices a Canadian parcel without its postal code', async () => {
    const s = canadaPost({ buyLabel: vi.fn() });
    $('st-zip').value = '';
    await s.calculateCanadaPostRatesHandler();
    expect(s.quotes).not.toHaveBeenCalled();
  });

  it('ships to a country that has no postal codes', async () => {
    const buyLabel = vi.fn(async () => PIN);
    const s = canadaPost({ buyLabel });
    $('st-zip').value = ''; $('st-country').value = 'HK';
    await s.calculateCanadaPostRatesHandler();
    await s.press();
    expect(buyLabel).toHaveBeenCalledTimes(1);
  });

  it('sends no made-up company name', async () => {
    const buyLabel = vi.fn(async () => PIN);
    const s = canadaPost({ buyLabel });
    await s.calculateCanadaPostRatesHandler();
    await s.press();
    expect(buyLabel.mock.calls[0][0].sender.company).toBe('');
  });

  it('names the shop’s own account when its card is missing', async () => {
    const s = canadaPost({ buyLabel: async () => { throw new Error('9174 payment card'); } });
    await s.calculateCanadaPostRatesHandler();
    await s.press();
    expect(s.dialogs.at(-1)[0]).toContain('0007654321');
    expect(s.dialogs.at(-1)[0]).not.toContain('0001298882');
  });
});

describe('refunding a Canada Post label', () => {
  it('never refunds the label that happens to be open instead', async () => {
    const s = canadaPost({ buyLabel: vi.fn() });
    await s.voidCanadaPostLabelAction('1234');
    expect(s.refund.mock.calls[0][0]).toMatchObject({ trackingPin: '1234', shipmentId: '1234', email: 'hello@mothpress.test' });
  });

  it('asks for the shop’s own address when it has none, and asks Canada Post for nothing', async () => {
    const s = canadaPost({ buyLabel: vi.fn(), email: '' });
    await s.voidCanadaPostLabelAction('1234');
    expect(s.refund).not.toHaveBeenCalled();
    expect(s.toasts.at(-1)).toMatch(/Add your shop’s email/);
  });

  it('a real label is refunded for real, even with practice mode on', async () => {
    const s = canadaPost({ buyLabel: vi.fn(), settings: { cpTestMode: true } });
    await s.voidCanadaPostLabelAction('1234');
    expect(s.refund.mock.calls[0][0].isTest).toBe(false);
  });
});

it('saving the shipping account key in a new US-dollar shop does not start its books in Canadian dollars', () => {
  const TAX_CENTER = {};
  const { saveShippoApiKey } = buildHarness({
    names: ['saveShippoApiKey'], returns: '({ saveShippoApiKey })',
    deps: { $: () => ({ value: 'made-up' }), TAX_CENTER, HOME_CURRENCY: 'USD', showToast() {}, saveTaxCenter: () => new Promise(() => {}) },
  });
  saveShippoApiKey();
  expect(TAX_CENTER.settings.baseCurrency).toBe('USD');
});

describe('the books could not be saved', () => {
  const sell = b => json({ ...SOLD, rate: b.rate });

  it('a bought Shippo label is found again after a reload, not paid for twice', async () => {
    let saves = false;
    const first = shippo({ save: async () => saves });
    const calls = fakeShippo({ sell, list: () => json({ results: [SOLD] }) });
    await expect(first.purchaseShippoRate(buy)).resolves.toMatchObject({ saved: false, trackingNumber: 'TRK1' });

    const reloaded = shippo({ save: async () => saves }); // nothing of the purchase reached the cloud
    saves = true;
    await expect(reloaded.purchaseShippoRate({ ...buy, rateId: 'rate2' })).resolves.toMatchObject({ recovered: true, saved: true });
    expect(calls.sold).toBe(1);
    expect(reloaded.TAX_CENTER.businessExpenses).toHaveLength(1);
    expect(pending.pendingPurchasesFor({ carrier: 'shippo', orderNumber: '#WEB-1' })).toHaveLength(0);
  });

  it('"kept on this device" while the app opens is not a failure', async () => {
    fakeShippo({ sell });
    await expect(shippo({ save: async () => 'kept' }).purchaseShippoRate(buy)).resolves.toMatchObject({ saved: true });
    expect(pending.pendingPurchasesFor({ carrier: 'shippo', orderNumber: '#WEB-1' })).toHaveLength(0);
  });

  it('a label voided after that is never handed back as already bought', async () => {
    const s = shippo({ save: async () => false });
    const calls = fakeShippo({ sell, list: () => json({ results: [SOLD] }) });
    await s.purchaseShippoRate(buy);
    pending.forgetBoughtLabel(s.TAX_CENTER.businessExpenses[0].ref);
    await s.purchaseShippoRate({ ...buy, rateId: 'rate2' });
    expect(calls.sold).toBe(2);
  });

  it('a bought Canada Post label is said to be bought, and warned about before another', async () => {
    const buyLabel = vi.fn(async () => PIN);
    let agree = true;
    const s = canadaPost({ buyLabel, confirm: async () => agree, save: async () => false });
    await s.calculateCanadaPostRatesHandler();
    await s.press();
    expect(s.toasts.some(t => /Label bought.*Don’t buy it again/.test(t))).toBe(true);
    agree = false;
    await s.press();
    expect(s.dialogs.at(-1)[0]).toMatch(/already paid for/);
    expect(buyLabel).toHaveBeenCalledTimes(1);
  });

  /** The real saveTaxCenter's two answers to a failure: false, or a throw when asked for one. */
  const failedSave = async ({ rethrow = false } = {}) => { if (rethrow) throw new Error('not saved'); return false; };
  function books(names, expense, deps = {}) {
    const toasts = [];
    const TAX_CENTER = { settings: {}, businessExpenses: [expense] };
    const noop = () => {};
    const fns = buildHarness({
      names, returns: `{ ${names.join(', ')} }`,
      deps: {
        TAX_CENTER, $: () => ({ value: 'made-up' }), HOME_CURRENCY: 'CAD', saveTaxCenter: failedSave, showToast: m => toasts.push(m),
        findPostageByKey: () => expense, persistManualShippingLink, renderShippingAnalysisHub: noop, renderTaxCenter: noop, renderExpenses: noop,
        closeManualShippoLinkModal: noop, escapeHtml: String, confirmDialog: async () => true, refundState: () => 'requested',
        refundCarrier: () => 'canadapost', refundCredit: () => ({ ref: 'canadapost-refund:1', amount: -12 }), today: () => '2026-12-28', ...deps,
      },
    });
    return { ...fns, toasts, TAX_CENTER };
  }

  it.each(['confirmSuggestedShippoLink', 'doManualShippoLink'])('%s does not claim a link that was not saved', async name => {
    const expense = { ref: 'shippo:tx1' };
    const s = books([name], expense);
    await s[name]('#WEB-1', 'k');
    expect(expense.shippingOrderNumber).toBeUndefined();
    expect(s.toasts).toEqual(['Could not save link. Please try again.']);
  });

  it('an unlink that was not saved keeps the link', async () => {
    const expense = { ref: 'shippo:tx1', shippingOrderNumber: '#WEB-1', shippingMatchStatus: 'matched', shippingMatchMethod: 'label' };
    const s = books(['unlinkShippoExpense'], expense);
    await s.unlinkShippoExpense('k');
    expect(expense).toMatchObject({ shippingOrderNumber: '#WEB-1', shippingMatchStatus: 'matched', shippingMatchMethod: 'label' });
    expect(s.toasts).toEqual(['Could not unlink. Please try again.']);
  });

  it('a refund that was not saved is not called recorded, and can be confirmed again', async () => {
    const expense = { ref: 'canadapost:1', amount: 12, refundRequest: { status: 'REQUESTED' } };
    const s = books(['markLabelRefundArrived'], expense);
    await s.markLabelRefundArrived('k');
    expect(s.TAX_CENTER.businessExpenses).toEqual([expense]);
    expect(expense.refundRequest.status).toBe('REQUESTED');
    expect(s.toasts).toEqual(['Could not save the refund. Please try again.']);
  });

  it('an account key that was not saved is not called saved', async () => {
    const s = books(['saveShippoApiKey'], {});
    s.saveShippoApiKey();
    await vi.waitFor(() => expect(s.toasts).toHaveLength(1));
    expect(s.toasts[0]).toMatch(/Failed to save/);
  });

  it('labels a check found but could not save are saved by the next check before it moves on', async () => {
    let answer = false;
    const save = vi.fn(async () => answer);
    const { saveSweptPostage } = buildHarness({ names: ['saveSweptPostage'], moduleState: 'let _sweptUnsaved = false;', returns: '{ saveSweptPostage }', deps: { saveTaxCenter: save } });
    expect(await saveSweptPostage(true)).toBe(false);
    answer = true;
    expect(await saveSweptPostage(false)).toBe(true);
    expect(await saveSweptPostage(false)).toBe(true);
    expect(save).toHaveBeenCalledTimes(2);
  });
});

describe('customs value', () => {
  const convert = rate => buildHarness({
    names: ['planCustomsInCad'],
    deps: { fetchLiveRate: async () => (rate ? { rate } : { error: 'network' }), roundCents: n => Math.round(n * 100) / 100 },
    returns: 'planCustomsInCad',
  });
  const plan = (entry, book) => {
    const books = { b: { id: 'b', title: 'Book', ...book } };
    return orderParcelPlan(parcelLinesFromLedgerEntry({ qty: 1, ...entry }, 'b', books), books);
  };

  it('turns a sale in US dollars into the CAD the form declares', async () => {
    expect(await convert(1.4)(plan({ price: 25 }, { currency: 'USD' }))).toMatchObject({ customsUnitValue: 35, customsCurrency: 'CAD' });
    expect(await convert(1.4)(plan({ price: 25, cur: 'CAD' }, { currency: 'USD' }))).toMatchObject({ customsUnitValue: 25, customsCurrency: 'CAD' });
  });
  it('keeps a saved customs value, which is typed in CAD', async () => {
    expect(await convert(1.4)(plan({}, { currency: 'USD', shipCustomsVal: 20 }))).toMatchObject({ customsUnitValue: 20, customsCurrency: 'CAD' });
  });
  it('says so when no exchange rate is known, so the batch can hold the order', async () => {
    expect(await convert(0)(plan({ price: 25 }, { currency: 'USD' }))).toMatchObject({ customsCurrency: 'USD' });
  });
});

it('a batch parcel uses the tariff code saved on the item', async () => {
  let sent;
  vi.stubGlobal('fetch', vi.fn(async (_, o) => { sent = JSON.parse(o.body); return new Response('{"rates":[]}'); }));
  const fetchBatchRates = buildHarness({
    names: ['fetchBatchRates'],
    deps: {
      productCustoms, BOOKS: { mug: { shipHsCode: '691200' } }, scaledParcel, batchCustomsDeclaration, normalizeCountryCode: c => c, getFallbackShippingPhone: v => v,
      resolveBookPresetSpecs: () => ({ specs: { length: 1, width: 1, height: 1, weight: 1 } }),
    },
    returns: 'fetchBatchRates',
  });
  await fetchBatchRates('k', { name: 'Test Goods', country: 'CA' }, { orderNumber: '#WEB-1', entry: {}, plan: { presetBookId: 'mug', totalQty: 1, customsUnitValue: 5 } }, { country: 'US' });
  expect(sent.customs_declaration.items[0].tariff_number).toBe('691200');
});

it('a US shop’s orders and sender with no country saved are in the US, not Canada', () => {
  const { savedShippingOrigin, recentOrderShippingAddress } = buildHarness({
    names: ['savedShippingOrigin', 'recentOrderShippingAddress'],
    deps: { HOME_COUNTRY: 'US', resolveCountryCode: c => c, getFallbackShippingPhone: v => v },
    returns: '{ savedShippingOrigin, recentOrderShippingAddress }',
  });
  expect(savedShippingOrigin().country).toBe('US');
  expect(recentOrderShippingAddress({ num: '#WEB-1', shipName: 'Buyer', shipPostal: '10001' }, []).country).toBe('US');
});
