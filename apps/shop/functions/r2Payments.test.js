// Regression tests for the "round 2" payment/checkout fixes (PR 1): manual orders keep their extras and
// hold the priced lines, failed-refund recovery for refunds Stripe called succeeded, retry idempotency,
// refund restock defaults, Sync with Stripe on paid orders, shipping live-rate rules, box-set weights,
// discount claims, PayPal total, gift-card adjust history and secret bindings.
import { test, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { failedRefundId, ordersDueReversalCheck } from './stripeRecovery.js';
import { refundRetrySuffix } from './partialRefund.js';
import { sameOrderLines } from './paymentGuards.js';
import { emailIdentity, openClaims, limitReached } from './discountClaims.js';

const realRequire = createRequire(import.meta.url);
const source = fs.readFileSync(new URL('./index.js', import.meta.url), 'utf8');

const getPath = (data, path) => path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), data);
function resolvePatch(current, patch) {
  const out = { ...(current || {}) };
  for (const [key, value] of Object.entries(patch)) {
    let next = value;
    if (value && typeof value === 'object' && '__inc' in value) next = (Number(getPath(out, key)) || 0) + value.__inc;
    else if (value && typeof value === 'object' && '__union' in value) next = [...(getPath(out, key) || []), ...value.__union];
    if (key.includes('.')) {
      const parts = key.split('.');
      let cursor = out;
      parts.slice(0, -1).forEach(part => { cursor[part] = { ...(cursor[part] || {}) }; cursor = cursor[part]; });
      cursor[parts.at(-1)] = next;
    } else out[key] = next;
  }
  return out;
}

function harness({ identity = null, docs = {}, intents = {}, charge = null, refunds = [], stripeRefundStatus = 'succeeded', carrierRates = null, carrierFails = false, refundDefault = 3000 } = {}) {
  docs.settings ||= { website: {} };
  const stripeCalls = { refunds: [], intents: [] }, emails = [];
  const store = (name) => (docs[name] ||= {});
  const docRef = (name, id) => ({
    _name: name, _id: id, id,
    collection: sub => ({ doc: subId => docRef(`${name}/${id}/${sub}`, subId) }),
    async get() { const data = store(name)[id]; return { exists: data !== undefined, id, data: () => data }; },
    async set(data, opts) { store(name)[id] = opts?.merge ? resolvePatch(store(name)[id], data) : data; },
    async update(change) { store(name)[id] = resolvePatch(store(name)[id], change); },
    async create(data) { store(name)[id] = data; },
    async delete() { delete store(name)[id]; },
  });
  const query = (name, filters = [], max = Infinity) => ({
    where(field, op, value) { return query(name, [...filters, { field, op, value }], max); },
    limit(n) { return query(name, filters, n); },
    orderBy() { return this; },
    async get() {
      const hits = Object.entries(store(name)).filter(([, data]) => filters.every(({ field, op, value }) => {
        const actual = getPath(data, field);
        if (op === '==') return actual === value;
        if (op === 'in') return value.includes(actual);
        if (op === '>=') return actual >= value;
        if (op === '<=') return actual <= value;
        return true;
      })).slice(0, max).map(([id, data]) => ({ id, data: () => data, ref: docRef(name, id) }));
      return { empty: !hits.length, docs: hits, size: hits.length, forEach: fn => hits.forEach(fn) };
    },
  });
  const db = {
    collection(name) { return { doc: id => docRef(name, id), ...query(name) }; },
    async runTransaction(fn) {
      return fn({
        get: async ref => (ref.get ? ref.get() : ref),
        set: (ref, data, opts) => { store(ref._name)[ref._id] = opts?.merge ? resolvePatch(store(ref._name)[ref._id], data) : data; },
        update: (ref, change) => { store(ref._name)[ref._id] = resolvePatch(store(ref._name)[ref._id], change); },
        delete: ref => { delete store(ref._name)[ref._id]; },
      });
    },
  };
  const FieldValue = { increment: n => ({ __inc: n }), arrayUnion: (...v) => ({ __union: v }), delete: () => undefined, serverTimestamp: () => new Date().toISOString() };
  const admin = {
    initializeApp() {},
    firestore: Object.assign(() => db, { FieldValue }),
    auth: () => ({ verifyIdToken: async () => identity || ({ email: 'owner@example.com', email_verified: true, uid: 'admin1' }) }),
  };
  const wrap = (...args) => args.at(-1);
  const Stripe = class {
    constructor() {
      this.paymentIntents = {
        retrieve: async (id) => ({ id, status: 'requires_payment_method', ...(intents[id] || {}), ...(charge ? { metadata: { order_id: 'o1' }, latest_charge: charge } : {}) }),
        create: async payload => { stripeCalls.intents.push(payload); return { id: 'pi_new', client_secret: 'pi_new_secret_x' }; },
        cancel: async id => ({ id, status: 'canceled' }),
      };
      this.refunds = {
        list: async () => ({ data: refunds }),
        create: async (payload, options) => { stripeCalls.refunds.push({ payload, options }); return { id: `re_${stripeCalls.refunds.length}`, status: stripeRefundStatus, amount: payload.amount ?? refundDefault, currency: 'cad' }; },
      };
      this.disputes = { list: async () => ({ data: [] }) };
      this.checkout = { sessions: { create: async () => ({ id: 'cs_x', url: 'https://x' }), retrieve: async id => ({ id, status: 'open', payment_status: 'unpaid' }) } };
      this.webhooks = { constructEvent: body => JSON.parse(body) };
    }
  };
  const mockRequire = name => {
    if (name === 'firebase-admin') return admin;
    if (name === 'stripe') return Stripe;
    if (name === 'resend') return { Resend: class { constructor() { this.emails = { send: async m => { emails.push(m); return { data: { id: 'e' } }; } }; } } };
    if (name === 'nodemailer') return { createTransport: () => ({ sendMail: async m => { emails.push(m); return { messageId: 'x' }; } }) };
    if (name.startsWith('firebase-functions/v2/')) return new Proxy({}, { get: () => wrap });
    if (name === 'firebase-functions/params') return { defineSecret: () => ({ value: () => 'whsec_fake' }) };
    return realRequire(name);
  };
  const mod = { exports: {} };
  const mockFetch = async (url) => {
    const text = String(url);
    if (text.includes('er-api')) return { ok: true, json: async () => ({ rates: { USD: 1, EUR: 1 } }) };
    if (text.includes('shippo') || text.includes('goshippo')) {
      if (carrierFails) throw new Error('Shippo unreachable');
      return { ok: true, status: 200, json: async () => ({ rates: carrierRates || [] }), text: async () => '{}' };
    }
    throw new Error(`Unexpected network: ${text}`);
  };
  const exposed = `${source}\nmodule.exports.__test = { applyOrderRefund, revertFailedRefund, checkStripeReversal, assertDiscountNotUsedByCustomer, priceOrder, resolveShipping, releaseSupersededAttempt, makeMembershipBoxOrder };`;
  vm.runInNewContext(exposed, { module: mod, exports: mod.exports, require: mockRequire, process, Buffer, console, setTimeout, clearTimeout, URL, AbortController, fetch: mockFetch }, { filename: 'index.js' });
  async function call(handler, body = {}, { admin: asAdmin = false, orderKey = 'a'.repeat(64) } = {}) {
    const response = { code: 200, value: null, set() { return this; }, status(code) { this.code = code; return this; }, json(value) { this.value = value; return this; }, send(value) { this.value = value; return this; } };
    await mod.exports[handler]({ method: 'POST', body, headers: { origin: 'http://localhost:5173', 'x-order-key': orderKey, ...(asAdmin || identity ? { authorization: 'Bearer tok' } : {}) }, socket: { remoteAddress: '127.0.0.1' } }, response);
    return response;
  }
  return { docs, call, stripeCalls, emails, ...mod.exports.__test };
}

const pickup = { enabled: true, pickupLocations: [{ id: 'shop', enabled: true, name: 'Shop', price: 2, address: { street: '1 Main', city: 'Toronto', state: 'ON', zip: 'M6G3H1', country: 'CA' } }], deliveryZones: [] };
const baseSettings = (extra = {}) => ({ website: { localFulfillment: pickup, taxes: { rates: [] }, payments: { stripe: { secretKey: 'sk_live_fake', connected: true }, manualMethods: [{ id: 'cash', enabled: true, name: 'Cash', instructions: 'Pay' }] }, ...extra } });
const manualDraft = (items) => ({ customer: { name: 'Reader', email: 'reader@example.com', billingAddress: { country: 'Canada', state: 'ON' } }, items, fulfillmentSelection: { method: 'pickup', optionId: 'pickup:shop' } });
const placeManual = (app, items) => app.call('createStripeCheckoutSession', { action: 'createManualLocalOrder', manualMethodId: 'cash', orderDraft: manualDraft(items) });

// ── Fault 2 ──────────────────────────────────────────────────────────────────────────────
test('fault 2: a manual-payment order keeps paid add-ons and the gift-card recipient', async () => {
  const app = harness({ docs: {
    settings: baseSettings(),
    books: {
      signed: { status: 'published', format: 'Paperback', retailPrice: 20, addOns: [{ id: 'signed', label: 'Signed copy', price: 5, kind: 'option' }, { id: 'note', label: 'Inscription', price: 3, kind: 'text', maxLength: 40 }] },
      card: { status: 'published', productType: 'giftCard', format: 'Gift card', retailPrice: 25 },
    },
  } });
  const result = await placeManual(app, [
    { id: 'signed', quantity: 1, addOns: [{ id: 'signed' }, { id: 'note', text: 'For Ada' }] },
    { id: 'card', quantity: 1, giftCardDetails: { recipientName: 'Ada', recipientEmail: 'ada@example.com' } },
  ]);
  expect(result.code).toBe(200);
  const saved = app.docs.orders[result.value.orderId];
  expect(saved.items[0].price).toBe(28);
  expect(saved.items[0].addOns).toEqual([{ id: 'signed', label: 'Signed copy', price: 5 }, { id: 'note', label: 'Inscription', price: 3, text: 'For Ada' }]);
  expect(saved.items[1].giftCardDetails).toMatchObject({ recipientEmail: 'ada@example.com', recipientName: 'Ada' });
});

// ── Fault 58 ─────────────────────────────────────────────────────────────────────────────
test('fault 58: a manual order for a box set holds the books inside it, not the set', async () => {
  const app = harness({ docs: {
    settings: baseSettings(),
    books: {
      set: { status: 'published', format: 'Paperback', retailPrice: 40, bundleItems: [{ bookId: 'partA', quantity: 1 }] },
      partA: { status: 'published', format: 'Paperback', retailPrice: 20, trackInventory: true, stockLevel: 1, title: 'Part A' },
    },
  } });
  const first = await placeManual(app, [{ id: 'set', quantity: 1 }]);
  expect(first.code).toBe(200);
  expect(Object.keys(app.docs['stock-holds'].partA.holds)).toEqual([first.value.orderId]);
  // The last copy is held, so a second shopper cannot take it.
  const second = await app.call('createStripeCheckoutSession', { action: 'createManualLocalOrder', manualMethodId: 'cash', orderDraft: { ...manualDraft([{ id: 'set', quantity: 1 }]), customer: { name: 'Other', email: 'other@example.com', billingAddress: { country: 'Canada', state: 'ON' } } } });
  expect(second.code).toBe(400);
  expect(second.value.error).toMatch(/another shopper|left/i);
});

// ── Fault 5 ──────────────────────────────────────────────────────────────────────────────
const paidOrder = (extra = {}) => ({
  paymentStatus: 'paid', status: 'open', stripeMode: 'live', stripePaymentIntentId: 'pi_1', total: 30, paidAt: '2026-10-01T10:00:00Z', customer: { email: 'reader@example.com' },
  items: [{ id: 'book', quantity: 2, price: 15 }], activity: [], trackingKey: 'a'.repeat(64), ...extra,
});
const stockDocs = () => ({ books: { book: { status: 'published', stockLevel: 5, trackInventory: true } }, settings: baseSettings(), analytics: {}, adminSecrets: {} });

test('fault 5: a refund Stripe called succeeded is reverted when its refund event later fails', async () => {
  const app = harness({ docs: { ...stockDocs(), orders: { o1: paidOrder() } } });
  await app.applyOrderRefund('o1', { provider: 'stripe', refundId: 're_1', amountMinor: 3000, currency: 'cad', status: 'succeeded', restock: true, actor: 'admin' });
  expect(app.docs.orders.o1.paymentStatus).toBe('refunded');
  expect(app.docs.books.book.stockLevel).toBe(7);
  const out = await app.revertFailedRefund('o1', { refundId: 're_1', source: 'test' });
  expect(out.reverted).toBe(true);
  expect(app.docs.orders.o1).toMatchObject({ paymentStatus: 'paid', refund: { status: 'failed' } });
  expect(app.docs.books.book.stockLevel).toBe(5);
});

test('fault 5: a failed refund for a different id does not undo a completed refund', async () => {
  const app = harness({ docs: { ...stockDocs(), orders: { o1: paidOrder() } } });
  await app.applyOrderRefund('o1', { provider: 'stripe', refundId: 're_1', amountMinor: 3000, currency: 'cad', status: 'succeeded', restock: true, actor: 'admin' });
  expect((await app.revertFailedRefund('o1', { refundId: 're_other' })).reverted).toBe(false);
  expect(app.docs.orders.o1.paymentStatus).toBe('refunded');
});

test('fault 5: the sweep re-reads recently refunded Stripe orders and reverts a Dashboard refund that failed', async () => {
  const refunded = paidOrder({ paymentStatus: 'refunded', refund: { id: null, provider: 'stripe', status: 'succeeded' }, refundedAt: new Date().toISOString(), preRefund: { status: 'open' } });
  expect(ordersDueReversalCheck([refunded, { ...refunded, refundedAt: '2020-01-01T00:00:00Z' }, { ...refunded, refund: { provider: 'dispute' } }])).toHaveLength(1);
  const charge = { amount: 3000, amount_refunded: 0, refunded: false, currency: 'cad', disputed: false };
  expect(failedRefundId(refunded, charge, [{ id: 're_9', status: 'failed' }])).toBe('re_9');
  expect(failedRefundId(refunded, charge, [{ id: 're_9', status: 'pending' }])).toBe(null);
  const app = harness({ docs: { ...stockDocs(), orders: { o1: refunded } }, charge, refunds: [{ id: 're_9', status: 'failed' }] });
  await app.checkStripeReversal('o1', app.docs.orders.o1, 'test');
  expect(app.docs.orders.o1.paymentStatus).toBe('paid');
});

// ── Fault 39 / 90 ────────────────────────────────────────────────────────────────────────
test('fault 39: a reverted refund is flagged on the order and the shop is emailed by the update trigger', async () => {
  const app = harness({ docs: { ...stockDocs(), orders: { o1: paidOrder() } } });
  await app.applyOrderRefund('o1', { provider: 'stripe', refundId: 're_1', amountMinor: 3000, currency: 'cad', status: 'pending', actor: 'admin' });
  await app.revertFailedRefund('o1', { refundId: 're_1' });
  expect(app.docs.orders.o1.refund.status).toBe('failed');
  expect(app.docs.orders.o1.refundFailedAt).toBeTruthy();
  expect(source).toMatch(/Refund failed: order \$\{orderId\} needs a new refund/);
});

test('fault 90: pressing Refund again after a failed refund uses a new idempotency key (Stripe and PayPal)', async () => {
  const failed = paidOrder({ refund: { id: 're_old', provider: 'stripe', status: 'failed' }, refundFailedAt: '2026-10-05T00:00:00Z' });
  expect(refundRetrySuffix(failed)).toBe('-after-re_old');
  expect(refundRetrySuffix(paidOrder())).toBe('');
  const app = harness({ docs: { ...stockDocs(), orders: { o1: failed } }, stripeRefundStatus: 'pending' });
  const res = await app.call('refundOrder', { orderId: 'o1', reason: 'again' }, { admin: true });
  expect(res.code).toBe(200);
  expect(app.stripeCalls.refunds[0].options.idempotencyKey).toBe('order-refund-o1-full-after-re_old');
  const first = harness({ docs: { ...stockDocs(), orders: { o1: paidOrder() } } });
  await first.call('refundOrder', { orderId: 'o1' }, { admin: true });
  expect(first.stripeCalls.refunds[0].options.idempotencyKey).toBe('order-refund-o1-full');
});

// ── Fault 93 (already fixed on main; pinned) ─────────────────────────────────────────────
test('fault 93: a full refund after a Dashboard partial refund records and keeps the whole refunded total', async () => {
  const partial = paidOrder({ total: 30, refundedAmountMinor: 2000, partiallyRefunded: true });
  const app = harness({ docs: { ...stockDocs(), orders: { o1: partial } }, stripeRefundStatus: 'succeeded', refundDefault: 1000 });
  const res = await app.call('refundOrder', { orderId: 'o1', restock: false }, { admin: true });
  expect(res.code).toBe(200);
  expect(app.docs.orders.o1.refund.amount).toBe(30);
  expect(app.docs.orders.o1.refundedAmountMinor).toBe(3000);
});

// ── Fault 67 ─────────────────────────────────────────────────────────────────────────────
test('fault 67: a Dashboard/PayPal full refund does not restock books that already shipped', async () => {
  const shipped = harness({ docs: { ...stockDocs(), orders: { o1: paidOrder({ fulfillmentStatus: 'shipped', trackingNumber: '123' }) } } });
  await shipped.applyOrderRefund('o1', { provider: 'stripe', amountMinor: 3000, currency: 'cad', actor: 'stripe-dashboard' });
  expect(shipped.docs.books.book.stockLevel).toBe(5);
  expect(shipped.docs.orders.o1.inventoryRestockedAt).toBeUndefined();
  const unsent = harness({ docs: { ...stockDocs(), orders: { o1: paidOrder({ fulfillmentStatus: 'paid' }) } } });
  await unsent.applyOrderRefund('o1', { provider: 'stripe', amountMinor: 3000, currency: 'cad', actor: 'stripe-dashboard' });
  expect(unsent.docs.books.book.stockLevel).toBe(7);
  const explicit = harness({ docs: { ...stockDocs(), orders: { o1: paidOrder({ fulfillmentStatus: 'shipped' }) } } });
  await explicit.applyOrderRefund('o1', { provider: 'stripe', amountMinor: 3000, currency: 'cad', restock: true, actor: 'admin' });
  expect(explicit.docs.books.book.stockLevel).toBe(7);
});

// ── Fault 92 ─────────────────────────────────────────────────────────────────────────────
test('fault 92: the status check on a paid order reads Stripe and picks up a refund the webhook missed', async () => {
  const charge = { amount: 3000, amount_refunded: 3000, refunded: true, currency: 'cad', disputed: false };
  const app = harness({ docs: { ...stockDocs(), orders: { o1: paidOrder() } }, charge });
  const res = await app.call('createStripeCheckoutSession', { action: 'status', orderId: 'o1' });
  expect(res.code).toBe(200);
  expect(res.value.paymentStatus).toBe('refunded');
  expect(app.docs.orders.o1.paymentStatus).toBe('refunded');
});

const GC = 'a'.repeat(40);
// ── Fault 131 ────────────────────────────────────────────────────────────────────────────
test('fault 131: gift-card adjust records the change that was applied, not the one requested', async () => {
  const app = harness({ docs: { giftCards: { [GC]: { balanceMinor: 2000, history: [] } }, settings: baseSettings() } });
  const res = await app.call('createStripeCheckoutSession', { action: 'giftCardAdmin', op: 'adjust', id: GC, deltaMinor: -5000, reason: 'oops' }, { admin: true });
  expect(res.value).toMatchObject({ ok: true });
  expect(res.code).toBe(200);
  expect(res.value).toMatchObject({ balanceMinor: 0, appliedMinor: -2000, clamped: true });
  expect(app.docs.giftCards[GC].history.at(-1)).toMatchObject({ type: 'adjusted', minor: -2000, requestedMinor: -5000 });
});

test('gift card actions in the wrong shape are refused before a card is read (src/shared/giftCardActions.ts)', async () => {
  const app = harness({ docs: { giftCards: { [GC]: { balanceMinor: 2000, history: [] } }, settings: baseSettings() } });
  for (const body of [
    { op: 'adjust', id: GC, deltaMinor: '-5', reason: 'x' },
    { op: 'adjust', id: GC, deltaMinor: -500 },
    { op: 'setEnabled', id: GC, enabled: 'yes' },
    { op: 'issue', amountMinor: 2500, recipientEmail: ['a@b.co'] },
    { op: 'resend', id: { $gt: '' } },
  ]) {
    const res = await app.call('createStripeCheckoutSession', { action: 'giftCardAdmin', ...body }, { admin: true });
    expect(res.code, JSON.stringify(body)).toBe(400);
    expect(res.value.code).toBe('bad_request');
  }
  for (const op of ['toString', 'constructor', 'delete']) {
    const res = await app.call('createStripeCheckoutSession', { action: 'giftCardAdmin', op, id: GC }, { admin: true });
    expect(res.code).toBe(400);
    expect(res.value.error).toBe('Unknown gift card action.');
  }
  // A mistyped year from the date field still gets the friendly answer, not a shape error.
  const typo = await app.call('createStripeCheckoutSession', { action: 'giftCardAdmin', op: 'setExpiry', id: GC, expiresOn: '20266-01-01' }, { admin: true });
  expect(typo.code).toBe(400);
  expect(typo.value.error).toMatch(/real date/);
  expect(app.docs.giftCards[GC]).toEqual({ balanceMinor: 2000, history: [] });
});

// ── Fault 148 ────────────────────────────────────────────────────────────────────────────
test('fault 148: createPayPalOrder is bound to the Stripe secret its paid-twice guard reads', () => {
  const block = source.slice(source.indexOf('exports.createPayPalOrder'), source.indexOf('async (req, res)', source.indexOf('exports.createPayPalOrder')));
  expect(block).toMatch(/secrets: withPlatformKey\(\[[^\]]*STRIPE_SECRET_KEY/);
});

// ── Fault 41 ─────────────────────────────────────────────────────────────────────────────
test('fault 41: an earlier paid order only blocks a new order that buys the same things', async () => {
  expect(sameOrderLines([{ id: 'a', quantity: 1 }], [{ id: 'a', variantId: null, quantity: 1 }, { id: 'g', promoGift: true, quantity: 1 }])).toBe(true);
  expect(sameOrderLines([{ id: 'a', quantity: 1 }], [{ id: 'b', quantity: 1 }])).toBe(false);
  expect(sameOrderLines([{ id: 'a', quantity: 1 }], [{ id: 'a', quantity: 2 }])).toBe(false);
  const mk = () => harness({ docs: { settings: baseSettings(), orders: { prev: { customer: { email: 'Reader@Example.com' }, paymentStatus: 'paid', status: 'open', items: [{ id: 'a', quantity: 1 }] } } } });
  const same = await mk().releaseSupersededAttempt({ body: { previousOrderId: 'prev' } }, 'reader@example.com', 'new', [{ id: 'a', quantity: 1 }]);
  expect(same).toEqual({ paidOrderId: 'prev' });
  const different = await mk().releaseSupersededAttempt({ body: { previousOrderId: 'prev' } }, 'reader@example.com', 'new', [{ id: 'b', quantity: 1 }]);
  expect(different).toEqual({});
});

// ── Faults 54 / 55 (live carrier rules) ───────────────────────────────────────────────────
const shippingSetup = (extra = {}) => ({
  settings: baseSettings({ origin: { street: '1 Main', city: 'Toronto', state: 'ON', zip: 'M6G3H1', country: 'CA' } }),
  'private-integrations': { shippo: { apiToken: 'shippo_live_aaaaaaaaaaaaaaaaaaaa', dynamicRatesEnabled: true, dynamicRateCountries: ['CA'] } },
  ...extra,
});
const profiles = [{ id: 'general', zones: [{ countries: ['CA'], rates: [{ id: 'flat8', name: 'Standard', type: 'flat', base: 8, enabled: true }] }] }];
const shipOrder = (selection) => ({ customer: { name: 'R', email: 'r@example.com', address: { street: '2 Main', city: 'Toronto', state: 'ON', zip: 'M6G3H1', country: 'CA' } }, fulfillmentSelection: { method: 'shipping', optionId: selection }, shippingMethod: selection });
const physical = [{ id: 'book', quantity: 1, price: 30, format: 'Paperback', weightGrams: 400, shippingProfileId: 'general' }];
const carrier = [{ provider: 'Canada Post', servicelevel: { name: 'Expedited Parcel' }, amount: '19.50', estimated_days: 3 }];

test('fault 54: a cheaper profile rate cannot stand in for live carrier rates that exist', async () => {
  const app = harness({ docs: shippingSetup(), carrierRates: carrier });
  await expect(app.resolveShipping(physical, shipOrder('Standard'), profiles, false, app.docs.settings.website, 30)).rejects.toThrow(/no longer available/);
  // Coded, so checkout knows to fetch the carrier's rates again instead of refusing every retry.
  await expect(app.resolveShipping(physical, shipOrder('Standard'), profiles, false, app.docs.settings.website, 30)).rejects.toMatchObject({ code: 'shipping_rates_changed' });
  const live = await app.resolveShipping(physical, shipOrder('Canada Post Expedited Parcel'), profiles, false, app.docs.settings.website, 30);
  expect(live.cost).toBe(19.5);
});

test('fault 55: a carrier outage after a live rate was picked says so, not "we do not ship there"', async () => {
  const app = harness({ docs: shippingSetup(), carrierFails: true });
  await expect(app.resolveShipping(physical, shipOrder('Canada Post Expedited Parcel'), profiles, false, app.docs.settings.website, 30)).rejects.toThrow(/temporarily unavailable/);
  // A profile rate still works when the carrier is down.
  const fallback = await harness({ docs: shippingSetup(), carrierFails: true }).resolveShipping(physical, shipOrder('Standard'), profiles, false, {}, 30);
  expect(fallback.cost).toBe(8);
});

test('a refused profile rate reaches checkout with its code, so the shopper gets fresh carrier rates', async () => {
  const app = harness({ docs: { ...shippingSetup(), books: { book: { status: 'published', format: 'Paperback', retailPrice: 30, weight: '400 g', shippingProfileId: 'general' } }, 'shipping-profiles': { general: profiles[0] } }, carrierRates: carrier });
  const order = { ...shipOrder('Standard'), items: [{ id: 'book', quantity: 1 }] };
  await expect(app.priceOrder(order)).rejects.toMatchObject({ status: 400, code: 'shipping_rates_changed' });
});

// ── Fault 56 ─────────────────────────────────────────────────────────────────────────────
test('fault 56: a box-set part weighs what its chosen edition weighs', async () => {
  const app = harness({ docs: { settings: baseSettings(), books: {
    set: { status: 'published', format: 'Paperback', retailPrice: 40, bundleItems: [{ bookId: 'part', variantId: 'hc', quantity: 2 }] },
    part: { status: 'published', title: 'Part', format: 'Paperback', retailPrice: 20, weight: '300 g', variants: [{ id: 'hc', name: 'Hardcover', price: 25, weight: '900 g', format: 'Hardcover' }] },
  } } });
  const priced = await app.priceOrder({ customer: { email: 'r@example.com', address: { country: 'CA', state: 'ON' }, billingAddress: { country: 'Canada', state: 'ON' } }, items: [{ id: 'set', quantity: 1 }], fulfillmentSelection: { method: 'pickup', optionId: 'pickup:shop' } });
  expect(priced.items[0].weightGrams).toBe(1800);
});

// ── Faults 59 / 60 ───────────────────────────────────────────────────────────────────────
test('fault 59: aliases of one mailbox are one customer, and pending manual orders hold the use', async () => {
  expect(emailIdentity('N.ame+2@Gmail.com')).toBe('name@gmail.com');
  expect(emailIdentity('name+x@example.com')).toBe('name@example.com');
  expect(emailIdentity('a.b@example.com')).toBe('a.b@example.com');
  const discount = { id: 'd1', onePerCustomer: true };
  const used = harness({ docs: { orders: { x: { appliedDiscount: { id: 'd1' }, paymentStatus: 'paid', customer: { email: 'name@gmail.com' } } } } });
  await expect(used.assertDiscountNotUsedByCustomer(discount, 'n.ame+2@gmail.com', 'new')).rejects.toThrow(/already used/);
  const pending = harness({ docs: { orders: { x: { appliedDiscount: { id: 'd1' }, paymentStatus: 'pending', status: 'pending_payment', customer: { email: 'name@gmail.com' } } } } });
  await expect(pending.assertDiscountNotUsedByCustomer(discount, 'name+again@gmail.com', 'new')).rejects.toThrow(/already used/);
  const none = harness({ docs: { orders: {} } });
  await expect(none.assertDiscountNotUsedByCustomer(discount, 'someone@else.com', 'new')).resolves.toBeUndefined();
});

test('fault 60: other shoppers\' unpaid claims count against the usage limit; a shopper\'s own retry does not', async () => {
  const now = Date.now();
  const live = (email, extra = {}) => ({ appliedDiscount: { id: 'd1' }, paymentStatus: 'unpaid', status: 'pending_payment', stripePaymentIntentId: 'pi_x', updatedAt: new Date(now).toISOString(), customer: { email }, ...extra });
  const discount = { id: 'd1', usageLimit: 2, usageCount: 1 };
  const app = harness({ docs: { orders: { a: live('a@example.com') } } });
  await expect(app.assertDiscountNotUsedByCustomer(discount, 'b@example.com', 'new')).rejects.toThrow(/usage limit/);
  await expect(app.assertDiscountNotUsedByCustomer(discount, 'A@example.com', 'new')).resolves.toBeUndefined();
  const stale = harness({ docs: { orders: { a: live('a@example.com', { updatedAt: new Date(now - 3 * 3600 * 1000).toISOString() }), b: live('c@example.com', { stripePaymentIntentId: null }) } } });
  await expect(stale.assertDiscountNotUsedByCustomer(discount, 'b@example.com', 'new')).resolves.toBeUndefined();
  expect(limitReached({ usageLimit: 0, usageCount: 5 }, [], 'x')).toBe(false);
  expect(openClaims([live('a@example.com', { isTest: true })], {})).toHaveLength(0);
});

// ── Stockists (plan 12.10): wholesale prices for an approved shop, by card ─────────────────────────────────────────────
const stockistDocs = (extra = {}) => ({
  settings: baseSettings(),
  books: {
    tee: { status: 'published', title: 'Tee', format: 'Apparel', retailPrice: 40 },
    hoodie: { status: 'published', title: 'Hoodie', format: 'Apparel', retailPrice: 60, variants: [{ id: 'xl', name: 'XL', price: 66 }] },
    mug: { status: 'published', title: 'Mug', format: 'Apparel', retailPrice: 20 },
  },
  'books/tee/private': { admin: { wholesalePrice: 20 } },
  'books/hoodie/private': { admin: { wholesalePrice: 30 } },
  stockists: { 'shop@boutique.example': { status: 'approved', name: 'Boutique' } },
  ...extra,
});
const stockistOrder = (extra = {}) => ({ customer: { email: 'r@example.com', address: { country: 'CA', state: 'ON' }, billingAddress: { country: 'Canada', state: 'ON' } }, items: [{ id: 'tee', quantity: 2 }, { id: 'hoodie', variantId: 'xl', quantity: 1 }, { id: 'mug', quantity: 1 }], fulfillmentSelection: { method: 'pickup', optionId: 'pickup:shop' }, ...extra });
const unitPrices = priced => priced.items.map(item => item.price);

test('stockists: an order claimed by an approved stockist pays wholesale where a product has it, and the shop price elsewhere', async () => {
  const app = harness({ docs: stockistDocs() });
  const retail = await app.priceOrder(stockistOrder());
  expect(unitPrices(retail)).toEqual([40, 66, 20]);
  const wholesale = await app.priceOrder(stockistOrder({ stockistId: 'shop@boutique.example' }));
  // The tee pays 20; the XL hoodie pays the same share of its own price (30 / 60 of 66); the mug has no wholesale price.
  expect(unitPrices(wholesale)).toEqual([20, 33, 20]);
  expect(wholesale.items.map(item => item.wholesale === true)).toEqual([true, true, false]);
  expect(wholesale.subtotal).toBe(93);
});

test('extra features: a switched-off one charges the normal way', async () => {
  const off = harness({ docs: stockistDocs({ settings: baseSettings({ extras: { trade: false } }) }) });
  expect(unitPrices(await off.priceOrder(stockistOrder({ stockistId: 'shop@boutique.example' })))).toEqual([40, 66, 20]);
  const books = { coffee: { status: 'published', title: 'Coffee', format: 'Apparel', retailPrice: 20, repeat: { enabled: true, every: ['1m'], percentOff: 10 } } };
  const again = stockistOrder({ items: [{ id: 'coffee', quantity: 1, repeat: { every: '1m' } }] });
  const on = harness({ docs: stockistDocs({ books, settings: baseSettings({ extras: { repeats: true } }) }) });
  expect(unitPrices(await on.priceOrder(again, { repeatOk: true }))).toEqual([18]);
  for (const extras of [{}, { repeats: false }]) {
    const shut = harness({ docs: stockistDocs({ books, settings: baseSettings({ extras }) }) });
    await expect(shut.priceOrder(again, { repeatOk: true })).rejects.toMatchObject({ code: 'repeat_gone' });
  }
});

test('stockists: a paused, unknown or malformed stockist pays the shop price, and the browser cannot mark a line wholesale', async () => {
  const docs = stockistDocs({ stockists: { 'shop@boutique.example': { status: 'paused' } } });
  const app = harness({ docs });
  for (const stockistId of ['shop@boutique.example', 'nobody@example.com', 'not an email', '../x']) {
    expect(unitPrices(await app.priceOrder(stockistOrder({ stockistId })))).toEqual([40, 66, 20]);
  }
  const forged = await app.priceOrder(stockistOrder({ items: [{ id: 'tee', quantity: 1, wholesale: true, price: 1 }] }));
  expect(forged.items[0].price).toBe(40);
  expect(forged.items[0].wholesale).toBeUndefined();
});

test('stockists: wholesale never beats a lower sale price, and a wholesale price above the shop price is ignored', async () => {
  const sale = harness({ docs: stockistDocs({ books: { tee: { status: 'published', title: 'Tee', format: 'Apparel', retailPrice: 40, isOnSale: true, salePrice: 15 } } }) });
  expect(unitPrices(await sale.priceOrder(stockistOrder({ stockistId: 'shop@boutique.example', items: [{ id: 'tee', quantity: 1 }] })))).toEqual([15]);
  const high = harness({ docs: stockistDocs({ 'books/tee/private': { admin: { wholesalePrice: 99 } } }) });
  expect(unitPrices(await high.priceOrder(stockistOrder({ stockistId: 'shop@boutique.example', items: [{ id: 'tee', quantity: 1 }] })))).toEqual([40]);
});

test('stockists: only a signed-in approved stockist can claim wholesale pricing, on an unpaid order they can open', async () => {
  const stockistToken = { email: 'Shop@Boutique.example', email_verified: true, uid: 's1' };
  const docs = () => stockistDocs({ orders: { o1: { ...stockistOrder(), paymentStatus: 'unpaid', status: 'pending_payment', trackingKey: 'a'.repeat(64) }, paid: { ...stockistOrder(), paymentStatus: 'paid', status: 'open', trackingKey: 'a'.repeat(64) } } });
  const app = harness({ docs: docs(), identity: stockistToken });
  const ok = await app.call('createStripeCheckoutSession', { action: 'stockistPricing', orderId: 'o1' });
  expect(ok.code).toBe(200);
  expect(ok.value).toMatchObject({ wholesale: true, name: 'Boutique' });
  expect(app.docs.orders.o1.stockistId).toBe('shop@boutique.example');
  expect((await app.call('createStripeCheckoutSession', { action: 'stockistPricing', orderId: 'paid' })).code).toBe(409);
  expect((await app.call('createStripeCheckoutSession', { action: 'stockistPricing', orderId: 'o1' }, { orderKey: 'b'.repeat(64) })).code).toBe(403);
  // A signed-in shopper who isn't a stockist, or whose email isn't verified, gets nothing and changes nothing.
  const plain = harness({ docs: docs(), identity: { email: 'reader@example.com', email_verified: true, uid: 'r1' } });
  expect((await plain.call('createStripeCheckoutSession', { action: 'stockistPricing', orderId: 'o1' })).value).toEqual({ wholesale: false });
  expect(plain.docs.orders.o1.stockistId).toBeUndefined();
  const unverified = harness({ docs: docs(), identity: { ...stockistToken, email_verified: false } });
  expect((await unverified.call('createStripeCheckoutSession', { action: 'stockistPricing', orderId: 'o1' })).code).toBe(401);
  expect(unverified.docs.orders.o1.stockistId).toBeUndefined();
});

// ── Trade invoices (plan 12.10): an approved shop with terms orders now and pays later ────────────────────────────────
const invoiceDocs = (terms = 30) => stockistDocs({ stockists: { 'shop@boutique.example': { status: 'approved', name: 'Boutique', terms } } });
const invoiceBody = (extra = {}) => ({ action: 'createManualLocalOrder', tradeInvoice: true, orderDraft: manualDraft([{ id: 'tee', quantity: 2 }]), ...extra });
const boutique = { email: 'Shop@Boutique.example', email_verified: true, uid: 's1' };

test('invoices: an approved shop with terms places a wholesale order that counts as a sale with the money still owed', async () => {
  const app = harness({ docs: invoiceDocs(30), identity: boutique });
  const status = await app.call('createStripeCheckoutSession', { action: 'stockistStatus' });
  expect(status.value).toEqual({ wholesale: true, name: 'Boutique', terms: 30 });
  const placed = await app.call('createStripeCheckoutSession', invoiceBody());
  expect(placed.code).toBe(200);
  expect(placed.value.invoice).toBe(true);
  const order = app.docs.orders[placed.value.orderId];
  expect(order).toMatchObject({ stockistId: 'shop@boutique.example', paymentMethod: 'Invoice (net 30)', paymentStatus: 'paid' });
  expect(order.items[0].price).toBe(20);
  expect(order.invoice).toMatchObject({ days: 30, paidAt: null });
  expect(Date.parse(order.invoice.dueAt) - Date.parse(order.createdAt)).toBeGreaterThan(29.9 * 86400000);
});

test('invoices: a 12-copy trade order skips the per-shopper hold caps, but never holds more than the shop has', async () => {
  const withStock = stockLevel => { const docs = invoiceDocs(30); docs.books.tee = { ...docs.books.tee, trackInventory: true, stockLevel }; return docs; };
  const app = harness({ docs: withStock(15), identity: boutique });
  const placed = await app.call('createStripeCheckoutSession', invoiceBody({ orderDraft: manualDraft([{ id: 'tee', quantity: 12 }]) }));
  expect(placed.code).toBe(200);
  const short = harness({ docs: withStock(5), identity: boutique });
  const refused = await short.call('createStripeCheckoutSession', invoiceBody({ orderDraft: manualDraft([{ id: 'tee', quantity: 12 }]) }));
  expect(refused.code).toBe(400);
  expect(refused.value.code).toBeUndefined();
  // An ordinary shopper paying at pickup still meets the cap.
  const shopper = harness({ docs: withStock(15) });
  expect((await shopper.call('createStripeCheckoutSession', { action: 'createManualLocalOrder', manualMethodId: 'cash', orderDraft: manualDraft([{ id: 'tee', quantity: 12 }]) })).value.code).toBe('hold_limit');
});

test('stockists: a card order claimed by an approved stockist holds 12 copies; a paused one meets the cap', async () => {
  const pay = async status => {
    const docs = stockistDocs({ stockists: { 'shop@boutique.example': { status, name: 'Boutique' } } });
    docs.books.tee = { ...docs.books.tee, trackInventory: true, stockLevel: 50 };
    docs.orders = { o1: { ...stockistOrder({ items: [{ id: 'tee', quantity: 12 }] }), stockistId: 'shop@boutique.example', paymentStatus: 'unpaid', status: 'pending_payment', trackingKey: 'a'.repeat(64) } };
    const app = harness({ docs });
    return app.call('createStripeCheckoutSession', { orderId: 'o1', currency: 'cad', returnUrl: 'http://localhost:5173/track?orderId=o1', embedded: false });
  };
  expect((await pay('approved')).code).toBe(200);
  const paused = await pay('paused');
  expect(paused.code).toBe(409);
  expect(paused.value.code).toBe('hold_limit');
});

test('invoices: a shop without terms, a paused shop, an unverified email or a stranger cannot order on invoice', async () => {
  for (const [docs, identity] of [
    [invoiceDocs(0), boutique],
    [stockistDocs({ stockists: { 'shop@boutique.example': { status: 'paused', name: 'Boutique', terms: 30 } } }), boutique],
    [invoiceDocs(30), { ...boutique, email_verified: false }],
    [invoiceDocs(30), { email: 'reader@example.com', email_verified: true, uid: 'r1' }],
    [invoiceDocs(30), null],
  ]) {
    const app = harness({ docs, identity });
    const refused = await app.call('createStripeCheckoutSession', invoiceBody());
    expect(refused.code).toBe(400);
    expect(Object.keys(app.docs.orders || {})).toHaveLength(0);
  }
  expect((await harness({ docs: invoiceDocs(0), identity: boutique }).call('createStripeCheckoutSession', { action: 'stockistStatus' })).value).toMatchObject({ wholesale: true, terms: 0 });
});

// ── Payment links (plan 21.1): an order the owner makes, at agreed prices, paid from a link ───────────────────────────
const linkDocs = (extra = {}) => stockistDocs({
  settings: baseSettings({ taxes: { rates: [{ country: 'CA', state: 'ON', rate: 13, name: 'HST' }] } }),
  discounts: { auto: { method: 'automatic', title: 'Half off', type: 'percentage', value: 50, code: '' } },
  ...extra,
});
const linkBody = (extra = {}) => ({
  action: 'paymentLink', op: 'create',
  link: {
    customer: { name: 'Robin Reader', email: 'Robin@Example.com', address: { street: '1 King St', city: 'Toronto', state: 'ON', zip: 'M5H1A1', country: 'CA' } },
    lines: [{ id: 'tee', quantity: 10, price: 25 }, { id: 'hoodie', variantId: 'xl', quantity: 1 }],
    shipping: 12, note: 'Ten tees for the fair.', days: 14,
    ...extra,
  },
});
const makeLink = async (app, extra) => {
  const made = await app.call('createStripeCheckoutSession', linkBody(extra), { admin: true });
  expect(made.code).toBe(200);
  return { ...made.value, order: app.docs.orders[made.value.orderId], link: app.docs.paymentLinks[made.value.orderId] };
};

test('payment links: the owner makes an unpaid order at the agreed prices and shipping, with tax and no discount on top', async () => {
  const app = harness({ docs: linkDocs() });
  const { order, link, trackingKey, expiresAt } = await makeLink(app);
  expect(order).toMatchObject({ status: 'pending_payment', paymentStatus: 'unpaid', source: 'payment_link', trackingKey, discount: 0, appliedDiscount: null, shipping: 12 });
  expect(order.customer.email).toBe('robin@example.com');
  // The tee pays the agreed 25; the hoodie had no price given, so today's shop price (66) is frozen into the link.
  expect(unitPrices(order)).toEqual([25, 66]);
  expect(link.lines.map(line => line.price)).toEqual([25, 66]);
  expect(order.subtotal).toBe(316);
  expect(order.tax).toBeCloseTo(316 * 0.13, 2);
  expect(order.total).toBeCloseTo(316 + 12 + 316 * 0.13, 2);
  expect(Date.parse(expiresAt) - Date.parse(order.createdAt)).toBeGreaterThan(13.9 * 86400000);
  expect(order.paymentLink).toEqual({ expiresAt, note: 'Ten tees for the fair.' });
  expect(link.keyHash).not.toContain(trackingKey);
  // Paying later prices the same order the same way, even after the catalog price moved.
  app.docs.books.hoodie.variants[0].price = 90;
  const again = await app.priceOrder(order, { orderId: order.orderId });
  expect(unitPrices(again)).toEqual([25, 66]);
  expect(again.total).toBeCloseTo(order.total, 2);
});

test('payment links: only the owner can make one, and the owner hears what to fix', async () => {
  const stranger = harness({ docs: linkDocs(), identity: { email: 'reader@example.com', email_verified: true, uid: 'r1' } });
  expect((await stranger.call('createStripeCheckoutSession', linkBody())).code).toBe(403);
  expect(stranger.docs.orders || {}).toEqual({});
  const app = harness({ docs: linkDocs() });
  const bad = async (extra, words) => {
    const answer = await app.call('createStripeCheckoutSession', linkBody(extra), { admin: true });
    expect(answer.code).toBe(400);
    expect(answer.value.error).toMatch(words);
  };
  await bad({ customer: { name: '', email: 'a@example.com', address: { country: 'CA', state: 'ON' } } }, /name/);
  await bad({ customer: { name: 'A', email: 'nope', address: { country: 'CA', state: 'ON' } } }, /email/);
  await bad({ customer: { name: 'A', email: 'a@example.com', address: { country: 'CA' } } }, /province/);
  await bad({ customer: { name: 'A', email: 'a@example.com', address: { country: 'CA', state: 'ON' } } }, /street/);
  await bad({ lines: [] }, /between 1/);
  await bad({ lines: [{ id: 'tee', quantity: 0 }] }, /quantity/);
  await bad({ lines: [{ id: 'tee', quantity: 1, price: -1 }] }, /price/);
  await bad({ lines: [{ id: 'tee', quantity: 1 }, { id: 'tee', quantity: 2 }] }, /twice/);
  await bad({ lines: [{ id: 'nothing', quantity: 1 }] }, /not found/);
  await bad({ days: 365 }, /days/);
  expect(app.docs.orders || {}).toEqual({});
  // Nothing to ship needs no street address (handed over or digital), and charges no shipping.
  const inPerson = await makeLink(app, { shipping: null, customer: { name: 'A', email: 'a@example.com', address: { country: 'CA', state: 'ON' } } });
  expect(inPerson.order.shipping).toBe(0);
});

test('payment links: the card page charges the agreed total, and a closed, expired, changed or copied link is refused', async () => {
  const app = harness({ docs: linkDocs() });
  const { orderId, order } = await makeLink(app);
  const pay = await app.call('createStripeCheckoutSession', { orderId, currency: 'cad', returnUrl: 'http://localhost:5173/checkout', embedded: false }, { orderKey: order.trackingKey });
  expect(pay.code).toBe(200);
  expect(app.docs.orders[orderId].expectedAmountMinor).toBe(Math.round(order.total * 100));
  // Someone without the link's key can't open its card page.
  expect((await app.call('createStripeCheckoutSession', { orderId, currency: 'cad', embedded: false }, { orderKey: 'b'.repeat(64) })).code).toBe(403);

  const expired = harness({ docs: linkDocs() });
  const late = await makeLink(expired);
  expired.docs.paymentLinks[late.orderId].expiresAt = new Date(Date.now() - 1000).toISOString();
  await expect(expired.priceOrder(late.order, { orderId: late.orderId })).rejects.toThrow(/expired/);

  const closed = harness({ docs: linkDocs() });
  const shut = await makeLink(closed);
  closed.docs.paymentLinks[shut.orderId].status = 'cancelled';
  await expect(closed.priceOrder(shut.order, { orderId: shut.orderId })).rejects.toThrow(/no longer open/);

  const changed = harness({ docs: linkDocs() });
  const edited = await makeLink(changed);
  await expect(changed.priceOrder({ ...edited.order, items: [{ id: 'tee', quantity: 99 }, { id: 'hoodie', variantId: 'xl', quantity: 1 }] }, { orderId: edited.orderId })).rejects.toThrow(/changed/);
  await expect(changed.priceOrder({ ...edited.order, items: [{ id: 'tee', quantity: 10 }] }, { orderId: edited.orderId })).rejects.toThrow(/changed/);

  // A record left behind by a deleted order doesn't price a new order made at the same id with another key.
  const copied = harness({ docs: linkDocs() });
  const old = await makeLink(copied);
  const forged = { ...stockistOrder({ items: [{ id: 'tee', quantity: 10 }, { id: 'hoodie', variantId: 'xl', quantity: 1 }] }), trackingKey: 'c'.repeat(64) };
  const normal = await copied.priceOrder(forged, { orderId: old.orderId });
  // The shop's own prices, with its automatic offer, exactly like any order.
  expect(unitPrices(normal)).toEqual([40, 66]);
  expect(normal.discount).toBe(233);
});

test('payment links: items added to a paid order ship with it, and only an active paid order that has not left takes them (plan 24.6)', async () => {
  const docs = linkDocs();
  docs.orders = {
    paid: { orderId: 'PAID-1', paymentStatus: 'paid', status: 'processing', fulfillmentStatus: 'processing' },
    gone: { orderId: 'GONE-1', paymentStatus: 'paid', status: 'processing', fulfillmentStatus: 'shipped' },
    unpaid: { orderId: 'UNPAID-1', paymentStatus: 'unpaid', status: 'pending_payment' },
  };
  const app = harness({ docs });
  const { order } = await makeLink(app, { shipsWith: 'paid', shipping: 0 });
  expect(order.shipsWith).toBe('paid');
  expect(order.activity[0].message).toMatch(/Adds to order PAID-1/);
  // The paid order itself is not written to.
  expect(app.docs.orders.paid).toEqual(docs.orders.paid);
  for (const [id, words] of [['gone', /already left/], ['unpaid', /active paid order/], ['missing', /can't be found/], ['a/b', /can't be found/]]) {
    const answer = await app.call('createStripeCheckoutSession', linkBody({ shipsWith: id }), { admin: true });
    expect(answer.code).toBe(400);
    expect(answer.value.error).toMatch(words);
  }
  // A link without shipsWith is unchanged.
  expect((await makeLink(app)).order.shipsWith).toBeUndefined();
  // Once the first order is cancelled or refunded, the added items' link takes no payment; until then it does.
  const id = order.orderId;
  await expect(app.priceOrder(order, { orderId: id })).resolves.toBeTruthy();
  app.docs.orders.paid.paymentStatus = 'partially_refunded';
  await expect(app.priceOrder(order, { orderId: id })).resolves.toBeTruthy();
  app.docs.orders.paid.status = 'cancelled';
  await expect(app.priceOrder(order, { orderId: id })).rejects.toThrow(/was cancelled/);
  app.docs.orders.paid = { ...docs.orders.paid, paymentStatus: 'refunded' };
  await expect(app.priceOrder(order, { orderId: id })).rejects.toThrow(/was cancelled/);
  delete app.docs.orders.paid;
  await expect(app.priceOrder(order, { orderId: id })).rejects.toThrow(/was cancelled/);
});

test('payment links: the customer adds items to their own paid order from its page, at shop prices, shipping in the same parcel (plan 24.6)', async () => {
  const docs = linkDocs();
  const key = 'k'.repeat(64);
  const customer = { name: 'Robin Reader', email: 'robin@example.com', address: { street: '1 King St', city: 'Toronto', state: 'ON', zip: 'M5H1A1', country: 'CA' } };
  docs.orders = {
    mine: { orderId: 'MINE-1', trackingKey: key, customer, paymentStatus: 'paid', status: 'processing', fulfillmentStatus: 'processing', items: [{ id: 'tee', quantity: 1 }] },
  };
  const app = harness({ docs });
  const add = (body, opts = { orderKey: key }) => app.call('createStripeCheckoutSession', { action: 'addToOrder', orderId: 'mine', lines: [{ id: 'tee', quantity: 2 }], ...body }, opts);
  const made = await add({});
  expect(made.code).toBe(200);
  const order = app.docs.orders[made.value.orderId];
  expect(order).toMatchObject({ shipsWith: 'mine', addedByCustomer: true, source: 'payment_link', status: 'pending_payment', paymentStatus: 'unpaid', shipping: 0, discount: 0 });
  // The shop's own price, never one the browser sends.
  expect(unitPrices(order)).toEqual([40]);
  expect(order.customer.email).toBe('robin@example.com');
  expect(order.activity[0].message).toMatch(/customer added items/);
  expect(made.value.trackingKey).toBe(order.trackingKey);
  // Prices sent by the browser are ignored.
  const cheap = await add({ lines: [{ id: 'tee', quantity: 1, price: 0.01 }] });
  expect(unitPrices(app.docs.orders[cheap.value.orderId])).toEqual([40]);
  // Someone without the order's key, a gift card, too many copies, an unpaid order or too many open ones are refused.
  expect((await add({}, { orderKey: 'z'.repeat(64) })).code).toBe(403);
  expect((await add({ lines: [{ id: 'tee', quantity: 21 }] })).code).toBe(400);
  expect((await add({ lines: [] })).code).toBe(400);
  expect((await add({ orderId: 'nope' })).code).toBe(404);
  await add({});
  expect((await add({})).value.error).toBe('too_many_open');
  app.docs.orders.mine.fulfillmentStatus = 'shipped';
  expect((await add({})).value.error).toBe('closed');
});

test('payment links: an e-book order has no parcel, so added books are refused and added e-books ship nothing (plan 24.6)', async () => {
  const docs = linkDocs();
  docs.books.ebook = { status: 'published', title: 'Field Notes', format: 'eBook', digital: true, retailPrice: 10 };
  const key = 'k'.repeat(64);
  // A digital-only checkout asks only for the country and province (Checkout.tsx digitalOnly).
  const customer = { name: 'Robin Reader', email: 'robin@example.com', address: { country: 'CA', state: 'ON' } };
  docs.orders = { mine: { orderId: 'MINE-1', trackingKey: key, customer, paymentStatus: 'paid', status: 'processing', fulfillmentStatus: 'processing', items: [{ id: 'ebook', quantity: 1, digital: true, format: 'eBook' }] } };
  const app = harness({ docs });
  const add = lines => app.call('createStripeCheckoutSession', { action: 'addToOrder', orderId: 'mine', lines }, { orderKey: key });
  // Another e-book: nothing to ship, so no street address is needed.
  const ebook = await add([{ id: 'ebook', quantity: 1 }]);
  expect(ebook.code).toBe(200);
  expect(app.docs.orders[ebook.value.orderId]).toMatchObject({ shipping: 0, shipsWith: 'mine' });
  // A printed tee: there is no parcel to put it in, so it is not added with free shipping.
  const tee = await add([{ id: 'tee', quantity: 1 }]);
  expect(tee.code).toBe(409);
  expect(tee.value.error.length).toBeGreaterThan(20);
  // Even with a full street address saved on the e-book order, the tee doesn't ride along for free.
  app.docs.orders.mine.customer = { ...customer, address: { street: '1 King St', city: 'Toronto', state: 'ON', zip: 'M5H1A1', country: 'CA' } };
  expect((await add([{ id: 'tee', quantity: 1 }])).code).toBe(409);
});

test('discount codes: a code for "@school.example" addresses works for them and only them', async () => {
  const docs = stockistDocs({ discounts: { s: { code: 'SCHOOL', method: 'code', type: 'percentage', value: 10, allowedEmailDomains: '@school.example' } } });
  const app = harness({ docs });
  const order = email => stockistOrder({ customer: { ...stockistOrder().customer, email }, appliedDiscount: { code: 'SCHOOL' } });
  await expect(app.priceOrder(order('ada@school.example'))).resolves.toMatchObject({ appliedDiscount: { code: 'SCHOOL' } });
  await expect(app.priceOrder(order('ada@notschool.example'))).rejects.toThrow(/selected email domains/);
});

test('payment links: an ordinary order is priced exactly as before', async () => {
  const app = harness({ docs: linkDocs() });
  const priced = await app.priceOrder({ ...stockistOrder(), trackingKey: 'a'.repeat(64) }, { orderId: 'o-normal' });
  expect(priced.appliedDiscount).toMatchObject({ automatic: true });
  expect(unitPrices(priced)).toEqual([40, 66, 20]);
  expect(priced.discount).toBe(83);
});

test('payment links: a card order to the rest of the shop, the owner sets the quantity, and a total a card can take', async () => {
  const docs = linkDocs();
  docs.books.tee = { ...docs.books.tee, trackInventory: true, stockLevel: 50 };
  const app = harness({ docs });
  // Refunds, the admin and stock read "Stripe" as a card order (a Square shop's too).
  const { orderId, order } = await makeLink(app, { lines: [{ id: 'tee', quantity: 30, price: 20 }] });
  expect(order.paymentMethod).toBe('Stripe');
  // 30 copies is past the per-shopper hold cap, but the owner set it: paying holds them.
  const pay = await app.call('createStripeCheckoutSession', { orderId, currency: 'cad', returnUrl: `http://localhost:5173/track?orderId=${orderId}`, embedded: false }, { orderKey: order.trackingKey });
  expect(pay.code).toBe(200);
  const free = await app.call('createStripeCheckoutSession', linkBody({ lines: [{ id: 'tee', quantity: 1, price: 0 }], shipping: null }), { admin: true });
  expect(free.code).toBe(400);
  expect(free.value.error).toMatch(/0\.50/);
});

// ── Pickup times (Bookings › Hours & rules › Pickup times) ─────────────────────────────────────────────────────────────
test('pickup times: checkout keeps a free time on the order and refuses a missing or closed one with a code', async () => {
  const { zonedTime, dayOf } = realRequire('./shared/bookingTimes');
  const zone = 'America/Toronto';
  const day = dayOf(Date.now() + 36 * 3600 * 1000, zone);
  const open = Array.from({ length: 7 }, () => [{ start: '09:00', end: '21:00' }]);
  const app = harness({ docs: {
    settings: baseSettings(),
    platform: { features: { bookings: true } },
    bookingSettings: { main: { hours: open, pickupTimes: true, pickupSlotMinutes: 30, pickupPerSlot: 1, pickupReadyHours: 0 } },
  } });
  const physical = [{ id: 'book', quantity: 1, price: 30, format: 'Paperback' }];
  const order = (pickupAt) => ({ customer: { billingAddress: { country: 'Canada', state: 'ON' } }, fulfillmentSelection: { method: 'pickup', optionId: 'pickup:shop', ...(pickupAt ? { pickupAt } : {}) } });
  const noon = new Date(zonedTime(day, '12:00', zone)).toISOString();
  const kept = await app.resolveShipping(physical, order(noon), [], false, app.docs.settings.website, 30, 'o1');
  expect(kept.fulfillment).toMatchObject({ method: 'pickup', name: 'Shop', pickupAt: noon });
  await expect(app.resolveShipping(physical, order(''), [], false, app.docs.settings.website, 30)).rejects.toMatchObject({ code: 'pickup_time' });
  const late = new Date(zonedTime(day, '22:00', zone)).toISOString();
  await expect(app.resolveShipping(physical, order(late), [], false, app.docs.settings.website, 30)).rejects.toMatchObject({ code: 'pickup_closed' });
  // A paid order already holds noon (one per slot): the next shopper is told it's full.
  app.docs.orders = { o1: { paymentStatus: 'paid', status: 'processing', fulfillment: { method: 'pickup', pickupAt: noon } } };
  await expect(app.resolveShipping(physical, order(noon), [], false, app.docs.settings.website, 30, 'o2')).rejects.toMatchObject({ code: 'pickup_full' });
  // With the switch off, pickup works as before and nothing is added.
  app.docs.bookingSettings.main.pickupTimes = false;
  const plain = await app.resolveShipping(physical, order(''), [], false, app.docs.settings.website, 30);
  expect(plain.fulfillment.pickupAt).toBeUndefined();
});

// ── Digital D1: downloads only sell to buyers in the shop's chosen countries ─────────────────
const digitalDocs = (website = {}) => ({ settings: baseSettings(website), books: { pattern: { status: 'published', title: 'Quilt pattern', format: 'Pattern', digital: true, retailPrice: 12, digitalFiles: [{ file: '1-a.pdf', name: 'Pattern' }] } } });
const digitalOrder = (country) => ({ customer: { email: 'r@example.com', address: { country } }, items: [{ id: 'pattern', quantity: 1 }] });

test('digital D1: Canada and the US can buy downloads by default; other countries are refused in plain words', async () => {
  const app = harness({ docs: digitalDocs() });
  for (const country of ['Canada', 'CA', 'United States', 'US']) expect((await app.priceOrder(digitalOrder(country))).subtotal).toBe(12);
  for (const country of ['France', 'GB', '', 'Narnia']) {
    await expect(app.priceOrder(digitalOrder(country))).rejects.toMatchObject({ code: 'digital_country' });
  }
});

test("digital D1: the shop's own list decides, and \"every other country\" opens the rest", async () => {
  const usOnly = harness({ docs: digitalDocs({ digitalDownloads: { countries: ['US'] } }) });
  await expect(usOnly.priceOrder(digitalOrder('Canada'))).rejects.toMatchObject({ code: 'digital_country' });
  expect((await usOnly.priceOrder(digitalOrder('US'))).subtotal).toBe(12);
  const everywhere = harness({ docs: digitalDocs({ digitalDownloads: { countries: ['CA', '*'] } }) });
  expect((await everywhere.priceOrder(digitalOrder('France'))).subtotal).toBe(12);
});

test('digital D1: a download-only bag is read from the billing country', async () => {
  const app = harness({ docs: digitalDocs() });
  const billingOnly = (country) => ({ customer: { email: 'r@example.com', address: null, billingAddress: { country, state: '' } }, items: [{ id: 'pattern', quantity: 1 }] });
  expect((await app.priceOrder(billingOnly('Canada'))).subtotal).toBe(12);
  await expect(app.priceOrder(billingOnly('France'))).rejects.toMatchObject({ code: 'digital_country' });
});

// ── Member prices (Memberships M2a): a plan's percent off for a signed-in member ─────────────────────────────────────
const memberDocs = (extra = {}) => stockistDocs({
  platform: { features: { ways: { memberships: true } } },
  firstWeek: { start: { ways: { memberships: true } } },
  membershipPlans: { friends: { name: 'Friends', interval: 'month', priceMinor: 1500, memberPercent: 10 }, plain: { name: 'Plain', interval: 'month', priceMinor: 500, memberPercent: 0 } },
  memberships: {
    mem_active1: { state: 'active', mode: 'live', planId: 'friends', customer: { email: 'reader@example.com' } },
    mem_ended01: { state: 'ended', mode: 'live', planId: 'friends', customer: { email: 'gone@example.com' } },
    mem_testmd1: { state: 'active', mode: 'test', planId: 'friends', customer: { email: 'tester@example.com' } },
  },
  ...extra,
});

test('member prices: a claimed membership takes its plan\'s percent off each product, read again on every pricing', async () => {
  const app = harness({ docs: memberDocs() });
  expect(unitPrices(await app.priceOrder(stockistOrder()))).toEqual([40, 66, 20]);
  const member = await app.priceOrder(stockistOrder({ memberId: 'mem_active1' }));
  expect(unitPrices(member)).toEqual([36, 59.4, 18]);
  expect(member.items.map(item => item.memberPrice === true)).toEqual([true, true, true]);
  expect(member.subtotal).toBe(149.4);
  // The browser can't mark a line or pick a membership that doesn't count.
  for (const memberId of ['mem_ended01', 'mem_testmd1', 'nope', '../x']) expect(unitPrices(await app.priceOrder(stockistOrder({ memberId })))).toEqual([40, 66, 20]);
  const forged = await app.priceOrder(stockistOrder({ items: [{ id: 'tee', quantity: 1, memberPrice: true, price: 1 }] }));
  expect([forged.items[0].price, forged.items[0].memberPrice]).toEqual([40, undefined]);
});

test('member prices: the lower of trade and member price wins, and switching Memberships off stops them', async () => {
  const both = harness({ docs: memberDocs() });
  const priced = await both.priceOrder(stockistOrder({ memberId: 'mem_active1', stockistId: 'shop@boutique.example' }));
  expect(unitPrices(priced)).toEqual([20, 33, 18]);
  expect(priced.items.map(item => [item.wholesale === true, item.memberPrice === true])).toEqual([[true, false], [true, false], [false, true]]);
  const off = harness({ docs: memberDocs({ firstWeek: { start: { ways: {} } } }) });
  expect(unitPrices(await off.priceOrder(stockistOrder({ memberId: 'mem_active1' })))).toEqual([40, 66, 20]);
  const zero = harness({ docs: memberDocs({ memberships: { mem_active1: { state: 'trial', mode: 'live', planId: 'plain', customer: { email: 'reader@example.com' } } } }) });
  expect(unitPrices(await zero.priceOrder(stockistOrder({ memberId: 'mem_active1' })))).toEqual([40, 66, 20]);
});

test('free for members: a download the owner gives to members costs a member nothing, and others the shop price', async () => {
  const pattern = { status: 'published', title: 'Pattern', format: 'PDF', digital: true, retailPrice: 12, memberFree: true };
  const docs = (extra = {}) => memberDocs({ books: { pattern, tee: { status: 'published', title: 'Tee', format: 'Apparel', retailPrice: 40, memberFree: true } }, ...extra });
  const order = (extra = {}) => stockistOrder({ items: [{ id: 'pattern', quantity: 1 }, { id: 'tee', quantity: 1 }], ...extra });
  const app = harness({ docs: docs() });
  expect(unitPrices(await app.priceOrder(order()))).toEqual([12, 40]);
  // Only downloads are given away: the tee (not digital) gets the plan's percent.
  const member = await app.priceOrder(order({ memberId: 'mem_active1' }));
  expect(unitPrices(member)).toEqual([0, 36]);
  expect(member.items[0].memberPrice).toBe(true);
  // A plan with no percent still gives the download away; an ended membership doesn't.
  const plain = harness({ docs: docs({ memberships: { mem_active1: { state: 'active', mode: 'live', planId: 'plain', customer: { email: 'reader@example.com' } } } }) });
  expect(unitPrices(await plain.priceOrder(order({ memberId: 'mem_active1' })))).toEqual([0, 40]);
  expect(unitPrices(await app.priceOrder(order({ memberId: 'mem_ended01' })))).toEqual([12, 40]);
});

test('member prices: only a signed-in member claims them, on an unpaid order they can open', async () => {
  const docs = () => memberDocs({ orders: { o1: { ...stockistOrder(), paymentStatus: 'unpaid', status: 'pending_payment', trackingKey: 'a'.repeat(64) }, paid: { ...stockistOrder(), paymentStatus: 'paid', status: 'open', trackingKey: 'a'.repeat(64) } } });
  const app = harness({ docs: docs(), identity: { email: 'Reader@Example.com', email_verified: true, uid: 'r1' } });
  const ok = await app.call('createStripeCheckoutSession', { action: 'membershipPricing', orderId: 'o1' });
  expect([ok.code, ok.value]).toEqual([200, { member: true, percent: 10, plan: 'Friends' }]);
  expect(app.docs.orders.o1.memberId).toBe('mem_active1');
  expect((await app.call('createStripeCheckoutSession', { action: 'membershipPricing', orderId: 'paid' })).code).toBe(409);
  expect((await app.call('createStripeCheckoutSession', { action: 'membershipPricing', orderId: 'o1' }, { orderKey: 'b'.repeat(64) })).code).toBe(403);
  for (const identity of [{ email: 'gone@example.com', email_verified: true, uid: 'g' }, { email: 'tester@example.com', email_verified: true, uid: 't' }]) {
    const other = harness({ docs: docs(), identity });
    expect((await other.call('createStripeCheckoutSession', { action: 'membershipPricing', orderId: 'o1' })).value).toEqual({ member: false });
    expect(other.docs.orders.o1.memberId).toBeUndefined();
  }
  const unverified = harness({ docs: docs(), identity: { email: 'reader@example.com', email_verified: false, uid: 'r1' } });
  expect((await unverified.call('createStripeCheckoutSession', { action: 'membershipPricing', orderId: 'o1' })).code).toBe(401);
});

// ── Membership boxes (M3b): the server makes one paid order at nothing per member and month ─────────────────────────
test('membership box: one paid order at nothing, stock taken, never twice for the same month', async () => {
  const docs = stockistDocs();
  docs.books.tee = { ...docs.books.tee, stockLevel: 5, trackInventory: true };
  const app = harness({ docs });
  const args = {
    membershipId: 'm1', month: '2026-12',
    member: { mode: 'live', customer: { email: 'Ada@Example.com', name: 'Ada' }, address: { name: 'Ada Reader', line1: '1 King St', city: 'Toronto', state: 'ON', postalCode: 'M5H1A1', country: 'CA' } },
    plan: { id: 'p1', name: 'Patron', box: { items: [{ bookId: 'tee', quantity: 2 }], cutoffDay: 5 } },
  };
  const make = () => app.makeMembershipBoxOrder(args);
  const id = await make();
  expect(id).toBe('BOX-m1-2026-12');
  const order = app.docs.orders[id];
  expect(order).toMatchObject({ total: 0, paymentMethod: 'Membership', source: 'membership_box', paymentStatus: 'paid' });
  expect(order.customer.email).toBe('ada@example.com');
  expect(order.customer.address).toMatchObject({ street: '1 King St', zip: 'M5H1A1', country: 'CA' });
  expect(app.docs.books.tee.stockLevel).toBe(3);
  expect(await make()).toBe(id);
  expect(Object.keys(app.docs.orders)).toHaveLength(1);
  expect(app.docs.books.tee.stockLevel).toBe(3);
});

// Products round two, step 14: the server refuses an order over a product's or a size's limit per order.
test('limit per order: lines of one product add up, and a size keeps its own limit', async () => {
  const app = harness({ docs: {
    settings: baseSettings(),
    books: { tee: { status: 'published', title: 'Tee', retailPrice: 20, maxPerOrder: 3, variants: [{ id: 's', name: 'S', price: 20, maxPerOrder: 1 }, { id: 'm', name: 'M', price: 20 }] } },
  } });
  const order = items => ({ customer: { email: 'r@example.com', address: { country: 'CA', state: 'ON' }, billingAddress: { country: 'Canada', state: 'ON' } }, items, fulfillmentSelection: { method: 'pickup', optionId: 'pickup:shop' } });
  await expect(app.priceOrder(order([{ id: 'tee', variantId: 'm', quantity: 2 }, { id: 'tee', variantId: 'm', quantity: 2 }]))).rejects.toMatchObject({ status: 400, code: 'order_limit' });
  await expect(app.priceOrder(order([{ id: 'tee', variantId: 's', quantity: 2 }]))).rejects.toMatchObject({ code: 'order_limit', message: expect.stringMatching(/up to 1 of "Tee \(S\)"/) });
  const ok = await app.priceOrder(order([{ id: 'tee', variantId: 's', quantity: 1 }, { id: 'tee', variantId: 'm', quantity: 2 }]));
  expect(ok.items.length).toBe(2);
});

// ── Wholesale rules (shared/tradeRules.ts): the shop-wide saving, quantity steps and the smallest order ──────────────────
const tradeDocs = (rules, extra = {}) => stockistDocs({ tradeRules: { main: { percentOff: 40, steps: [{ minQty: 12, percentOff: 50 }], ...rules } }, ...extra });
const asShop = (items, extra = {}) => stockistOrder({ stockistId: 'shop@boutique.example', items, ...extra });

test('wholesale: every size counts towards the step, and a product with its own trade price keeps it', async () => {
  const app = harness({ docs: tradeDocs({}) });
  expect(unitPrices(await app.priceOrder(asShop([{ id: 'mug', quantity: 11 }, { id: 'tee', quantity: 40 }])))).toEqual([12, 20]);
  expect(unitPrices(await app.priceOrder(asShop([{ id: 'mug', quantity: 6 }, { id: 'mug', quantity: 6 }])))).toEqual([10, 10]);
  // Nobody else gets it, whatever the page sends.
  expect(unitPrices(await app.priceOrder(stockistOrder({ items: [{ id: 'mug', quantity: 12 }] })))).toEqual([20]);
});

test('wholesale: a small trade order is refused, more the first time than after, and an ordinary shopper never is', async () => {
  const docs = tradeDocs({ minFirst: 250, minNext: 100 });
  const first = harness({ docs });
  await expect(first.priceOrder(asShop([{ id: 'mug', quantity: 12 }]))).rejects.toMatchObject({ code: 'trade_minimum' });
  expect((await first.priceOrder(asShop([{ id: 'mug', quantity: 25 }]))).subtotal).toBe(250);
  const again = harness({ docs: { ...docs, orders: { old: { stockistId: 'shop@boutique.example', paymentStatus: 'paid' } } } });
  expect((await again.priceOrder(asShop([{ id: 'mug', quantity: 12 }]))).subtotal).toBe(120);
  expect((await first.priceOrder(stockistOrder({ items: [{ id: 'mug', quantity: 1 }] }))).subtotal).toBe(20);
});

test('wholesale: a small bag at the ordinary checkout stays at the shop price; on an invoice it is refused with the reason', async () => {
  const docs = tradeDocs({ minFirst: 100, minNext: 100 }, { stockists: { 'shop@boutique.example': { status: 'approved', name: 'Boutique', terms: 30 } } });
  docs.orders = { o1: { ...stockistOrder({ items: [{ id: 'mug', quantity: 1 }] }), paymentStatus: 'unpaid', status: 'pending_payment', trackingKey: 'a'.repeat(64) } };
  const app = harness({ docs, identity: boutique });
  expect((await app.call('createStripeCheckoutSession', { action: 'stockistPricing', orderId: 'o1' })).value).toEqual({ wholesale: false, code: 'trade_minimum' });
  expect(app.docs.orders.o1.stockistId).toBeUndefined();
  const refused = await app.call('createStripeCheckoutSession', invoiceBody({ orderDraft: manualDraft([{ id: 'mug', quantity: 1 }]) }));
  expect(refused.code).toBe(400);
  expect(refused.value.code).toBe('trade_minimum');
  const placed = await app.call('createStripeCheckoutSession', invoiceBody({ orderDraft: { ...manualDraft([{ id: 'mug', quantity: 12 }]), poNumber: ' HG-2041 ' } }));
  expect(placed.code).toBe(200);
  expect(app.docs.orders[placed.value.orderId]).toMatchObject({ poNumber: 'HG-2041', stockistId: 'shop@boutique.example' });
});

test('wholesale: paying by e-transfer keeps the trade prices but is not an invoice, and a stranger is refused', async () => {
  const docs = tradeDocs({});
  docs.settings.website.payments = { ...docs.settings.website.payments, manualMethods: [{ id: 'etransfer', name: 'E-transfer', enabled: true }] };
  const body = { action: 'createManualLocalOrder', manualMethodId: 'etransfer', tradePrices: true, currency: 'cad', orderDraft: manualDraft([{ id: 'mug', quantity: 2 }]) };
  const app = harness({ docs, identity: boutique });
  const placed = await app.call('createStripeCheckoutSession', body);
  expect(placed.code).toBe(200);
  expect(app.docs.orders[placed.value.orderId]).toMatchObject({ paymentStatus: 'pending', paymentMethod: 'E-transfer', stockistId: 'shop@boutique.example' });
  expect(app.docs.orders[placed.value.orderId].invoice).toBeUndefined();
  expect(app.docs.orders[placed.value.orderId].items[0].price).toBe(12);
  expect((await harness({ docs: tradeDocs({}, { settings: docs.settings }) }).call('createStripeCheckoutSession', body)).code).toBe(400);
});
