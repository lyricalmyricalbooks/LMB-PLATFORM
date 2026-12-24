import { expect, test } from 'vitest';
import { createRequire } from 'module';
const { tryoutOf, countTryoutBuyer } = createRequire(import.meta.url)('./tryoutCount.js');

test('reads the look from the order, and nothing that is not one of the designer’s own ids', () => {
  expect(tryoutOf({ acquisition: { source: 'direct', tryout: 'abcdefgh12:A' } })).toEqual({ id: 'abcdefgh12', side: 'A' });
  for (const tryout of ['abcdefgh12:C', 'abc:A', '../orders/o1:A', 'abcdefgh12', '', 7]) expect(tryoutOf({ acquisition: { source: 'direct', tryout } })).toBeNull();
  expect(tryoutOf({})).toBeNull();
});
test('an order from outside a test writes nothing', async () => {
  expect(await countTryoutBuyer({ collection: () => { throw new Error('read'); } }, {}, n => n)).toBe(false);
});
