// Who is in a saved group, worked out on the server from the same rules as the Customers page.
import { expect, test } from 'vitest';
import { createRequire } from 'module';
const { newsletterGroups, inPersonBuyers, keptGroup } = createRequire(import.meta.url)('./newsletterGroups.js');

const NOW = Date.parse('2026-12-24T12:00:00Z');
const optOutId = e => `h:${e}`;
const order = (email, total, createdAt, extra) => ({ customer: { email, name: email.split('@')[0] }, shippingAddress: { country: 'Canada' }, paymentStatus: 'paid', total, createdAt, ...extra });
const group = extra => ({ id: 'g', name: 'G', seg: 'all', q: '', consent: 'all', tag: '', country: '', sort: 'recent', ...extra });

function shop({ orders = [], notes = {}, bookings = [], groups = [], inPersonSales } = {}) {
  const read = [];
  const data = { orders: orders.map((d, i) => [`o${i}`, d]), customerNotes: Object.entries(notes), bookings: bookings.map((d, i) => [`b${i}`, d]) };
  const db = { collection(name) {
    const q = { select: () => q, where: () => q, orderBy: () => q, limit: () => q, doc: () => ({ get: async () => ({ exists: !!groups.length, data: () => ({ data: JSON.stringify(groups) }) }) }),
      get: async () => { read.push(name); return { docs: data[name].map(([id, d]) => ({ id, data: () => d })) }; } };
    return q;
  } };
  return { read, api: newsletterGroups({ db, optOutId, currency: () => 'CAD', now: () => NOW, inPersonSales: inPersonSales && (async () => { read.push('stockroom'); return inPersonSales; }) }) };
}
const on = (...emails) => ({ mayReach: e => emails.includes(e), optedOut: new Set() });

test('only the people in the group who said yes to email are reached; the rest are counted', async () => {
  const { api } = shop({ orders: [
    order('ann@x.example', 40, '2026-12-01T00:00:00Z'), order('Ann@x.example', 40, { toMillis: () => NOW - 1e9 }),
    order('ben@x.example', 40, '2026-12-01T00:00:00Z'), order('ben@x.example', 40, '2026-12-02T00:00:00Z'),
    order('cy@x.example', 40, '2026-12-01T00:00:00Z'),
  ] });
  const [g] = await api.membersOf([group({ seg: 'returning' })], on('ann@x.example', 'cy@x.example'));
  expect([...g.emails]).toEqual(['ann@x.example']);
  expect(g.leftOut).toBe(1);
});

test('a tag is read from the notes, and someone who unsubscribed is never reached', async () => {
  const { api } = shop({ orders: [order('ann@x.example', 1, '2026-12-01T00:00:00Z'), order('ben@x.example', 1, '2026-12-01T00:00:00Z')],
    notes: { 'h:ann@x.example': { tags: ['trade'] }, 'h:ben@x.example': { tags: ['trade'] } } });
  const [g] = await api.membersOf([group({ tag: 'trade' })], { mayReach: e => e === 'ann@x.example', optedOut: new Set(['h:ben@x.example']) });
  expect([...g.emails]).toEqual(['ann@x.example']);
  const [out] = await api.membersOf([group({ consent: 'opted-out' })], { mayReach: () => false, optedOut: new Set(['h:ben@x.example']) });
  expect([out.emails.size, out.leftOut]).toEqual([0, 1]);
});

test('bookings and the stockroom are read only when a group can hold those people', async () => {
  const sales = [{ currency: 'CAD', hist: [{ email: 'fair@x.example', customer: 'Fay', date: '2026-12-01', chan: 'Fair' }] }];
  const plain = shop({ inPersonSales: sales });
  await plain.api.membersOf([group({ seg: 'vip' })], on());
  expect(plain.read.sort()).toEqual(['customerNotes', 'orders']);
  const fair = shop({ inPersonSales: sales });
  const [g] = await fair.api.membersOf([group({ seg: 'in-person' })], on('fair@x.example'));
  expect([...g.emails]).toEqual(['fair@x.example']);
});

test('in-person buyers leave out voided sales and gratuities, and keep the fullest name', () => {
  const people = inPersonBuyers([{ currency: 'CAD', hist: [
    { email: 'a@x.example', customer: 'Ann', date: '2026-12-01' }, { shipEmail: 'A@x.example', shipName: 'Ann Lee', date: '2026-12-02' },
    { email: 'b@x.example', voided: true }, { email: 'c@x.example', gratuity: true }, { customer: 'No email' },
  ] }]);
  expect(people).toHaveLength(1);
  expect(people[0]).toMatchObject({ name: 'Ann Lee', lines: [{ date: '2026-12-01' }, { date: '2026-12-02' }] });
});

test('a newsletter keeps a clean copy of the group', () => {
  expect(keptGroup(null)).toBeNull();
  expect(keptGroup({ id: 'g', name: 'G', seg: 'nonsense', extra: 1 })).not.toHaveProperty('extra');
});
