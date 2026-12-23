// Bring people back: only people who said yes to email, one hello after a first order, one note after a long quiet, ever.
import { expect, test } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { runBringBack, noteCameBack, bringBackActions, missedForecast, sampleValues, MAX_ATTEMPTS } = require('./bringBack.js');

const DAY = 86400000;
const NOW = Date.parse('2026-12-23T12:00:00Z');
const at = (ms) => new Date(ms).toISOString();
const ago = (days) => at(NOW - days * DAY);
const ANN = 'ann@example.com';
const optOutId = (e) => `h:${e}`;
const get = (o, path) => path.split('.').reduce((x, k) => x?.[k], o);
const order = (days, extra = {}) => ({ paymentStatus: 'paid', paidAt: ago(days), customer: { name: 'Ann Lee', email: ANN }, items: [{ id: 'b1', price: 20, quantity: 1 }], ...extra });
const book = (title, day, extra = {}) => ({ title, slug: title.toLowerCase(), status: 'published', retailPrice: 20, createdAt: ago(day), photos: [{ url: `https://x.example/${title}.jpg` }], ...extra });

function fakeDb(start = {}) {
  const docs = structuredClone({ returnEmails: {}, orders: {}, 'marketing-optout': {}, newsletter: { [ANN]: { email: ANN, status: 'confirmed' } },
    settings: { website: { location: { street: '1 Main St' } } },
    books: { b1: book('Odes', 200), b2: book('Mosses', 20), b3: book('Salt', 10), b4: book('Tram', 5), b5: book('Draft', 1, { status: 'draft' }) }, ...start });
  const ref = (name, id) => ({ name, id,
    async get() { const d = docs[name]?.[id]; return { id, exists: !!d, data: () => d && structuredClone(d) }; },
    async set(value, opts) { (docs[name] ||= {})[id] = opts?.merge ? { ...docs[name][id], ...value } : value; } });
  const query = (name, filters = [], sort = null, n = 1e9) => {
    const rows = () => Object.keys(docs[name] || {}).filter((id) => filters.every(([f, op, v]) => { const x = get(docs[name][id], f); return typeof x === typeof v && (op === '==' ? x === v : op === '<=' ? x <= v : op === '>=' ? x >= v : op === '>' ? x > v : x < v); }))
      .sort((a, b) => (sort ? (sort[1] === 'desc' ? -1 : 1) * String(get(docs[name][a], sort[0])).localeCompare(String(get(docs[name][b], sort[0]))) : 0)).slice(0, n);
    return { where: (f, op, v) => query(name, [...filters, [f, op, v]], sort, n), orderBy: (f, d) => query(name, filters, [f, d], n), limit: (m) => query(name, filters, sort, m), select: () => query(name, filters, sort, n),
      count: () => ({ get: async () => ({ data: () => ({ count: rows().length }) }) }), get: async () => ({ docs: await Promise.all(rows().map((id) => ref(name, id).get())) }) };
  };
  return { docs, collection: (name) => ({ ...query(name), doc: (id) => ref(name, id) }), getAll: (...refs) => Promise.all(refs.map((r) => r.get())),
    runTransaction: async (fn) => fn({ get: (r) => r.get(), set: (r, v, o) => { (docs[r.name] ||= {})[r.id] = o?.merge ? { ...docs[r.name][r.id], ...v } : v; } }) };
}
const both = { first_hello: { enabled: true, delayDays: 2 }, missed_you: { enabled: true, afterDays: 90 } };
const view = { siteLink: (p) => `https://shop.test${p}`, sign: () => 'CA$', escapeHtml: (s) => String(s).replace(/</g, '&lt;') };
async function run(db, { settings = both, now = NOW, fail = false } = {}) {
  const sent = [];
  const out = await runBringBack({ db, now, optOutId, notificationSettings: { sells: 'books', ...settings }, footerAddress: (l) => l?.street || '', language: async () => 'en', ...view,
    unsubscribeUrl: (e) => `https://shop.test/stop?e=${e}`, compileEmailTemplate: (id, _s, vars, footer, opts) => ({ subject: `${id}:${vars.customer_name}`, html: `${vars.button_url}${vars.items_table}${footer}`, opts }),
    sendEmail: async (m) => { if (fail) throw new Error('down'); sent.push(m); } });
  return { out, sent };
}
const mine = (db) => db.docs.returnEmails[`h:${ANN}`];

test('two days after a first order, one hello about what they bought, as bulk mail with a way out', async () => {
  const db = fakeDb({ orders: { o1: order(2.5) } });
  const { sent } = await run(db);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ to: ANN, subject: 'first_hello:Ann', bulk: true, kind: 'first-hello' });
  for (const part of ['https://shop.test/books/odes', 'Odes.jpg', 'stop?e=ann']) expect(sent[0].html).toContain(part);
  expect(sent[0].html).not.toContain('CA$'); // already paid for
  expect((await run(db)).sent).toHaveLength(0);
  // A second order later never earns another hello.
  db.docs.orders.o2 = order(-10);
  expect((await run(db, { now: NOW + 13 * DAY })).sent).toHaveLength(0);
});

test('no hello too soon, for a second order, for a refund, a test order, or long after', async () => {
  for (const orders of [
    { o1: order(1) }, { o1: order(2.5), old: order(400) }, { o1: order(2.5), next: order(1) }, { o1: order(2.5, { paymentStatus: 'refunded' }) },
    { o1: order(2.5, { isTest: true }) }, { o1: order(2.5, { sandboxPayment: true }) }, { o1: order(30) }, { o1: order(2.5, { paymentStatus: 'unpaid' }) },
  ]) expect((await run(fakeDb({ orders }))).sent, JSON.stringify(orders)).toHaveLength(0);
});

test('three months without an order: one note with the three newest products, then never again', async () => {
  const db = fakeDb({ orders: { o1: order(91) } });
  const { sent } = await run(db);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ subject: 'missed_you:Ann', kind: 'missed-you', bulk: true });
  for (const part of ['Tram', 'Salt', 'Mosses', 'CA$20.00']) expect(sent[0].html).toContain(part);
  for (const part of ['Odes', 'Draft']) expect(sent[0].html).not.toContain(part);
  db.docs.orders.o2 = order(0);
  expect((await run(db, { now: NOW + 91 * DAY })).sent).toHaveLength(0);
});

test('an order since then means they were not away', async () => {
  expect((await run(fakeDb({ orders: { o1: order(91), o2: order(30) } }))).sent).toHaveLength(0);
});

test('nobody who has not said yes, has not confirmed, or has opted out', async () => {
  for (const start of [{ newsletter: {} }, { newsletter: { [ANN]: { email: ANN, status: 'pending' } } }, { 'marketing-optout': { [`h:${ANN}`]: { at: ago(1) } } }]) {
    expect((await run(fakeDb({ orders: { o1: order(2.5), }, ...start }))).sent, JSON.stringify(start)).toHaveLength(0);
  }
});

test('off, or no postal address: nothing goes, and turning it on later still catches the last few days', async () => {
  const db = fakeDb({ orders: { o1: order(2.5) }, settings: { website: {} } });
  expect((await run(db, { settings: { first_hello: { enabled: false } } })).out.skipped).toBe('off');
  expect((await run(db)).out.skipped).toBe('no_address');
  db.docs.settings.website = { location: { street: '1 Main St' } };
  expect((await run(db)).sent).toHaveLength(1);
});

test('a send that fails is tried again from the same order, a few times at most', async () => {
  const db = fakeDb({ orders: { o1: order(2.5), o2: order(2.2, { customer: { name: 'Bo', email: 'bo@example.com' } }) }, newsletter: { [ANN]: { email: ANN }, 'bo@example.com': { email: 'bo@example.com' } } });
  expect((await run(db, { fail: true })).sent).toHaveLength(0);
  expect(mine(db).helloAt).toBeNull();
  expect((await run(db)).sent.map((m) => m.to)).toEqual([ANN, 'bo@example.com']);
  const stuck = fakeDb({ orders: { o1: order(2.5) } });
  for (let i = 0; i < MAX_ATTEMPTS; i += 1) await run(stuck, { fail: true });
  expect((await run(stuck)).sent).toHaveLength(0);
});

test('a quiet run reads no order twice', async () => {
  const db = fakeDb({ orders: { o1: order(2.5) } });
  expect((await run(db)).out.scanned).toBe(1);
  expect((await run(db)).out.scanned).toBe(0);
});

test('an order after the email counts as bought again, once, for the latest email', async () => {
  const db = fakeDb({ returnEmails: { [`h:${ANN}`]: { email: ANN, helloAt: ago(10) } } });
  const note = (extra) => noteCameBack({ db, email: 'Ann@Example.com', order: order(0, extra), optOutId, now: NOW });
  expect(await note({ sandboxPayment: true })).toBe(false);
  expect(await note()).toBe(true);
  expect(mine(db).helloBoughtAt).toBe(at(NOW));
  expect(await note()).toBe(false);
  expect(await noteCameBack({ db, email: 'new@example.com', order: order(0), optOutId, now: NOW })).toBe(false);
});

test('the figures are for the shop only, and count who the note reaches this month', async () => {
  const other = (email, days) => order(days, { customer: { email } });
  const db = fakeDb({ orders: { a: order(95), b: other('bo@example.com', 88), c: other('cy@example.com', 95), d: other('cy@example.com', 3), e: other('di@example.com', 95) }, newsletter: { [ANN]: {}, 'bo@example.com': {}, 'cy@example.com': {} } });
  expect(await missedForecast({ db, template: both.missed_you, optOutId, now: NOW })).toBe(2); // Di never said yes, Cy came back
  const res = () => ({ status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
  const refused = res();
  await bringBackActions({ db, requireAdmin: async (_q, r) => { r.status(403).json({}); return null; }, loadNotificationSettings: async () => both, optOutId }).bringBack({}, refused);
  expect(refused.code).toBe(403);
  db.docs.returnEmails = { x: { helloAt: ago(4), helloBoughtAt: ago(1) }, y: { helloAt: ago(3) } };
  const ok = res();
  await bringBackActions({ db, requireAdmin: async () => ({}), loadNotificationSettings: async () => both, optOutId }).bringBack({}, ok);
  expect(ok.body.hello).toEqual({ sent: 2, back: 1 });
});

test('a test email shows the shop\'s own products, or a made-up one in an empty shop', async () => {
  expect((await sampleValues(fakeDb(), 'missed_you', view)).items_table).toContain('Tram');
  expect((await sampleValues(fakeDb(), 'first_hello', view)).items_table).toContain('Tram');
  for (const id of ['first_hello', 'missed_you']) expect((await sampleValues(fakeDb({ books: {} }), id, view)).items_table).toContain('Visions of Toronto');
});
