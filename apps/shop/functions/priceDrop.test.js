// "It's cheaper now": only after the owner's press, only people who saved it and still want mail, and never a saving that isn't real.
import { expect, test } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { noteSaved, dropOf, runPriceDrops, priceDropActions, sampleValues, PRICE_DROP_TEMPLATE, MAX_TRIES, FIRST_SENDS } = require('./priceDrop.js');

const NOW = Date.now();
const DAY = 86400000;
const ago = (days) => new Date(NOW - days * DAY).toISOString();
const on = { ...PRICE_DROP_TEMPLATE, enabled: true };
const book = { title: 'Low Tide', slug: 'low-tide', status: 'published', retailPrice: 24, isOnSale: true, salePrice: 18, photos: [{ url: 'https://x.example/tide.jpg' }] };

function fakeDb(people = ['ann@example.com'], start = {}) {
  const docs = structuredClone({
    savedProducts: Object.fromEntries(people.map((e) => [`h:${e}`, { email: e, items: ['b1'] }])), newsletter: Object.fromEntries(people.map((e) => [e, { email: e, status: 'confirmed' }])),
    'marketing-optout': {}, orders: {}, priceDrops: {}, settings: { website: { location: { street: '1 Main St' } } }, books: { b1: book }, ...start });
  const ref = (name, id) => ({ name, id,
    async get() { const d = docs[name]?.[id]; return { id, ref: ref(name, id), exists: !!d, data: () => d && structuredClone(d) }; },
    async update(p) { if (!docs[name][id]) throw new Error('gone'); Object.assign(docs[name][id], p); },
    async set(v, o) { (docs[name] ||= {})[id] = o?.merge ? { ...docs[name][id], ...v } : v; } });
  const read = (d, f) => f.split('.').reduce((x, k) => x?.[k], d);
  const query = (name, filters = [], n = 1e9) => ({
    where: (f, op, v) => query(name, [...filters, [f, op, v]], n), orderBy: () => query(name, filters, n), limit: (m) => query(name, filters, m),
    async get() {
      const ok = (d) => filters.every(([f, op, v]) => (op === 'array-contains' ? (read(d, f) || []).includes(v) : read(d, f) === v));
      return { docs: await Promise.all(Object.keys(docs[name] || {}).filter((id) => ok(docs[name][id])).slice(0, n).map((id) => ref(name, id).get())) };
    } });
  return { docs, collection: (name) => ({ ...query(name), doc: (id) => ref(name, id) }),
    async runTransaction(fn) { return fn({ get: (r) => r.get(), set: (r, v) => r.set(v), update: (r, p) => { Object.assign(docs[r.name][r.id], p); } }); } };
}
const optOutId = (e) => `h:${e}`;

function setup(db, { template = on, fail = () => false } = {}) {
  const sent = [];
  const deps = {
    compileEmailTemplate: (id, _s, vars, footer, opts) => ({ subject: `${vars.price_off} less`, html: `${vars.items_table}${footer}`, opts }), siteLink: (p) => `https://shop.test${p}`,
    escapeHtml: (s) => String(s).replace(/</g, '&lt;'), sign: () => '$', language: async () => 'en', unsubscribeUrl: (e) => `https://shop.test/stop?e=${e}`,
    sendEmail: async (m) => { if (fail(m)) throw new Error('down'); sent.push(m); },
  };
  const notificationSettings = { price_drop: template, sells: 'books' };
  const actions = priceDropActions({ db, optOutId, hitLimit: async () => true, LIMITS: {}, requireAdmin: async (req, res) => (req.admin ? true : (res.status(403).json({}), false)),
    loadNotificationSettings: async () => notificationSettings, provenReader: async (req) => req.who || '', footerAddress: (l) => l?.street || '', sendDeps: async () => deps });
  const call = async (name, body, req = { admin: true }) => { const out = {}; await actions[name]({ body, ...req }, { status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } }); return out; };
  return { sent, call, sweep: (now = NOW) => runPriceDrops({ ...deps, db, notificationSettings, optOutId, now }) };
}

test('the owner sees who would hear, presses, and each gets one email with the old and new price', async () => {
  const db = fakeDb(['ann@example.com', 'pat@example.com']);
  const { sent, call, sweep } = setup(db);
  expect((await call('priceDropPeople', { bookId: 'b1' })).body).toEqual({ on: true, people: 2, initials: ['A', 'P'], address: true, dropPercent: 10, everyDays: 30 });
  expect(sent).toHaveLength(0);
  expect((await call('tellPriceDrop', { bookId: 'b1', was: 24 })).body).toEqual({ people: 2 });
  expect(sent.map((m) => m.to)).toEqual(['ann@example.com', 'pat@example.com']);
  expect(sent[0]).toMatchObject({ subject: '$6 less', bulk: true, kind: 'price-drop' });
  for (const part of ['<s ', '$24.00', '$18.00', 'https://shop.test/books/low-tide', 'stop?e=ann']) expect(sent[0].html).toContain(part);
  expect(db.docs.priceDrops.b1).toMatchObject({ state: 'done', sent: 2, to: [] });
  // Nobody hears again inside the month, whatever is pressed.
  expect((await call('tellPriceDrop', { bookId: 'b1', was: 24 })).body).toEqual({ people: 0 });
  await sweep();
  expect(sent).toHaveLength(2);
});

test('only the owner can ask or send, and nothing goes while it is off or there is no postal address', async () => {
  const db = fakeDb();
  const { call, sent } = setup(db);
  expect((await call('priceDropPeople', { bookId: 'b1' }, {})).code).toBe(403);
  expect((await call('tellPriceDrop', { bookId: 'b1', was: 24 }, {})).code).toBe(403);
  const off = setup(db, { template: PRICE_DROP_TEMPLATE });
  expect((await off.call('priceDropPeople', { bookId: 'b1' })).body).toMatchObject({ on: false, people: 0 });
  expect((await off.call('tellPriceDrop', { bookId: 'b1', was: 24 })).code).toBe(409);
  db.docs.settings.website = {};
  expect((await call('priceDropPeople', { bookId: 'b1' })).body.address).toBe(false);
  expect((await call('tellPriceDrop', { bookId: 'b1', was: 24 })).code).toBe(409);
  expect(sent).toHaveLength(0);
});

test('left out: unsubscribed, never confirmed, bought it, told lately, or took it off their list', async () => {
  const all = ['ann@x.example', 'out@x.example', 'pending@x.example', 'bought@x.example', 'lately@x.example', 'gone@x.example'];
  const db = fakeDb(all);
  db.docs['marketing-optout']['h:out@x.example'] = {};
  db.docs.newsletter['pending@x.example'].status = 'pending';
  db.docs.orders.o1 = { customer: { email: 'bought@x.example' }, paymentStatus: 'paid', items: [{ id: 'b1' }] };
  db.docs.savedProducts['h:lately@x.example'].lastToldAt = ago(12);
  db.docs.savedProducts['h:gone@x.example'].items = ['b2'];
  const { call, sent } = setup(db);
  expect((await call('priceDropPeople', { bookId: 'b1' })).body.people).toBe(1);
  await call('tellPriceDrop', { bookId: 'b1', was: 24 });
  expect(sent.map((m) => m.to)).toEqual(['ann@x.example']);
});

test('the saving is measured from the lowest price of the last 30 days, and small drops are not sent', () => {
  expect(dropOf(book, 24, on, NOW)).toEqual({ was: 24, price: 18, off: 6 });
  expect(dropOf(book, 90, on, NOW)).toEqual({ was: 24, price: 18, off: 6 });
  expect(dropOf({ ...book, priceHistory: [{ price: 21, until: ago(5) }, { price: 9, until: ago(60) }] }, 24, on, NOW)).toEqual({ was: 21, price: 18, off: 3 });
  expect(dropOf({ ...book, priceHistory: [{ price: 18, until: ago(5) }] }, 24, on, NOW)).toBeNull();
  expect(dropOf({ ...book, isOnSale: false, retailPrice: 23 }, 24, on, NOW)).toBeNull();
  expect(dropOf(book, 24, { ...on, dropPercent: 30 }, NOW)).toBeNull();
  for (const bad of [undefined, 'x', 0, -4]) expect(dropOf(book, bad, on, NOW)).toBeNull();
});

test('a long list goes in parts, and stops when it sells out or the price goes back up', async () => {
  const people = Array.from({ length: FIRST_SENDS + 60 }, (_, i) => `p${i}@x.example`);
  for (const change of [null, { trackInventory: true, stockLevel: 0 }, { isOnSale: false }]) {
    const db = fakeDb(people);
    const { call, sweep, sent } = setup(db);
    expect((await call('tellPriceDrop', { bookId: 'b1', was: 24 })).body.people).toBe(people.length);
    expect(sent).toHaveLength(FIRST_SENDS);
    // Pressing again meanwhile starts nothing new.
    await call('tellPriceDrop', { bookId: 'b1', was: 24 });
    expect(sent).toHaveLength(FIRST_SENDS);
    if (change) Object.assign(db.docs.books.b1, change);
    await sweep(); await sweep();
    expect(new Set(sent.map((m) => m.to)).size).toBe(sent.length);
    expect(sent).toHaveLength(change ? FIRST_SENDS : people.length);
    expect(db.docs.priceDrops.b1.state).toBe(change ? 'stopped' : 'done');
  }
});

test('an email that fails is tried again a few times, and the person is free to hear next time', async () => {
  const db = fakeDb(['ann@example.com', 'pat@example.com']);
  const { call, sweep, sent } = setup(db, { fail: (m) => m.to.startsWith('ann') });
  await call('tellPriceDrop', { bookId: 'b1', was: 24 });
  for (let i = 0; i < MAX_TRIES; i++) await sweep();
  expect(sent.map((m) => m.to)).toEqual(['pat@example.com']);
  expect(db.docs.priceDrops.b1.state).toBe('done');
  expect(db.docs.savedProducts['h:ann@example.com'].lastToldAt).toBeNull();
});

test('a saved list is kept only for a subscriber who proved who they are', async () => {
  const db = fakeDb(['ann@example.com'], { savedProducts: {} });
  const { call } = setup(db);
  expect((await call('noteSaved', { ids: ['b1', 'b1', '../x', 5, 'b2'] }, { who: 'ann@example.com' })).body).toEqual({ on: true });
  expect(db.docs.savedProducts['h:ann@example.com'].items).toEqual(['b1', 'b2']);
  await call('noteSaved', { ids: [] }, { who: 'ann@example.com' });
  expect(db.docs.savedProducts['h:ann@example.com'].items).toEqual([]);
  for (const who of ['', 'stranger@example.com']) expect((await call('noteSaved', { ids: ['b1'] }, { who })).body).toEqual({ on: false });
  expect(Object.keys(db.docs.savedProducts)).toEqual(['h:ann@example.com']);
  expect(await noteSaved({ db, email: 'ann@example.com', ids: ['b1'], template: PRICE_DROP_TEMPLATE, optOutId })).toEqual({ on: false });
});

test('the test email shows a real product as if it had just come down', async () => {
  const options = { notificationSettings: { sells: 'books' }, siteLink: (p) => `https://shop.test${p}`, sign: () => '$', escapeHtml: String };
  expect(await sampleValues(fakeDb(), options)).toMatchObject({ item_title: 'Low Tide', price_off: '$5', item_price: '$18.00' });
  expect((await sampleValues(fakeDb([], { books: {} }), options)).items_table).toContain('$44.00');
});
