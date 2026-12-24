// Answering a customer's bank, run through the real index.js: what the shop can show, what is sent, and what each
// decision does to the order.
import { describe, expect, test } from 'vitest';
import { baseSettings, harness } from './shopHarness.fakes.mjs';

const order = (over = {}) => ({
  orderId: '1121', status: 'completed', paymentStatus: 'paid', paymentMethod: 'Stripe', stripePaymentIntentId: 'pi_1', stripeMode: 'live', fulfillmentStatus: 'delivered',
  createdAt: '2026-12-03T15:00:00.000Z', paidAt: '2026-12-03T15:00:00.000Z', shippedAt: '2026-12-05T15:00:00.000Z', deliveredAt: '2026-12-09T15:00:00.000Z', trackingCarrier: 'Canada Post', trackingNumber: '7023',
  inventoryDecrementedAt: '2026-12-03T15:00:00.000Z', activity: [], disputeStatus: 'needs_response', disputeId: 'du_1',
  customer: { name: 'Dana Oduya', email: 'Dana@example.com', address: { street: '1 Elm', city: 'Vancouver', state: 'BC', zip: 'V5K 0A1', country: 'CA' } },
  items: [{ id: 'oil', title: 'Olive oil', quantity: 1, price: 22 }, { id: 'jam', title: 'Strawberry jam', quantity: 2, price: 11 }],
  subtotal: 44, shipping: 9, tax: 0, total: 53, expectedAmountMinor: 5300, expectedCurrency: 'cad', ...over,
});
const charge = (over = {}) => ({ amount: 5300, amount_refunded: 0, disputed: true, billing_details: { address: { line1: '1 Elm', postal_code: 'v5k0a1', country: 'CA' } },
  payment_method_details: { type: 'card', card: { checks: { address_postal_code_check: 'pass', address_line1_check: 'pass' } } }, ...over });
const DUE = Math.floor(Date.now() / 1000) + 14 * 86_400;
function shop({ on = {}, bank = {}, paid = charge(), docs = {} } = {}) {
  return harness({
    mail: true, charge: paid,
    dispute: { id: 'du_1', payment_intent: 'pi_1', status: 'needs_response', reason: 'product_not_received', amount: 5300, currency: 'cad', evidence_details: { due_by: DUE, past_due: false }, ...bank },
    docs: { settings: baseSettings({ policies: { returns: 'Returns within 14 days.' } }), books: {}, orders: { o1: order(on) }, analytics: {}, adminSecrets: {},
      contactMessages: {
        a: { email: 'dana@example.com', message: 'It came today, thank you!', createdAt: '2026-12-10T15:00:00.000Z', replies: [{ at: '2026-12-10T16:00:00.000Z', body: 'Enjoy it!' }] },
        old: { email: 'dana@example.com', message: 'Do you sell jam?', createdAt: '2026-10-01T15:00:00.000Z' },
        other: { email: 'sam@example.com', message: 'Hello', createdAt: '2026-12-10T15:00:00.000Z' },
      },
      'change-history': { c1: { kind: 'policy', key: 'returns', before: 'Returns within 30 days.', after: 'Returns within 14 days.', at: '2026-12-20T15:00:00.000Z' }, c0: { kind: 'policy', key: 'returns', before: '', after: 'Returns within 30 days.', at: '2026-01-01T15:00:00.000Z' } }, ...docs },
  });
}
const ask = (app, op, body = {}) => app.call('createStripeCheckoutSession', { action: 'answerDispute', op, orderId: 'o1', ...body }, { admin: true });
const PDF = Buffer.from('%PDF-1.7 a small one').toString('base64');

describe("what the shop can show", () => {
  test("only what the order holds: the parcel, the receipt, the card's address, this customer's messages since, and the policy of that day", async () => {
    const { value } = await ask(shop(), 'read');
    expect(value).toMatchObject({ status: 'needs_response', canAnswer: true, asking: false, amountMinor: 5300, currency: 'CAD', feeMinor: 1500, files: [], sentAt: '' });
    expect(value.proof.map(p => p.id)).toEqual(['delivery', 'receipt', 'address', 'messages', 'policy']);
    expect(value.proof[0]).toMatchObject({ delivered: '2026-12-09', sent: '2026-12-05', carrier: 'Canada Post', tracking: '7023' });
    expect(value.proof[1].count).toBe(3);
    expect(value.proof[3].list).toEqual([{ on: '2026-12-10', text: 'It came today, thank you!', replies: [{ on: '2026-12-10', text: 'Enjoy it!' }] }]);
    expect(value.proof[4].policy).toBe('Returns within 30 days.');
  });
  test("nothing is claimed that isn't known", async () => {
    const bare = shop({ on: { deliveredAt: undefined, shippedAt: undefined }, paid: charge({ payment_method_details: { type: 'card', card: { checks: { address_postal_code_check: 'unavailable' } } } }), docs: { contactMessages: {}, 'change-history': {}, settings: baseSettings() } });
    expect((await ask(bare, 'read')).value.proof.map(p => p.id)).toEqual(['receipt']);
    const elsewhere = shop({ paid: charge({ billing_details: { address: { postal_code: 'M5V 1A1' } } }) });
    expect((await ask(elsewhere, 'read')).value.proof.map(p => p.id)).not.toContain('address');
  });
  test("no fee for a question, or for a payment that wasn't a card; none guessed in another currency", async () => {
    expect((await ask(shop({ bank: { status: 'warning_needs_response' } }), 'read')).value).toMatchObject({ asking: true, feeMinor: 0 });
    expect((await ask(shop({ paid: charge({ payment_method_details: { type: 'klarna' } }) }), 'read')).value.feeMinor).toBe(0);
    expect((await ask(shop({ bank: { currency: 'gbp' } }), 'read')).value.feeMinor).toBeNull();
  });
  test("a card network's own form is answered elsewhere, and a missed date can't be answered", async () => {
    const special = shop({ bank: { reason: 'noncompliant' } });
    expect((await ask(special, 'read')).value).toMatchObject({ canAnswer: false, elsewhere: true });
    expect((await ask(special, 'send', { words: 'Hi' })).code).toBe(409);
    expect((await ask(shop({ bank: { evidence_details: { due_by: 1, past_due: true } } }), 'read')).value).toMatchObject({ canAnswer: false, late: true });
  });
  test("another payment's question is never shown, and only the shop may ask", async () => {
    expect((await ask(shop({ bank: { payment_intent: 'pi_9' } }), 'read')).code).toBe(404);
    const app = shop();
    expect((await app.call('createStripeCheckoutSession', { action: 'answerDispute', op: 'read', orderId: 'o1' })).code).toBe(401);
  });
});

describe("sending it", () => {
  test("the owner's words lead, the ticked proof follows, and the rest stays out", async () => {
    const app = shop();
    expect((await ask(app, 'file', { kind: 'signature', name: 'Signed slip.pdf', data: PDF })).value).toEqual({ ok: true });
    expect(app.stripeCalls.files[0]).toMatchObject({ purpose: 'dispute_evidence', file: { name: 'signature.pdf', type: 'application/pdf' } });
    const { value } = await ask(app, 'send', { words: 'The parcel arrived on December 9.', proof: ['delivery', 'receipt', 'messages', 'made-up'] });
    expect(value.status).toBe('under_review');
    const { evidence, submit } = app.stripeCalls.answers[0].payload;
    expect(submit).toBe(true);
    expect(evidence).toMatchObject({ customer_name: 'Dana Oduya', shipping_carrier: 'Canada Post', shipping_tracking_number: '7023', shipping_date: '2026-12-05', shipping_address: '1 Elm, Vancouver, BC, V5K 0A1, CA', customer_signature: 'file_1' });
    expect(evidence.product_description).toContain('2 x Strawberry jam, 11.00 CAD each');
    expect(evidence.uncategorized_text).toMatch(/^The parcel arrived on December 9\.\n\nDelivered on 2026-12-09\./);
    expect(evidence.uncategorized_text).toContain('It came today, thank you!');
    expect(evidence.uncategorized_text).not.toContain('postal code');
    expect(evidence.refund_policy_disclosure).toBeUndefined();
    expect(app.docs.orders.o1).toMatchObject({ disputeStatus: 'under_review', paymentStatus: 'paid', disputeAnswer: { words: 'The parcel arrived on December 9.', proof: ['delivery', 'receipt', 'messages'], by: 'owner@example.com' } });
    expect((await ask(app, 'read')).value).toMatchObject({ withBank: true, canAnswer: false, sentWith: 4 });
    // Once only.
    expect((await ask(app, 'send', { words: 'Again' })).code).toBe(409);
    expect(app.stripeCalls.answers).toHaveLength(1);
  });
  test("a second file of the same kind replaces the first; the wrong kind of file is refused in plain words", async () => {
    const app = shop();
    await ask(app, 'file', { kind: 'parcel', name: 'a.pdf', data: PDF });
    await ask(app, 'file', { kind: 'parcel', name: 'b.pdf', data: PDF });
    expect((await ask(app, 'read')).value.files).toEqual([{ kind: 'parcel', name: 'b.pdf', size: 20 }]);
    expect((await ask(app, 'file', { kind: 'other', name: 'x.gif', data: Buffer.from('GIF89a').toString('base64') })).value.error).toMatch(/JPEG or PNG/);
    expect((await ask(app, 'file', { kind: 'other', name: 'x.pdf', data: Buffer.concat([Buffer.from('%PDF'), Buffer.alloc(4_499_990)]).toString('base64') })).value.error).toMatch(/in all/);
    await ask(app, 'dropFile', { kind: 'parcel' });
    expect((await ask(app, 'read')).value.files).toEqual([]);
  });
  test("no words, nothing sent", async () => {
    const app = shop();
    expect((await ask(app, 'send', { words: '  ' })).code).toBe(400);
    expect(app.stripeCalls.answers).toHaveLength(0);
  });
});

describe("letting them keep it, and the bank deciding", () => {
  const news = (app, type, over = {}) => app.call('stripeWebhook', { id: `evt_${type}_${over.status}`, type, livemode: true, data: { object: { id: 'du_1', payment_intent: 'pi_1', amount: 5300, currency: 'cad', reason: 'product_not_received', evidence_details: { due_by: 1799366400 }, ...over } } });
  test("giving up refunds the order in the books without touching stock, once", async () => {
    const app = shop();
    expect((await ask(app, 'giveUp')).value.status).toBe('lost');
    expect(app.stripeCalls.closed).toEqual(['du_1']);
    expect(app.docs.orders.o1).toMatchObject({ paymentStatus: 'refunded', disputeStatus: 'lost' });
    expect(app.stripeCalls.refunds).toHaveLength(0);
    expect((await ask(app, 'giveUp')).code).toBe(409);
  });
  test("a question before any money is taken is refunded instead", async () => {
    const app = shop({ bank: { status: 'warning_needs_response' } });
    expect((await ask(app, 'giveUp')).value.error).toMatch(/Refund the order/);
    expect(app.stripeCalls.closed).toHaveLength(0);
  });
  test("the shop is emailed when the bank asks and when it decides, never in between", async () => {
    const app = shop();
    await news(app, 'charge.dispute.created', { status: 'needs_response' });
    await news(app, 'charge.dispute.updated', { status: 'under_review' });
    await news(app, 'charge.dispute.closed', { status: 'won' });
    const mail = app.emails.filter(m => /bank|won/i.test(m.subject));
    expect(mail.map(m => m.subject)).toEqual([expect.stringMatching(/^Dana's bank took back .*53/), expect.stringMatching(/^You won: /)]);
    expect(mail[0].html).toMatch(/Answer by January 8/);
    expect(app.docs.orders.o1).toMatchObject({ disputeStatus: 'won', paymentStatus: 'paid' });
  });
});
