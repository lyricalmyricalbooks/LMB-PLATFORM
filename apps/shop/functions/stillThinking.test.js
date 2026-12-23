// "Still on your mind?": only subscribers we can name, once per product, and never when it would be unwelcome.
import { expect, test } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { runStillThinking, noteLook, stillThinkingActions, canBuy, priceOf, productCard, sampleValues, MAX_ATTEMPTS } = require('./stillThinking.js');
const { purposeToken, purposeTokenMatches } = require('./marketingOptOut.js');

const NOW = Date.parse('2026-12-23T12:00:00Z');
const HOUR = 3600000;
const DAY = 24 * HOUR;
const at = (ms) => new Date(ms).toISOString();
const ANN = 'ann@example.com';
const on = { enabled: true, delayHours: 24, everyDays: 7 };
const get = (o, path) => path.split('.').reduce((x, k) => x?.[k], o);

function fakeDb(start = {}) {
  const docs = structuredClone({ productLooks: {}, orders: {}, 'abandoned-carts': {}, 'marketing-optout': {}, newsletter: { [ANN]: { email: ANN, status: 'confirmed' } },
    settings: { website: { location: { street: '1 Main St' } } }, books: { b1: { title: 'Odes', slug: 'odes', status: 'published', retailPrice: 20, photos: [{ url: 'https://x.example/odes.jpg' }] } }, ...start });
  const ref = (name, id) => ({ name, id,
    async get() { const d = docs[name]?.[id]; return { id, exists: !!d, data: () => d && structuredClone(d), ref: ref(name, id) }; },
    async update(patch) { if (!docs[name][id]) throw new Error('gone'); Object.assign(docs[name][id], patch); },
    async set(value) { (docs[name] ||= {})[id] = value; },
    async delete() { delete docs[name][id]; } });
  const query = (name, filters = [], n = 1e9) => ({
    where: (f, op, v) => query(name, [...filters, [f, op, v]], n), orderBy: () => query(name, filters, n), limit: (m) => query(name, filters, m),
    async get() {
      const ok = (d) => filters.every(([f, op, v]) => { const x = get(d, f); return typeof x === typeof v && (op === '==' ? x === v : op === '<=' ? x <= v : x < v); });
      return { docs: await Promise.all(Object.keys(docs[name] || {}).filter((id) => ok(docs[name][id])).slice(0, n).map((id) => ref(name, id).get())) };
    } });
  const db = { docs, collection: (name) => ({ ...query(name), doc: (id) => ref(name, id) }),
    async runTransaction(fn) { return fn({ get: (r) => r.get(), set: (r, v) => { (docs[r.name] ||= {})[r.id] = v; }, update: (r, p) => Object.assign(docs[r.name][r.id], p) }); } };
  return db;
}
const optOutId = (e) => `h:${e}`;
const look = (db, extra = {}) => noteLook({ db, email: ANN, bookId: 'b1', template: on, optOutId, now: NOW, ...extra });
const mine = (db) => db.docs.productLooks[`h:${ANN}`];

async function run(db, { template = on, now = NOW + 25 * HOUR, fail = false, language = 'en' } = {}) {
  const sent = [];
  const out = await runStillThinking({ db, now, optOutId, notificationSettings: { still_thinking: template, sells: 'books' },
    footerAddress: (l) => l?.street || '', sign: () => 'CA$', language: async () => language, siteLink: (p) => `https://shop.test${p}`, escapeHtml: (s) => String(s).replace(/</g, '&lt;'),
    unsubscribeUrl: (e) => `https://shop.test/stop?e=${e}`, compileEmailTemplate: (id, _s, vars, footer, opts) => ({ subject: `${id}:${vars.item_title}`, html: `${vars.items_table}${footer}`, opts }),
    sendEmail: async (m) => { if (fail) throw new Error('down'); sent.push(m); } });
  return { out, sent };
}

test('a subscriber who looked and left gets one email about it, as bulk mail with a way out', async () => {
  const db = fakeDb();
  expect(await look(db)).toEqual({ on: true });
  expect((await run(db, { now: NOW + 23 * HOUR })).sent).toHaveLength(0);
  const { sent } = await run(db);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ to: ANN, subject: 'still_thinking:Odes', bulk: true, kind: 'still-thinking' });
  for (const part of ['https://shop.test/books/odes', 'odes.jpg', 'CA$20.00', 'stop?e=ann']) expect(sent[0].html).toContain(part);
  expect((await run(db, { now: NOW + 40 * DAY })).sent).toHaveLength(0);
});

test('off, not a subscriber, waiting to confirm, or unsubscribed: nothing is kept and the page is told to stop', async () => {
  for (const [db, extra] of [
    [fakeDb(), { template: { ...on, enabled: false } }], [fakeDb({ newsletter: {} }), {}], [fakeDb(), { email: '' }],
    [fakeDb({ newsletter: { [ANN]: { status: 'pending' } } }), {}], [fakeDb({ 'marketing-optout': { [`h:${ANN}`]: {} } }), {}],
  ]) {
    expect(await look(db, extra)).toEqual({ on: false });
    expect(mine(db)).toBeUndefined();
  }
});

test('only the latest product counts, never one already emailed, and none inside the gap', async () => {
  const db = fakeDb({ books: { b1: { title: 'Odes', status: 'published' }, b2: { title: 'Elegies', status: 'published' }, gone: { title: 'Gone', status: 'draft' } } });
  await look(db); await look(db, { bookId: 'b2', now: NOW + HOUR }); await look(db, { bookId: 'gone', now: NOW + HOUR }); await look(db, { bookId: '../x', now: NOW + HOUR });
  expect(mine(db).bookId).toBe('b2');
  expect((await run(db, { now: NOW + 26 * HOUR })).sent).toHaveLength(1);
  await look(db, { now: NOW + 3 * DAY });
  expect(mine(db).dueAt).toBeNull();
  await look(db, { bookId: 'b2', now: NOW + 10 * DAY });
  expect(mine(db).dueAt).toBeNull();
  await look(db, { now: NOW + 10 * DAY });
  expect(mine(db)).toMatchObject({ bookId: 'b1', sent: ['b2'] });
  expect((await run(db, { now: NOW + 11 * DAY + HOUR })).sent).toHaveLength(1);
});

test('stays quiet when they bought it, left a bag, unsubscribed since, it sold out, or it is a week late', async () => {
  const cases = [
    (d) => { d.orders.o1 = { paymentStatus: 'paid', customer: { email: ANN }, items: [{ id: 'b1' }] }; },
    (d) => { d['abandoned-carts'].c1 = { email: ANN, recovered: false, updatedAt: at(NOW + HOUR) }; },
    (d) => { d['marketing-optout'][`h:${ANN}`] = {}; },
    (d) => { delete d.newsletter[ANN]; },
    (d) => { Object.assign(d.books.b1, { trackInventory: true, stockLevel: 0 }); },
    (d) => { delete d.books.b1; },
  ];
  for (const change of cases) {
    const db = fakeDb();
    await look(db); change(db.docs);
    expect((await run(db)).sent, String(change)).toHaveLength(0);
    expect(mine(db).dueAt).toBeNull();
  }
  const late = fakeDb(); await look(late);
  expect((await run(late, { now: NOW + 9 * DAY })).sent).toHaveLength(0);
  // Having bought something else is no reason to stay quiet.
  const other = fakeDb({ orders: { o1: { paymentStatus: 'paid', customer: { email: ANN }, items: [{ id: 'b9' }] } } });
  await look(other);
  expect((await run(other)).sent).toHaveLength(1);
});

test('waits for a postal address, then goes', async () => {
  const db = fakeDb({ settings: { website: {} } });
  await look(db);
  expect((await run(db)).out).toMatchObject({ sent: 0, skipped: 'no_address' });
  db.docs.settings.website.location = { street: '1 Main St' };
  expect((await run(db)).sent).toHaveLength(1);
});

test('a failed send is tried again an hour later, a few times at most', async () => {
  const db = fakeDb(); await look(db);
  let now = NOW + 25 * HOUR;
  for (let i = 0; i < MAX_ATTEMPTS; i++) { expect((await run(db, { now, fail: true })).out.sent).toBe(0); now += 2 * HOUR; }
  expect(mine(db)).toMatchObject({ dueAt: null, attempts: MAX_ATTEMPTS, sent: [], lastSentAt: null });
});

test('looks older than a year are tidied away', async () => {
  const db = fakeDb({ productLooks: { old: { at: at(NOW - 400 * DAY), dueAt: null }, recent: { at: at(NOW - 40 * DAY), dueAt: null } } });
  await run(db);
  expect(Object.keys(db.docs.productLooks)).toEqual(['recent']);
});

test('the request believes a verified sign-in or the confirmed browser, never a typed address', async () => {
  const key = 'k'.repeat(32);
  const ask = async (body, who = null, template = on) => {
    const db = fakeDb();
    const { noteLook: handler } = stillThinkingActions({ db, hitLimit: async () => true, LIMITS: {}, loadNotificationSettings: async () => ({ still_thinking: template }), normEmail: (e) => String(e || '').trim().toLowerCase(),
      optOutId, purposeTokenMatches, readAdminSecret: async () => ({ unsubscribeKey: key }), whoIs: async () => who });
    let out; await handler({ body: { bookId: 'b1', ...body } }, { status: () => ({ json: (j) => { out = j; } }) });
    return [out.on, !!mine(db)];
  };
  expect(await ask({ email: ANN, token: purposeToken(ANN, key, 'still-thinking') })).toEqual([true, true]);
  expect(await ask({}, { email: ANN, email_verified: true })).toEqual([true, true]);
  expect(await ask({}, { email: ANN, email_verified: false })).toEqual([false, false]);
  expect(await ask({ email: ANN })).toEqual([false, false]);
  expect(await ask({ email: ANN, token: purposeToken(ANN, key, 'newsletter-confirm') })).toEqual([false, false]);
  expect(await ask({ email: ANN, token: purposeToken('sam@example.com', key, 'still-thinking') })).toEqual([false, false]);
  expect(await ask({}, { email: ANN, email_verified: true }, { ...on, enabled: false })).toEqual([false, false]);
});

test('what can be bought, the price shown, and an email drawn safely', async () => {
  expect(canBuy({ status: 'published', trackInventory: true, stockLevel: 0, variants: [{ id: 'a', stockLevel: 0 }, { id: 'b', stock: 2 }] })).toBe(true);
  expect(canBuy({ status: 'published', comingSoon: true })).toBe(false);
  expect(priceOf({ variants: [{ id: 'a', price: 30 }, { id: 'b', price: 20 }] })).toEqual({ price: 20, from: true });
  expect(priceOf({ retailPrice: 12 })).toEqual({ price: 12, from: false });
  expect(productCard({ title: 'A <b>', url: 'https://x', photo: '', price: '', escapeHtml: (s) => s.replace(/</g, '&lt;') })).not.toMatch(/<b>|<img|<span/);
  const sample = await sampleValues(fakeDb(), { siteLink: (p) => p, sign: () => 'CA$', escapeHtml: String });
  expect(sample).toMatchObject({ item_title: 'Odes', item_price: 'CA$20.00' });
  expect((await sampleValues(fakeDb({ books: {} }), { siteLink: (p) => p, sign: () => 'CA$', escapeHtml: String })).item_price).toBe('CA$35.00');
});
