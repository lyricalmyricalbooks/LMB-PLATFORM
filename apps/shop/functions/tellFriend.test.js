// Tell a friend (tellFriend.js): who gets the friend's saving, when the sharer's gift card is made, and that index.js
// prices it, makes the card once and switches it off on a full refund.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { createRequire } from 'module';
import { fileURLToPath } from 'node:url';

const realRequire = createRequire(import.meta.url);
const { friendOffer, rewardSharer, registerReferralCode, friendsOf } = realRequire('./tellFriend');
const { referralCodeFor } = realRequire('./shared/referrals');
const source = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.js'), 'utf8');

const ANN = 'ann@example.com';
const CODE = referralCodeFor(ANN);
const ON = { referrals: { on: true, friendReward: 'percent10', referrerCreditCents: 500 } };
const at = (data, field) => field.split('.').reduce((o, k) => o?.[k], data);

function fakeDb(start = {}) {
  const docs = { orders: {}, giftCards: {}, referralCodes: { [CODE]: { email: ANN } }, ...structuredClone(start) };
  const ref = (name, id) => ({
    name, id,
    async get() { const data = docs[name]?.[id]; return { id, ref: ref(name, id), exists: !!data, data: () => data }; },
    async set(data, options) { (docs[name] ||= {})[id] = options?.merge ? { ...docs[name][id], ...data } : data; },
    async update(data) { Object.assign(docs[name][id], data); },
  });
  const query = (name, tests = []) => ({
    where: (field, op, value) => query(name, [...tests, (d) => (op === '==' ? at(d, field) === value : op === 'in' ? value.includes(at(d, field)) : true)]),
    limit: () => query(name, tests), orderBy: () => query(name, tests),
    async get() {
      const rows = Object.entries(docs[name] || {}).filter(([, d]) => tests.every((t) => t(d))).map(([id, d]) => ({ id, ref: ref(name, id), exists: true, data: () => d }));
      return { docs: rows, size: rows.length, empty: !rows.length };
    },
  });
  return {
    docs,
    collection: (name) => ({ doc: (id) => ref(name, id), add: async () => {}, ...query(name) }),
    async runTransaction(fn) {
      return fn({
        get: (r) => r.get(),
        update: (r, data) => { Object.assign(docs[r.name][r.id], data); },
        create: (r, data) => { if (docs[r.name]?.[r.id]) throw new Error('exists'); (docs[r.name] ||= {})[r.id] = data; },
        set: (r, data) => { (docs[r.name] ||= {})[r.id] = data; },
      });
    },
  };
}

const paid = (over = {}) => ({ orderId: 'o1', paymentStatus: 'paid', customer: { email: 'priya@example.com' }, items: [{ id: 'b', price: 20, quantity: 1 }], discount: 2, total: 18, referralCode: CODE, ...over });

describe("the friend's saving", () => {
  const ask = (db, over = {}) => friendOffer({ db, settings: ON, code: CODE, email: 'priya@example.com', orderId: 'o1', ...over });

  it('goes to a new customer with a known link', async () => {
    expect(await ask(fakeDb())).toMatchObject({ id: 'referral', type: 'percentage', value: 10, title: 'From a friend' });
    expect(await ask(fakeDb(), { settings: { referrals: { ...ON.referrals, friendReward: 'freeship' } } })).toMatchObject({ type: 'freeship' });
    expect((await ask(fakeDb(), { locale: 'fr-CA' })).title).toMatch(/ami/);
  });

  it('is refused when off, for an unknown link, for the sharer, and for anyone who has bought before', async () => {
    expect(await ask(fakeDb(), { settings: { referrals: { ...ON.referrals, on: false } } })).toBeNull();
    expect(await ask(fakeDb(), { settings: {} })).toBeNull();
    expect(await ask(fakeDb(), { code: 'REF-ZZZZZZ' })).toBeNull();
    expect(await ask(fakeDb(), { code: '../orders/o1' })).toBeNull();
    expect(await ask(fakeDb(), { email: 'Ann@Example.com' })).toBeNull();
    expect(await ask(fakeDb({ orders: { old: paid({ referralCode: undefined }) } }))).toBeNull();
    expect(await ask(fakeDb({ orders: { old: paid({ paymentStatus: 'refunded' }) } }))).toBeNull();
    // An order they never paid for, and the one being paid now, don't make them an old customer.
    expect(await ask(fakeDb({ orders: { old: paid({ paymentStatus: 'unpaid' }), o1: paid() } }))).not.toBeNull();
  });
});

describe("the sharer's gift card", () => {
  const reward = (db, over = {}) => rewardSharer({ db, orderId: 'o1', settings: ON, shopName: 'Moth Press', ...over });

  it('is made once, for the sharer, for the amount the owner chose', async () => {
    const db = fakeDb({ orders: { o1: paid() } });
    const card = await reward(db);
    expect(card.data).toMatchObject({ initialMinor: 500, balanceMinor: 500, recipientEmail: ANN, source: 'referral', orderId: 'o1', enabled: true });
    expect(db.docs.orders.o1.referralReward).toMatchObject({ cardId: card.id, minor: 500 });
    expect(await reward(db)).toBeNull();
    expect(Object.keys(db.docs.giftCards)).toHaveLength(1);
    expect(await friendsOf(db, CODE)).toEqual({ friends: 1, earnedMinor: 500 });
  });

  it('is not made for an unpaid, small, held, own or repeat order', async () => {
    const none = async (orders, over) => { const db = fakeDb({ orders }); expect(await reward(db, over)).toBeNull(); expect(db.docs.giftCards).toEqual({}); };
    await none({ o1: paid({ paymentStatus: 'unpaid' }) });
    await none({ o1: paid({ items: [{ price: 9, quantity: 1 }], discount: 0 }) });
    await none({ o1: paid({ items: [{ price: 50, quantity: 1, giftCard: true }] }) });
    await none({ o1: paid() }, { held: async () => ({ hold: true }) });
    await none({ o1: paid({ customer: { email: ANN } }) });
    await none({ o1: paid(), old: paid({ referralCode: undefined }) });
    await none({ o1: paid({ source: 'import' }) });
    await none({ o1: paid() }, { settings: {} });
  });

  it('is only a test card for a test-card payment', async () => {
    expect((await reward(fakeDb({ orders: { o1: paid({ sandboxPayment: true }) } }))).data.isTest).toBe(true);
  });
});

it('puts a link on file once and only for a real address', async () => {
  const db = fakeDb();
  expect(await registerReferralCode(db, ' Priya@Example.com ')).toBe(referralCodeFor('priya@example.com'));
  expect(db.docs.referralCodes[referralCodeFor('priya@example.com')].email).toBe('priya@example.com');
  expect(await registerReferralCode(db, 'nobody')).toBe('');
});

describe('through index.js', () => {
  function load(db) {
    const emailed = [];
    const admin = { initializeApp() {}, firestore: Object.assign(() => db, { FieldValue: { increment: (n) => n } }) };
    const mockRequire = (name) => {
      if (name === 'firebase-admin') return admin;
      if (name === 'stripe') return class {};
      if (name === 'resend') return { Resend: class {} };
      if (name.startsWith('firebase-functions/v2/')) return new Proxy({}, { get: () => (...args) => args.at(-1) });
      if (name === 'firebase-functions/params') return { defineSecret: () => ({ value: () => 'fake' }) };
      return realRequire(name);
    };
    const module = { exports: {} };
    const patched = `${source}\nsendEmail = async (m) => { globalThis.__emailed.push(m); return { ok: true }; };\nmodule.exports.t = { priceOrder, rewardReferral, applyOrderRefund, revertFailedRefund };`;
    const context = vm.createContext({ require: mockRequire, module, exports: module.exports, process, console: { ...console, warn() {}, error() {}, log() {} }, Buffer, URL, URLSearchParams, setTimeout, clearTimeout, fetch: async () => { throw new Error('offline'); }, __emailed: emailed, structuredClone, TextEncoder, TextDecoder, AbortController, Intl });
    vm.runInContext(patched, context, { filename: path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.js') });
    return { ...module.exports.t, emailed };
  }
  const start = (orders = {}) => ({
    orders, settings: { website: { ...ON, payments: {} }, notifications: {} },
    books: { b: { title: 'Moth', status: 'published', retailPrice: 20, stockLevel: 5 } },
  });
  const cart = (email) => ({ customer: { email, address: { country: 'Canada', state: 'ON', zip: 'M5V 1A1', street: '1 King', city: 'Toronto' } }, items: [{ id: 'b', quantity: 1 }], referralCode: CODE });

  it('takes the saving off a new customer, not off the sharer', async () => {
    const { priceOrder } = load(fakeDb(start()));
    const friend = await priceOrder(cart('priya@example.com'));
    expect(friend.discount).toBe(2);
    expect(friend.appliedDiscount).toMatchObject({ id: 'referral', automatic: true, title: 'From a friend' });
    expect((await priceOrder(cart(ANN))).discount).toBe(0);
    // Priced again once a saving has ended (PayPal does): what it took off each line last time is gone too, or a refund would come up short.
    expect(friend.items[0].discountCents).toBe(200);
    const again = await priceOrder({ ...cart(ANN), items: friend.items });
    expect(again.discount).toBe(0);
    expect(again.items[0].discountCents).toBeUndefined();
  });

  it('emails the sharer once, and a full refund switches the card off', async () => {
    const db = fakeDb(start({ o1: paid() }));
    const { rewardReferral, applyOrderRefund, emailed } = load(db);
    await rewardReferral('o1');
    await rewardReferral('o1');
    expect(emailed.map((m) => m.to)).toEqual([ANN]);
    const [card] = Object.values(db.docs.giftCards);
    expect(card.enabled).toBe(true);
    await applyOrderRefund('o1', { provider: 'manual', amountMinor: 1800 });
    expect(Object.values(db.docs.giftCards)[0].enabled).toBe(false);
  });
});
