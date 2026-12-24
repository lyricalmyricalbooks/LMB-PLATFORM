// Prices by country, run through the real index.js: a shopper paying in US dollars is charged the owner's US price to the
// cent, the order stays in the shop's own dollars, and nothing changes for anybody else.
import { describe, expect, test } from 'vitest';
import { baseSettings, harness } from './shopHarness.fakes.mjs';

const RATE = 0.7313;
/** Pick-up costs $2 in the harness's shop: a shipping charge has no country price, so it goes at the day's rate. */
const PICKUP = rate => Math.round(2 * rate * 100);
function shop({ countries = true, usd = { on: true, percent: 5, ending: 'whole', own: { jam: 7.5 } } } = {}) {
  const settings = baseSettings({ extras: { countries }, countryPrices: { USD: usd } });
  settings.exchangeRates = { base: 'CAD', usd: RATE, eur: 0.67, gbp: 0.58, aud: 1.12, fetchedAt: new Date().toISOString() };
  const order = { orderId: '1121', trackingKey: 'a'.repeat(64), status: 'open', paymentStatus: 'unpaid', paymentMethod: 'stripe', createdAt: new Date().toISOString(),
    customer: { name: 'Dana', email: 'dana@example.com', address: { street: '1 Elm', city: 'Seattle', state: 'WA', zip: '98101', country: 'United States' } },
    items: [{ id: 'oil', quantity: 2, price: 1 }, { id: 'jam', quantity: 3, price: 1 }], fulfillmentSelection: { method: 'pickup', optionId: 'pickup:shop' } };
  order.customer.billingAddress = order.customer.address;
  return harness({ docs: { settings, analytics: {}, adminSecrets: {}, orders: { o1: order }, books: {
    oil: { status: 'published', title: 'Olive oil', format: 'Bottle', retailPrice: 22 }, jam: { status: 'published', title: 'Jam', format: 'Jar', retailPrice: 11 } } } });
}
async function pay(app, currency) {
  const out = await app.call('createStripeCheckoutSession', { orderId: 'o1', currency, paymentElement: true });
  return { out, intent: app.stripeCalls.intents[0], order: app.docs.orders.o1 };
}

describe('prices by country at checkout', () => {
  test("a US shopper pays the owner's US prices exactly", async () => {
    const { out, intent, order } = await pay(shop(), 'usd');
    expect(out.code, JSON.stringify(out.value)).toBe(200);
    expect(intent).toMatchObject({ amount: 2 * 1700 + 3 * 750 + PICKUP(RATE), currency: 'usd' });
    expect(order.subtotal).toBe(Math.round((56.5 / RATE) * 100) / 100);
  });
  test.each([['the feature is off', { countries: false }], ['the country is off', { usd: { on: false, percent: 50 } }]])('%s: the day\'s rate', async (_why, setup) => {
    const { intent } = await pay(shop(setup), 'usd');
    expect(intent.amount).toBe(2 * Math.round(22 * RATE * 100) + 3 * Math.round(11 * RATE * 100) + PICKUP(RATE));
  });
  test('home prices stay as typed, and pounds can be paid in', async () => {
    expect((await pay(shop(), 'cad')).intent).toMatchObject({ amount: 7900, currency: 'cad' });
    expect((await pay(shop(), 'gbp')).intent).toMatchObject({ amount: 2 * 1276 + 3 * 638 + PICKUP(0.58), currency: 'gbp' });
  });
});
