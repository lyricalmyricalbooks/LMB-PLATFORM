// A shared setting changed with no connection waits on the device and is merged, never sent whole over what others saved.
import { describe, expect, it } from 'vitest';
import { createSettingsOutbox, foldWaiting } from '../src/lib/settings-outbox.js';

const device = () => {
  const rows = new Map();
  return { rows, put: async (k, q) => (rows.set(k, structuredClone(q)), true), remove: async k => (rows.delete(k), true), readAll: async () => [...rows].map(([key, queue]) => ({ key, queue })) };
};
const j = JSON.stringify;
const cost = (id, desc) => ({ id, desc });

describe('settings waiting for a connection', () => {
  it('keeps the first copy the changes started from, and the newest change', async () => {
    const box = createSettingsOutbox(device(), { page: 'a' });
    await box.hold('taxCenter', 'start', 'one');
    await box.hold('taxCenter', 'one', 'two');
    expect(box.get('taxCenter')).toEqual({ base: 'start', data: 'two' });
    await box.drop('taxCenter');
    expect(box.keys()).toEqual([]);
  });

  it('is there after the app was closed, for that setting only', async () => {
    const store = device();
    await createSettingsOutbox(store, { page: 'yesterday' }).hold('taxCenter', 'b', 'd');
    const today = createSettingsOutbox(store, { page: 'today' });
    expect(await today.left('catalog')).toEqual([]);
    const left = await today.left('taxCenter');
    expect(left).toEqual([{ id: 'taxCenter|yesterday', base: 'b', data: 'd' }]);
    await today.forget(left.map(w => w.id));
    expect(store.rows.size).toBe(0);
  });

  it('leaves alone what another open tab is holding: that tab sends it', async () => {
    const store = device();
    const held = new Set();
    const locks = { request: async name => { held.add(name); }, query: async () => ({ held: [...held].map(name => ({ name })) }) };
    await createSettingsOutbox(store, { page: 'one', locks }).hold('catalog', 'b', 'd');
    const two = createSettingsOutbox(store, { page: 'two', locks });
    expect(await two.left('catalog')).toEqual([]);
    held.delete('settings-waiting|one'); // closed
    expect(await two.left('catalog')).toHaveLength(1);
  });

  it('is taken up again after the app was closed, even when the cloud never had that setting', async () => {
    const store = device();
    await createSettingsOutbox(store, { page: 'yesterday' }).hold('campaigns', null, j({ list: ['spring'] }));
    const today = createSettingsOutbox(store, { page: 'today' });
    expect(JSON.parse(await today.takeUp('campaigns', null))).toEqual({ list: ['spring'] });
    // Now this page's own to send, and kept once on the device.
    expect(today.keys()).toEqual(['campaigns']);
    expect([...store.rows.keys()]).toEqual(['campaigns|today']);
    // Should another device make the setting first, it is merged onto that and doesn't replace it.
    expect(today.get('campaigns').base).toBe('{}');
    // Nothing waiting: what the cloud has is what there is.
    expect(await today.takeUp('catalog', null)).toBe(null);
    expect(await today.takeUp('catalog', '{"a":1}')).toBe('{"a":1}');
    expect(today.keys()).toEqual(['campaigns']);
  });

  it('goes on top of what another device saved, keeping both', () => {
    const base = { businessExpenses: [cost(1, 'Rent')] };
    const cloud = { businessExpenses: [cost(2, 'Printing'), cost(1, 'Rent')] };
    const mine = { businessExpenses: [cost(3, 'Stamps'), cost(1, 'Rent')] };
    const out = JSON.parse(foldWaiting(j(cloud), [{ base: j(base), data: j(mine) }]));
    expect(out.businessExpenses.map(e => e.desc).sort()).toEqual(['Printing', 'Rent', 'Stamps']);
  });

  it('a list this device never read is only added to', () => {
    const out = JSON.parse(foldWaiting(j({ emails: ['a', 'b'] }), [{ base: null, data: j({ emails: ['c'] }) }], { deep: true }));
    expect(out.emails.sort()).toEqual(['a', 'b', 'c']);
  });

  it('leaves the cloud copy alone when a waiting change is unreadable', () => {
    expect(foldWaiting('{"a":1}', [{ base: null, data: '{' }])).toBe('{"a":1}');
  });
});
