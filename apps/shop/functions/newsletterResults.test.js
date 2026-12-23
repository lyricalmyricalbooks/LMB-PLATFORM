// Marketing › Newsletter: sending later, and what people did with it (opened, clicked, bought).
import { describe, expect, it, vi } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { trackerFor, signedBy, goodsSold, salesOf, linkLabel, linksIn, refreshResults, newsletterReaderActions, readerHistory } = require('./newsletterResults.js');
const { newsletterEmail, runNewsletterIssues, newsletterAdminActions, sendAtOf, itemIdsOf } = require('./newsletterSend.js');

const NOW = Date.parse('2026-12-23T15:00:00Z');
const at = (days, hours = 0) => new Date(NOW + days * 86_400_000 + hours * 3_600_000).toISOString();
const optOutId = (e) => `hash-of-${e.replace(/\W/g, '-')}`;
const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** A small Firestore: nested paths, where, count, transactions. */
function fakeDb(seed = {}) {
  const store = new Map(Object.entries(seed).map(([k, v]) => [k, structuredClone(v)]));
  const reads = [];
  let made = 0;
  const snapOf = (path) => ({ id: path.split('/').pop(), ref: doc(path), exists: store.has(path), data: () => store.get(path) });
  const doc = (path) => ({
    path, id: path.split('/').pop(), collection: (n) => col(`${path}/${n}`),
    async get() { return snapOf(path); },
    async update(p) { Object.assign(store.get(path), p); },
    async create(v) { if (store.has(path)) throw new Error('exists'); store.set(path, v); },
    async delete() { store.delete(path); },
  });
  const passes = (row, [f, op, v]) => row[f] !== undefined
    && (op === '==' ? row[f] === v : op === 'in' ? v.includes(row[f]) : op === '>' ? row[f] > v : op === '>=' ? row[f] >= v : row[f] <= v);
  const col = (path, filters = [], n = 1e9) => {
    const list = () => [...store.keys()].filter((k) => k.startsWith(`${path}/`) && !k.slice(path.length + 1).includes('/') && filters.every((f) => passes(store.get(k), f))).slice(0, n);
    return {
      doc: (id) => doc(`${path}/${id ?? `new${++made}`}`),
      where: (...f) => col(path, [...filters, f], n), orderBy: () => col(path, filters, n), select: () => col(path, filters, n), limit: (m) => col(path, filters, m),
      count: () => ({ get: async () => ({ data: () => ({ count: list().length }) }) }),
      async get() { reads.push(path); const docs = list().map(snapOf); return { docs, empty: !docs.length }; },
    };
  };
  return {
    store, reads, collection: (n) => col(n), getAll: async (...refs) => refs.map((r) => snapOf(r.path)),
    runTransaction: async (fn) => fn({ get: (r) => r.get(), update: (r, p) => { Object.assign(store.get(r.path), p); }, create: (r, v) => { store.set(r.path, v); } }),
  };
}

const tracker = trackerFor({ secret: 'k', siteUrl: 'https://shop.example', openLink: (p) => `https://fn.example/open?${new URLSearchParams(p)}` });
const compileEmailTemplate = (id, settings, vars, extra) => ({
  subject: settings[id].subject,
  html: settings[id].body.replace('{{items_table}}', () => vars.items_table) + (vars.button_url ? `<a href="${vars.button_url}">${settings[id].buttonText}</a>` : '') + extra,
});
const ann = optOutId('ann@x.example');
const res = () => { const r = { code: 0, body: null, headers: {}, set(k, v) { r.headers[k] = v; }, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; }, send(b) { r.body = b; return r; } }; return r; };

describe('the email', () => {
  const draft = { subject: 'Three <new> books', body: 'Look at https://shop.example/page/fair. Or "https://else.example/a&b"', buttonText: 'Read', buttonUrl: 'https://shop.example/books/salt?x=1',
    items: [{ id: 'b1', title: 'Salt', url: 'https://shop.example/books/salt', photo: 'https://img.example/s.jpg' }] };
  const make = (track) => newsletterEmail(draft, { compileEmailTemplate, escapeHtml, unsubscribeUrl: 'https://shop.example/track?u', track }).html;

  it('shows the headline and the products, and signs only the shop\'s own links', () => {
    const html = make(tracker('n1', ann));
    expect(html).toContain('Three &lt;new&gt; books</h1>');
    expect(html).toContain('src="https://img.example/s.jpg"');
    const nl = [...html.matchAll(/nl=([^"&]+)/g)].map((m) => m[1].split('.'));
    expect(nl.map((n) => n[2])).toEqual(['p0', 'm0', 'b']);
    expect(nl.every(([h, sign]) => h === ann && signedBy('k', 'n1', h, sign))).toBe(true);
    expect(html).toContain('href="https://else.example/a&amp;b"');
    expect(html).not.toContain('ann@');
    expect(html).toContain('width="1"');
  });
  it('a test carries nothing that counts', () => {
    expect(make(null)).not.toMatch(/nl=|width="1"|utm_/);
  });
  it('leaves the full stop out of an address', () => {
    expect(linksIn('See https://a.example/x. And (https://b.example/y)')).toEqual(['https://a.example/x', 'https://b.example/y']);
  });
});

describe('opened and clicked', () => {
  const seed = () => fakeDb({ 'newsletterIssues/n1': { subject: 'Hi' }, [`newsletterIssues/n1/sent/${ann}`]: { at: at(-1) } });
  const actions = (db, allow = true) => newsletterReaderActions({ db, hitLimit: async () => allow, LIMITS: {}, secret: async () => 'k', now: () => NOW });
  const reader = (key) => new URL(tracker('n1', ann).url('https://shop.example/a', key)).searchParams.get('nl');

  it('notes a click once per link, and the first time it was opened', async () => {
    const db = seed(); const a = actions(db);
    await a.newsletterClick({ body: { issue: 'n1', reader: reader('b') } }, res());
    await a.newsletterClick({ body: { issue: 'n1', reader: reader('b') } }, res());
    await a.newsletterClick({ body: { issue: 'n1', reader: reader('p0') } }, res());
    expect(db.store.get(`newsletterIssues/n1/sent/${ann}`)).toMatchObject({ openedAt: at(0), firstClickAt: at(0), clickedAt: at(0), links: ['b', 'p0'] });
  });
  it('believes nothing unsigned, for another issue, or for someone it never went to', async () => {
    const db = seed(); const a = actions(db);
    const bo = optOutId('bo@x.example');
    const forged = [reader('b').replace(/\.[a-f0-9]{4}/, '.0000'), new URL(tracker('n2', ann).url('https://shop.example/', 'b')).searchParams.get('nl'),
      new URL(tracker('n1', bo).url('https://shop.example/', 'b')).searchParams.get('nl'), `${reader('b')}x`, '', '../..'];
    for (const r of forged) { const out = res(); await a.newsletterClick({ body: { issue: 'n1', reader: r } }, out); expect(out.code).toBe(200); }
    expect(db.store.get(`newsletterIssues/n1/sent/${ann}`)).toEqual({ at: at(-1) });
    expect(db.store.has(`newsletterIssues/n1/sent/${bo}`)).toBe(false);
  });
  it('the picture always answers, and counts an open', async () => {
    const db = seed(); const a = actions(db);
    const q = Object.fromEntries(new URL(tracker('n1', ann).pixel).searchParams);
    const out = res(); await a.newsletterOpen({ query: q }, out);
    expect(out.headers['Content-Type']).toBe('image/gif');
    expect(db.store.get(`newsletterIssues/n1/sent/${ann}`).openedAt).toBe(at(0));
    const bad = res(); await a.newsletterOpen({ query: { open: 'n1' } }, bad); expect(bad.code).toBe(200);
  });
});

describe('what it sold', () => {
  const order = (over = {}) => ({ id: 'o1', paymentStatus: 'paid', createdAt: at(2), paidAt: at(2), customer: { email: 'Ann@x.example' }, items: [{ itemId: 'b1', title: 'Salt', price: 20, quantity: 2 }], ...over });
  const readers = new Map([[ann, { firstClickAt: at(0), clickedAt: at(0) }]]);
  const run = (orders, more = {}) => salesOf({ issueId: 'n1', orders, readers, optOutId, laterClick: async () => false, ...more });

  it('counts a paid order within 7 days of the click, after discount and refund', async () => {
    expect(await run([order()])).toMatchObject({ bought: 1, sold: 40, items: [{ id: 'b1', quantity: 2, amount: 40 }] });
    expect((await run([order({ discount: 10, paymentStatus: 'partially_refunded', expectedAmountMinor: 3000, refundedAmountMinor: 1500 })])).sold).toBe(15);
    expect(goodsSold({ items: [] })).toEqual([]);
  });
  it('leaves out late, earlier, unpaid, refunded, test and other people\'s orders', async () => {
    const none = [order({ paidAt: at(8) }), order({ paidAt: at(-1) }), order({ paymentStatus: 'unpaid' }), order({ paymentStatus: 'refunded' }), order({ isTest: true }), order({ sandboxPayment: true }), order({ customer: { email: 'bo@x.example' } })];
    expect(await run(none)).toEqual({ bought: 0, sold: 0, items: [] });
  });
  it('the last newsletter clicked gets the sale', async () => {
    const from = (campaign) => JSON.stringify({ source: 'newsletter', campaign, firstSeenAt: at(1) });
    expect((await run([order({ acquisition: from('n2') })])).bought).toBe(0);
    expect((await run([order({ customer: { email: 'work@x.example' }, acquisition: from('n1') })])).bought).toBe(1);
    expect((await run([order()], { laterClick: async () => true })).bought).toBe(0);
  });
  it('works out one issue, keeps it, and reads no orders when nobody clicked', async () => {
    const issue = { subject: 'Hi', tracked: true, buttonText: 'Read', buttonUrl: 'x', items: [{ title: 'Salt' }], startedAt: at(-3), createdAt: at(-3), finishedAt: at(-3) };
    const db = fakeDb({
      'newsletterIssues/n1': issue, 'newsletterIssues/old': { subject: 'Old', startedAt: at(-90), createdAt: at(-90) }, 'newsletterIssues/quiet': { ...issue, createdAt: at(-2), startedAt: at(-2) },
      [`newsletterIssues/n1/sent/${ann}`]: { at: at(-3), openedAt: at(-3), firstClickAt: at(-3), clickedAt: at(-3), links: ['b', 'p0'] },
      'newsletterIssues/n1/sent/hash-of-bo': { at: at(-3), openedAt: at(-3) },
      'orders/o1': order({ createdAt: at(-1), paidAt: at(-1) }),
    });
    const out = await refreshResults({ db, optOutId, now: NOW });
    expect(Object.keys(out).sort()).toEqual(['n1', 'quiet']);
    expect(out.n1).toMatchObject({ opened: 2, clicked: 1, bought: 1, sold: 40, final: false });
    expect(out.n1.links.map((l) => l.label).sort()).toEqual(['Salt', '“Read”']);
    expect(db.reads.filter((r) => r === 'orders')).toHaveLength(1);
    db.reads.length = 0;
    await refreshResults({ db, id: 'n1', optOutId, now: NOW + 60_000 });
    expect(db.reads).not.toContain('orders');
    expect(linkLabel({ body: 'https://shop.example/page/fair-dates' }, 'm0')).toBe('Fair dates');
  });
  it('a person\'s copy names each newsletter that went to them', async () => {
    const db = fakeDb({ 'newsletterIssues/n1': { subject: 'Hi' }, 'newsletterIssues/n2': { subject: 'Yo' }, [`newsletterIssues/n1/sent/${ann}`]: { at: at(0) } });
    expect((await readerHistory(db, ann)).map((r) => r.subject)).toEqual(['Hi']);
  });
});

describe('sending it later', () => {
  const setup = (seed = {}) => {
    const db = fakeDb(seed);
    const { handleNewsletterAdmin } = newsletterAdminActions({ db, now: () => NOW, requireAdmin: async () => ({ email: 'o@x.example' }), countAudience: vi.fn(async () => 3), loadItems: async (ids) => ids.map((id) => ({ id, title: id, url: 'u', photo: 'p' })), escapeHtml, compileEmailTemplate });
    return { db, call: async (body) => { const r = res(); await handleNewsletterAdmin({ body: { subject: 'S', body: 'B', ...body } }, r); return r; } };
  };
  it('waits with its time, even while another is sending', async () => {
    const { db, call } = setup({ 'newsletterIssues/a': { status: 'sending' } });
    const r = await call({ op: 'send', sendAt: at(1), itemIds: ['b1', 'b1', 'b2', 'b3', 'b4'] });
    expect(r.body).toMatchObject({ ok: true, sendAt: at(1) });
    expect(db.store.get(`newsletterIssues/${r.body.id}`)).toMatchObject({ status: 'scheduled', sendAt: at(1), tracked: true, items: [{ id: 'b1' }, { id: 'b2' }, { id: 'b3' }] });
    expect((await call({ op: 'send' })).code).toBe(409);
  });
  it('refuses a time that has passed, or far off', async () => {
    const { call } = setup();
    for (const sendAt of [at(-1), 'soon', at(400)]) expect((await call({ op: 'send', sendAt })).code).toBe(400);
    expect(sendAtOf('', NOW)).toBe('');
    expect(itemIdsOf('x')).toEqual([]);
  });
  it('can be changed, sent now or stopped while it waits, and not once it has gone', async () => {
    const { db, call } = setup({ 'newsletterIssues/a': { status: 'scheduled', sendAt: at(1), createdAt: at(-1) } });
    await call({ op: 'send', id: 'a', subject: 'New', sendAt: at(2) });
    expect(db.store.get('newsletterIssues/a')).toMatchObject({ subject: 'New', status: 'scheduled', sendAt: at(2), createdAt: at(-1) });
    await call({ op: 'send', id: 'a' });
    expect(db.store.get('newsletterIssues/a').status).toBe('queued');
    expect((await call({ op: 'send', id: 'a', sendAt: at(3) })).code).toBe(409);
    expect((await call({ op: 'cancel', id: 'a' })).code).toBe(200);
  });
  it('the sweep starts it once its time has come, to whoever is on the list then', async () => {
    const issue = { subject: 'S', body: 'B', status: 'scheduled', sendAt: at(1), tracked: true, to: 'list', audience: 1, createdAt: at(-1), cursor: '' };
    const db = fakeDb({ 'newsletterIssues/a': issue });
    const sent = [];
    const sweep = (now) => runNewsletterIssues({ db, now: () => now, optOutId, escapeHtml, compileEmailTemplate, track: tracker, countAudience: async () => 2, optedOutIds: async () => new Set(),
      listSubscribers: async (after) => ['ann@x.example', 'bo@x.example'].filter((e) => e > after).map((email) => ({ id: email, data: { email, status: 'confirmed' } })),
      unsubscribeUrl: () => 'u', sendEmail: async (m) => { sent.push(m); } });
    await sweep(NOW);
    expect(sent).toHaveLength(0);
    await sweep(NOW + 86_400_000 + 60_000);
    expect(sent.map((m) => m.to)).toEqual(['ann@x.example', 'bo@x.example']);
    expect(sent[0].html).toContain(`r=${ann}`);
    expect(db.store.get('newsletterIssues/a')).toMatchObject({ status: 'sent', audience: 2, sent: 2 });
  });
});
