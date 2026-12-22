import { describe, expect, it } from 'vitest';
import { agentProducts } from './agentProducts.mjs';

const now = new Date('2026-12-22T12:00:00Z');
const one = book => agentProducts([{ id: 'a', title: 'A', status: 'published', ...book }], { now })[0];

describe('agent products', () => {
  it('lists a product sold in editions from its cheapest edition that is made', () => {
    const p = one({ retailPrice: 0, variants: [{ id: 's', price: 25 }, { id: 'l', price: 30 }, { id: 'x', price: 5, notMade: true }] });
    expect([p.price, p.retailPrice]).toEqual([25, 25]);
  });

  it('never calls a Coming soon product available before its launch', () => {
    expect(one({ retailPrice: 10, comingSoon: true }).inStock).toBe(false);
    expect(one({ retailPrice: 10, comingSoon: true, launchAt: '2027-01-01T00:00:00Z' }).inStock).toBe(false);
    expect(one({ retailPrice: 10, comingSoon: true, launchAt: '2026-12-01T00:00:00Z' }).inStock).toBe(true);
  });

  it('leaves out example products, which are never sold', () => {
    expect(agentProducts([{ id: 'e', title: 'Example', status: 'published', isExample: true }], { now })).toEqual([]);
  });
});
