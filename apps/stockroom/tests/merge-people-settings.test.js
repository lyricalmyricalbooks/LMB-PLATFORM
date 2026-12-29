// The unsubscribe list, mailing list, campaigns and open calls, saved from two devices.
import { describe, expect, it } from 'vitest';
import { DEEP_MERGED_SETTING_KEYS, mergeSettingDoc } from '../src/lib/merge-state.js';
import { customerSpendRough } from '../src/lib/customer-list.js';

const merge = (base, remote, local) => mergeSettingDoc(JSON.stringify(base), JSON.stringify(remote), local, { deep: true }).value;

describe('people settings from two devices', () => {
  it('covers all four', () => {
    expect([...DEEP_MERGED_SETTING_KEYS].sort()).toEqual(['campaigns', 'customerSuppress', 'mailingList', 'openCalls']);
  });

  it('keeps an unsubscribe made on each device, and a re-subscribe', () => {
    expect(merge({ emails: ['a', 'b'] }, { emails: ['a', 'b', 'c'] }, { emails: ['b', 'd'] })).toEqual({ emails: ['b', 'd', 'c'] });
  });

  it('a device that never read the list only adds to it', () => {
    expect(merge({}, { emails: ['a', 'b'] }, { emails: ['c'] })).toEqual({ emails: ['c', 'a', 'b'] });
    expect(merge({}, [{ id: '1' }], [{ id: '2' }])).toEqual([{ id: '2' }, { id: '1' }]);
  });

  it('keeps subscribers added on one device and removed on the other', () => {
    const base = { subs: { a: { email: 'a' }, b: { email: 'b' } }, autoAdd: false, removed: {} };
    const remote = { subs: { a: { email: 'a' }, b: { email: 'b' }, c: { email: 'c' } }, autoAdd: false, removed: {} };
    const local = { subs: { b: { email: 'b' } }, autoAdd: true, removed: { a: '2026-12-29' } };
    expect(merge(base, remote, local)).toEqual({ subs: { b: { email: 'b' }, c: { email: 'c' } }, autoAdd: true, removed: { a: '2026-12-29' } });
  });

  it('remembers who was emailed on both devices, inside one open call', () => {
    const person = (id, more = {}) => ({ id, email: `${id}@x.ca`, selectionSent: false, ...more });
    const call = (...contributors) => ({ activeProjectId: 'p', projects: { p: { id: 'p', title: 'T', contributors, outbox: [] } } });
    const out = merge(call(person('1'), person('2')), call(person('1', { selectionSent: true }), person('2'), person('3')), call(person('1', { notes: 'hi' }), person('2', { selectionSent: true })));
    expect(out.projects.p.contributors).toEqual([person('1', { selectionSent: true, notes: 'hi' }), person('2', { selectionSent: true }), person('3')]);
  });

  it('keeps this device’s version of the same thing changed twice, and says so', () => {
    const res = mergeSettingDoc('[{"id":"1","subject":"a"}]', '[{"id":"1","subject":"b"}]', [{ id: '1', subject: 'c' }], { deep: true });
    expect(res.value).toEqual([{ id: '1', subject: 'c' }]);
    expect(res.conflicts).toHaveLength(1);
  });
});

describe('big spenders', () => {
  it('count in the shop’s own currency', () => {
    expect(customerSpendRough({ USD: 40 })).toBe(54);
    expect(customerSpendRough({ USD: 40 }, 'USD')).toBe(40);
    expect(customerSpendRough({ CAD: 54 }, 'USD')).toBeCloseTo(40);
  });
});
