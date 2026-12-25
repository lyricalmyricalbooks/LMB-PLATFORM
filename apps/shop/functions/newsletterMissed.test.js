// The people a newsletter went to who never opened it.
import { expect, test } from 'vitest';
import { createRequire } from 'module';
const { missedBy, sentToOf } = createRequire(import.meta.url)('./newsletterMissed.js');

const db = (sent, reads) => ({
  collection: () => ({ doc: id => ({ collection: () => ({ doc: h => ({ key: `${id}/${h}` }) }) }) }),
  getAll: async (...refs) => { reads.push(refs.length); return refs.map(r => ({ exists: r.key in sent, data: () => sent[r.key] })); },
});

test('only people who got it and have not opened it, read a few hundred at a time', async () => {
  const reads = [];
  const sent = { 'n1/h:ann': { at: 'x' }, 'n1/h:bo': { at: 'x', openedAt: 'y' }, 'n2/h:cy': { at: 'x' }, 'n1/h:p650': { at: 'x' } };
  const found = await missedBy({ db: db(sent, reads), optOutId: e => `h:${e}` }, 'n1', ['ann', 'ann', 'bo', 'cy', '', ...Array.from({ length: 700 }, (_, i) => `p${i}`)]);
  expect([...found]).toEqual(['ann', 'p650']);
  expect(reads).toEqual([300, 300, 103]);
});

test('a second try walks the people the first one was walked by, however many times over', () => {
  expect(sentToOf({ to: 'buyers' })).toEqual({ to: 'buyers', group: null });
  expect(sentToOf({ to: 'group', group: { id: 'g1' } })).toEqual({ to: 'list', group: null });
  expect(sentToOf({})).toEqual({ to: 'list', group: null });
  const launch = sentToOf({ to: 'launch', group: { id: 'mug', name: 'Mug', extra: 1 } });
  expect(launch).toEqual({ to: 'launch', group: { id: 'mug', name: 'Mug' } });
  expect(sentToOf({ to: 'unopened', group: { id: 'n1', of: launch } })).toEqual(launch);
});
