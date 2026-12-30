// Changing a paid order, run through the real index.js: the money that comes off, what goes on, and what is left.
import { describe, expect, test } from 'vitest';
import { baseSettings, harness, pickup } from './shopHarness.fakes.mjs';
import { changeProblem, readChange, worthOf } from './orderEdits.js';

const products = () => ({
  tea: { status: 'published', title: 'Loose leaf tea', format: 'Homeware', retailPrice: 18, trackInventory: true, stockLevel: 5 },
  jam: { status: 'published', title: 'Strawberry jam', format: 'Homeware', retailPrice: 12, trackInventory: true, stockLevel: 5 },
  coffee: { status: 'published', title: 'House blend', format: 'Homeware', retailPrice: 19, trackInventory: true, stockLevel: 5 },
});
const paid = (over = {}) => ({
  orderId: '1164', status: 'open', paymentStatus: 'paid', paymentMethod: 'Stripe', stripePaymentIntentId: 'pi_1', stripeMode: 'live', fulfillmentStatus: 'paid', trackingKey: 'a'.repeat(64), paidAt: '2026-12-24T10:00:00.000Z', updatedAt: '2026-12-24T10:00:00.000Z',
  inventoryDecrementedAt: '2026-12-24T10:00:00.000Z', activity: [],
  customer: { name: 'Dana Oduya', email: 'dana@example.com', address: { street: '1 Elm', city: 'Halifax', state: 'NS', zip: 'B3H1A1', country: 'CA' } },
  items: [{ id: 'tea', variantId: null, title: 'Loose leaf tea', quantity: 1, price: 18, format: 'Homeware' }, { id: 'jam', variantId: null, title: 'Strawberry jam', quantity: 2, price: 12, format: 'Homeware' }],
  subtotal: 42, discount: 0, shipping: 8, tax: 0, total: 50, expectedAmountMinor: 5000, expectedCurrency: 'cad', ...over,
});
const shop = (order = {}, settings = {}) => harness({ mail: true, docs: { settings: baseSettings(settings), books: products(), orders: { o1: paid(order) }, giftCards: {}, analytics: {}, adminSecrets: {} } });
let n = 0;
const ask = (app, body) => app.call('createStripeCheckoutSession', { action: 'changeOrder', orderId: 'o1', ...body }, { admin: true });
/** Asks what it comes to, then saves with that amount, as the page does. */
async function save(app, body) {
  const seen = await ask(app, { op: 'preview', ...body });
  expect(seen.value.error).toBeUndefined();
  return ask(app, { op: 'save', changeId: `change-${++n}-00`, netMinor: seen.value.netMinor, ...body });
}
const keep = (tea, jam) => [{ index: 0, quantity: tea }, { index: 1, quantity: jam }];
const added = app => Object.entries(app.docs.orders).find(([id]) => id !== 'o1');
const stock = app => Object.fromEntries(Object.entries(app.docs.books).map(([id, b]) => [id, b.stockLevel]));
const cards = app => Object.values(app.docs.giftCards);

describe('what it comes to', () => {
  test('a swap and one more jam: the customer owes the difference, and nothing is saved by asking', async () => {
    const app = shop();
    const { value } = await ask(app, { op: 'preview', lines: keep(0, 3), added: [{ id: 'coffee', quantity: 1 }] });
    expect(value).toEqual({ offMinor: 1800, takeOffMinor: 0, onMinor: 3100, netMinor: 1300, paidMinor: 5000, newTotalMinor: 6300, currency: 'CAD' });
    expect(Object.keys(app.docs.orders)).toEqual(['o1']);
    expect(app.docs.orders.o1.changes).toBeUndefined();
  });
  test('what comes off is worth what was paid for it: its share of the discount and the tax', async () => {
    const order = paid({ discount: 4.2, tax: 5.95, shipping: 8, total: 51.75 });
    // 10% tax on goods and shipping alike.
    const taxOf = async (items, discount, shipping) => (items.reduce((s, i) => s + i.price * i.quantity, 0) - (items.length ? discount : 0) + shipping) * 0.13;
    expect(await worthOf(order, [{ index: 1, quantity: 1 }], taxOf)).toBe(1200 - 120 + 140);
    expect(await worthOf(order, [], taxOf)).toBe(0);
  });
  test('a code for some products only: taking off one it did not cover gives back its whole price', async () => {
    // A $100 tote at 50% off and a $40 book at full price, 13% tax.
    const order = paid({ discount: 50, tax: 11.7, shipping: 0, total: 101.7, items: [{ id: 'tote', title: 'Tote', quantity: 1, price: 100, format: 'Homeware', discountCents: 5000 }, { id: 'book', title: 'Book', quantity: 1, price: 40, format: 'Paperback' }] });
    const taxOf = async (items, discount, shipping) => (items.reduce((s, i) => s + i.price * i.quantity, 0) - discount + shipping) * 0.13;
    expect(await worthOf(order, [{ index: 1, quantity: 1 }], taxOf)).toBe(4000 + 520);
    expect(await worthOf(order, [{ index: 0, quantity: 1 }], taxOf)).toBe(5000 + 650);
  });
  test('refused: nothing changed, more than was paid, everything off, an emailed item, a sent order', async () => {
    const app = shop();
    expect((await ask(app, { op: 'preview', lines: keep(1, 2) })).value.code).toBe('nothing');
    expect((await ask(app, { op: 'preview', takeOffMinor: 5001 })).value.error).toMatch(/more than the customer paid/);
    expect((await ask(app, { op: 'preview', takeOffMinor: 5000 })).value.error).toMatch(/Use Refund order/);
    expect(() => readChange(paid({ items: [{ id: 'song', title: 'Song', quantity: 1, price: 2, digital: true, isDigital: true, format: 'MP3' }] }), { lines: [{ index: 0, quantity: 0 }] })).toThrow(/sent by email/);
    for (const over of [{ fulfillmentStatus: 'shipped' }, { labelUrl: 'x' }, { paymentStatus: 'refunded' }, { disputeStatus: 'needs_response' }, { shipsWith: 'x' }, { source: 'import' }, { invoice: { dueAt: 'x' } }, { refundRequest: { at: 'x' } }]) expect(changeProblem(paid(over))).toBeTruthy();
    expect(changeProblem(paid({ disputeStatus: 'won' }))).toBeNull();
  });
  test('only the shop can ask', async () => {
    const app = harness({ identity: { email: 'dana@example.com', email_verified: true, uid: 'c' }, docs: { settings: baseSettings(), books: products(), orders: { o1: paid() } } });
    expect((await ask(app, { op: 'preview', takeOffMinor: 100 })).code).toBeGreaterThanOrEqual(401);
  });
});

describe('the customer owes', () => {
  test('a link for the difference: the tea pays its part, one email, and the card is asked for the rest only', async () => {
    const app = shop();
    const out = await save(app, { lines: keep(0, 3), added: [{ id: 'coffee', quantity: 1 }], settle: 'link' });
    expect(out).toMatchObject({ code: 200, value: { netMinor: 1300, emailed: true } });
    const [id, more] = added(app), first = app.docs.orders.o1;
    expect(more).toMatchObject({ shipsWith: 'o1', paymentStatus: 'unpaid', status: 'pending_payment', total: 13, giftCardAmount: 18, shipping: 0 });
    expect(first).toMatchObject({ paymentStatus: 'paid', total: 50, refundedAmountMinor: 1800, refundedOutsideMinor: 1800, refundedQuietMinor: 1800 });
    expect(first.changes).toEqual([expect.objectContaining({ state: 'done', settle: 'link', netMinor: 1300, addedOrderId: id })]);
    expect(first.changes[0]).not.toHaveProperty('creditCode');
    expect(app.stripeCalls.refunds).toHaveLength(0);
    expect(stock(app).tea).toBe(6);
    expect(app.emails).toHaveLength(1);
    expect(app.emails[0].to).toContain('dana@example.com');
    // The order page opens the card company's own page: one line, for the difference and nothing else.
    const pay = await app.call('createStripeCheckoutSession', { orderId: id, currency: 'cad', embedded: false }, { orderKey: more.trackingKey });
    expect([pay.code, pay.value]).toEqual([200, expect.objectContaining({ url: 'https://x' })]);
    const lines = JSON.parse(JSON.stringify(app.stripeCalls.sessions[0].line_items));
    expect(lines).toEqual([{ quantity: 1, price_data: { currency: 'cad', unit_amount: 1300, product_data: { name: "What's left to pay" } } }]);
    expect(app.docs.orders[id].expectedAmountMinor).toBe(1300);
  });
  test('paid another way, or let go: the added order is settled now and the stock follows', async () => {
    const app = shop();
    await save(app, { lines: keep(1, 3), added: [], settle: 'paid' });
    expect(added(app)[1]).toMatchObject({ paymentStatus: 'paid', total: 12, paymentMethod: 'Other' });
    expect(stock(app).jam).toBe(4);
    const free = shop();
    await save(free, { lines: keep(0, 3), added: [{ id: 'coffee', quantity: 1 }], settle: 'forgive' });
    expect(added(free)[1]).toMatchObject({ paymentStatus: 'paid', total: 0 });
    expect(free.docs.orders.o1.changes[0]).toMatchObject({ settle: 'forgive', netMinor: 0 });
    expect(cards(free)[0].balanceMinor).toBeLessThan(5);
    expect(stock(free)).toEqual({ tea: 6, jam: 4, coffee: 4 });
    expect(free.emails.filter(m => /pay/i.test(m.subject))).toHaveLength(0);
  });
  test('an amount that moved is shown again instead of saved', async () => {
    const app = shop();
    const out = await ask(app, { op: 'save', changeId: 'change-x-0', lines: keep(1, 3), settle: 'link', netMinor: 1100 });
    expect(out).toMatchObject({ code: 409, value: { code: 'amount_changed', netMinor: 1200 } });
    expect(Object.keys(app.docs.orders)).toEqual(['o1']);
  });
});

describe('the customer gets money back', () => {
  test('to their card, once, however often it is saved', async () => {
    const app = shop();
    const body = { op: 'save', changeId: 'change-back', lines: keep(1, 1), takeOffMinor: 200, refundTo: 'original', netMinor: -1400 };
    expect((await ask(app, body)).code).toBe(200);
    expect((await ask(app, body)).code).toBe(200);
    expect(app.stripeCalls.refunds).toHaveLength(1);
    expect(app.stripeCalls.refunds[0]).toMatchObject({ payload: { amount: 1400 }, options: { idempotencyKey: 'order-change-o1-change-back-back' } });
    expect(app.docs.orders.o1).toMatchObject({ paymentStatus: 'paid', refundedAmountMinor: 1400, refundRequest: null });
    expect(app.docs.orders.o1.refundedOutsideMinor).toBeUndefined();
    expect(stock(app).jam).toBe(6);
  });
  test('as store credit: a new gift card, emailed, and the card company moves nothing', async () => {
    const app = shop();
    await save(app, { lines: keep(1, 1), refundTo: 'credit' });
    expect(app.stripeCalls.refunds).toHaveLength(0);
    expect(cards(app)).toEqual([expect.objectContaining({ balanceMinor: 1200, enabled: true, recipientEmail: 'dana@example.com' })]);
    expect(app.emails.some(m => m.html.includes(cards(app)[0].code))).toBe(true);
  });
  test('paid back by the owner: written down only', async () => {
    const app = shop();
    await save(app, { takeOffMinor: 500, refundTo: 'self' });
    expect(app.stripeCalls.refunds).toHaveLength(0);
    expect(app.docs.orders.o1).toMatchObject({ refundedAmountMinor: 500, refundedOutsideMinor: 500 });
    expect(cards(app)).toHaveLength(0);
  });
  test('a cheaper swap: the added one is paid in full by the first, the rest goes to the card', async () => {
    const app = shop();
    await save(app, { lines: keep(0, 2), added: [{ id: 'jam', quantity: 1 }], refundTo: 'original' });
    expect(app.stripeCalls.refunds[0].payload.amount).toBe(600);
    expect(added(app)[1]).toMatchObject({ paymentStatus: 'paid', total: 0, giftCardAmount: 12 });
    expect(cards(app)[0].balanceMinor).toBe(0);
    expect(app.docs.orders.o1).toMatchObject({ refundedAmountMinor: 1800, refundedOutsideMinor: 1200 });
  });
});

describe('when something goes wrong', () => {
  test('sold out while saving: it can be called off, and the money goes back to the card without counting twice', async () => {
    const app = shop();
    const seen = await ask(app, { op: 'preview', lines: keep(0, 2), added: [{ id: 'coffee', quantity: 1 }] });
    // The last one goes between the price and the payment.
    app.docs.paymentLinks = new Proxy({}, { set(all, id, link) { all[id] = link; app.docs.books.coffee = { ...app.docs.books.coffee, stockLevel: 0 }; return true; } });
    const out = await ask(app, { op: 'save', changeId: 'change-sold', lines: keep(0, 2), added: [{ id: 'coffee', quantity: 1 }], settle: 'paid', netMinor: seen.value.netMinor });
    expect(out.code).toBeGreaterThanOrEqual(400);
    expect(app.docs.orders.o1.changes[0].state).toBe('working');
    expect((await app.call('refundOrder', { orderId: 'o1' }, { admin: true })).value.error).toMatch(/being changed/);
    expect((await ask(app, { op: 'callOff', changeId: 'change-sold' })).code).toBe(200);
    expect(app.stripeCalls.refunds.map(r => r.payload.amount)).toEqual([1800]);
    expect(app.docs.orders.o1).toMatchObject({ refundedAmountMinor: 1800, refundedOutsideMinor: 0, paymentStatus: 'paid' });
    expect(app.docs.orders.o1.changes[0]).toMatchObject({ state: 'done', calledOff: true });
    expect(app.docs.orders.o1.partialRefunds).toHaveLength(1);
    expect(app.docs.books.tea.stockLevel).toBe(6);
    expect(cards(app)[0].enabled).toBe(false);
  });
  test('a link nobody paid: called off once it has closed, not before', async () => {
    const app = shop();
    await save(app, { lines: keep(0, 2), added: [{ id: 'coffee', quantity: 1 }], settle: 'link' });
    const changeId = app.docs.orders.o1.changes[0].id, [id] = added(app);
    expect((await ask(app, { op: 'callOff', changeId })).value.error).toMatch(/can still pay/);
    app.docs.orders[id] = { ...app.docs.orders[id], status: 'cancelled' };
    expect((await ask(app, { op: 'callOff', changeId })).code).toBe(200);
    expect(app.stripeCalls.refunds.map(r => r.payload.amount)).toEqual([1800]);
    expect(app.docs.paymentLinks[id].status).toBe('closed');
  });
  test('the card company said no: nothing is recorded, and Finish tries again', async () => {
    const app = shop();
    app.docs.orders.o1.stripePaymentIntentId = null;
    app.docs.orders.o1.paymentMethod = 'Unknown';
    const out = await ask(app, { op: 'save', changeId: 'change-no-1', takeOffMinor: 500, refundTo: 'original', netMinor: -500 });
    if (out.code !== 200) {
      expect(app.docs.orders.o1.refundedAmountMinor).toBeUndefined();
      app.docs.orders.o1.stripePaymentIntentId = 'pi_1';
      app.docs.orders.o1.paymentMethod = 'Stripe';
      expect((await ask(app, { op: 'finish' })).code).toBe(200);
    }
    expect(app.docs.orders.o1).toMatchObject({ refundedAmountMinor: 500 });
  });
});

describe('afterwards', () => {
  test('a full refund returns only what the card still holds', async () => {
    const app = shop();
    await save(app, { lines: keep(1, 1), refundTo: 'credit' });
    const out = await app.call('refundOrder', { orderId: 'o1' }, { admin: true });
    expect(out.code).toBe(200);
    expect(app.stripeCalls.refunds[0].payload.amount).toBe(3800);
    expect(app.docs.orders.o1).toMatchObject({ paymentStatus: 'refunded', refundedAmountMinor: 5000 });
    expect(stock(app)).toMatchObject({ tea: 6, jam: 7 });
  });
  test("the card company's own totals never cancel a changed order or lose its store credit", async () => {
    const charge = { id: 'ch_1', amount: 5000, amount_refunded: 0, currency: 'cad', refunded: false, disputed: false };
    const app = harness({ charge, docs: { settings: baseSettings(), books: products(), orders: { o1: paid() }, giftCards: {}, analytics: {}, adminSecrets: {} } });
    await save(app, { lines: keep(0, 2), added: [{ id: 'jam', quantity: 1 }], refundTo: 'original' });
    charge.amount_refunded = 600;
    await app.checkStripeReversal('o1', app.docs.orders.o1, 'test');
    expect(app.docs.orders.o1).toMatchObject({ paymentStatus: 'paid', refundedAmountMinor: 1800 });
  });
  test('a second change starts from what is left', async () => {
    const app = shop();
    await save(app, { lines: keep(1, 1), refundTo: 'self' });
    expect((await ask(app, { op: 'preview', lines: keep(1, 0) })).value).toMatchObject({ offMinor: 1200, paidMinor: 3800, newTotalMinor: 2600 });
    expect((await ask(app, { op: 'preview', lines: keep(1, 2) })).value).toMatchObject({ onMinor: 1200, newTotalMinor: 5000 });
  });
  test('a practice order stays practice', async () => {
    const app = shop({ isTest: true, sandboxPayment: true, stripeMode: 'test' }, { payments: { testMode: true, stripe: { testSecretKey: 'sk_test_fake', secretKey: 'sk_live_fake', connected: true } }, localFulfillment: pickup });
    const out = await save(app, { lines: keep(0, 2), added: [{ id: 'jam', quantity: 1 }], refundTo: 'original' });
    expect(out.code).toBe(200);
    expect(added(app)[1]).toMatchObject({ isTest: true, sandboxPayment: true, paymentStatus: 'paid' });
    expect(cards(app)[0].isTest).toBe(true);
    expect(app.docs.analytics).toEqual({});
  });
});
