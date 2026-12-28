// Plan 7.17: the bookkeeper's read-only tax centre. The copy they read carries the expenses and nothing else
// (settings/taxCenter also holds AI keys), and their screen offers no way to change anything.
import { describe, it, expect } from 'vitest';
import { baseAmountOf, bookkeeperCopyKey, bookkeeperTaxCopy, copyYears, isBookkeeperPass, yearCsv, yearSummary } from '../src/lib/bookkeeper-copy.js';
import { bookkeeperViewHtml } from '../src/features/bookkeeper-view.js';

const TAX_CENTER = {
  settings: { baseCurrency: 'CAD', geminiKey: 'secret-gemini', claudeKey: 'secret-claude', rates: { USD_CAD: 1.37, EUR_CAD: 'odd' } },
  recurring: [{ id: 'r1', desc: 'Web host', amount: 12 }],
  businessExpenses: [
    { id: 1, date: '2026-02-03', desc: 'Paper', vendor: 'Mill', cat: 'Printing', currency: 'CAD', amount: 120, baseAmount: 120, receipt: 'receipts/x.pdf', sourceSnippet: 'Dear publisher…', emailMsgId: 'm1' },
    { id: 2, date: '2026-03-09', desc: 'Fair table', cat: 'Fairs', currency: 'USD', amount: 50, baseAmount: 68.5, trip: 'Fair 2026' },
    { id: 3, date: '2026-04-01', desc: 'Ink, rate pending', cat: 'Printing', currency: 'EUR', amount: 20, fxMissing: true },
    { id: 4, date: '2025-11-20', desc: 'Stamps', cat: 'Postage', currency: 'CAD', amount: 9.25 },
    { id: 5, date: '2026-05-01', desc: 'Unknown amount', cat: 'Other', currency: 'CAD', amount: 0, amountUnknown: true },
  ],
};

describe("the bookkeeper's copy", () => {
  const copy = bookkeeperTaxCopy(TAX_CENTER, '2026-05-02T00:00:00.000Z');

  it('carries no key, email or recurring setup: the expense fields with their receipt links, and the saved rates', () => {
    const text = JSON.stringify(copy);
    for (const secret of ['secret-gemini', 'secret-claude', 'Dear publisher', 'm1', 'Web host', 'odd']) expect(text).not.toContain(secret);
    expect(copy.businessExpenses[0]).toEqual({ id: 1, date: '2026-02-03', desc: 'Paper', vendor: 'Mill', cat: 'Printing', currency: 'CAD', amount: 120, baseAmount: 120, receipt: 'receipts/x.pdf' });
    expect(copy.rates).toEqual({ USD_CAD: 1.37 });
    expect(copy.baseCurrency).toBe('CAD');
  });

  it('carries the drives without their addresses, the car and the tax pot, so profit matches the owner\'s', () => {
    const more = bookkeeperTaxCopy({ ...TAX_CENTER, mileage: { unit: 'km', method: 'share' }, carYears: { 2026: { total: 1000, unit: 'km', costs: 500 } }, taxPot: { percent: 22 },
      drives: [{ id: 'd1', date: '2026-03-01', from: '12 Home Street', to: 'Fair hall', purpose: 'Fair', distance: 10, unit: 'km', roundTrip: true }, { id: 'd2', date: '2026-03-02', distance: 5, voided: true }] });
    expect(more.drives).toEqual([{ id: 'd1', date: '2026-03-01', purpose: 'Fair', distance: 10, unit: 'km', roundTrip: true }]);
    const made = bookkeeperTaxCopy({ ...TAX_CENTER, makers: { ana: { name: 'Ana', kind: 'royalty', email: 'ana@shop.test', address: '5 Elm Street', away: false } } });
    expect(made.makers).toEqual({ ana: { name: 'Ana', kind: 'royalty', away: false } });
    expect(more.taxPot).toEqual({ percent: 22 });
    expect(JSON.stringify(more)).not.toContain('Home Street');
    const closed = bookkeeperTaxCopy({ ...TAX_CENTER, closedMonths: [{ id: '2026-03', at: '2026-04-02T10:00:00.000Z', in: 10, out: 4, note: 'x' }] });
    const tax = { incomeTax: { runs: 'me' }, stockCounts: { 2026: { at: '2026-12-31', value: 90, items: { mug: 4 } } }, salesTaxReturns: { 'ca-cra:2026-Q3': { filedAt: '2026-10-28', netCents: 100 } } };
    expect(bookkeeperTaxCopy({ ...TAX_CENTER, ...tax })).toMatchObject(tax);
    expect(closed.closedMonths).toStrictEqual([{ id: '2026-03', at: '2026-04-02T10:00:00.000Z', in: 10, out: 4 }]);
  });

  it('only changes when what the bookkeeper sees changes', () => {
    const later = bookkeeperTaxCopy({ ...TAX_CENTER, settings: { ...TAX_CENTER.settings, geminiKey: 'new' } }, '2026-06-01T00:00:00.000Z');
    expect(bookkeeperCopyKey(later)).toBe(bookkeeperCopyKey(copy));
  });

  it('sums a year by category in the base currency, and says what is still waiting for a rate', () => {
    expect(copyYears(copy)).toEqual(['2026', '2025']);
    const year = yearSummary(copy, '2026');
    expect(year.total).toBe(188.5);
    expect(year.categories).toEqual([{ cat: 'Printing', total: 120 }, { cat: 'Fairs', total: 68.5 }, { cat: 'Other', total: 0 }]);
    expect(year.unconverted).toBe(1);
    expect(baseAmountOf({ currency: 'CAD', amount: 9.25 })).toBe(9.25);
  });

  it('values each cost as the owner\'s own ledger does: the saved rate, and amounts stored as text', async () => {
    const { buildTaxLedger } = await import('../src/lib/tax-ledger.js');
    const settings = { baseCurrency: 'CAD', rates: { USD_CAD: 1.37 } };
    const taxCenter = { settings, businessExpenses: [
      { id: 1, date: '2026-02-01', desc: 'Old US cost', cat: 'Other', currency: 'USD', amount: 100 },
      { id: 2, date: '2026-02-02', desc: 'Imported', cat: 'Other', currency: 'CAD', amount: 20, baseAmount: '20' },
      { id: 3, date: '2026-02-03', desc: 'Refund on paper', cat: 'Other', currency: 'CAD', amount: -5.005, baseAmount: -5.005 },
    ] };
    const owner = buildTaxLedger({ books: {}, states: {}, taxCenter, fxRateCache: settings.rates }, '2026').totalOperatingExpenses;
    const year = yearSummary(bookkeeperTaxCopy(taxCenter), '2026');
    expect(year.total).toBe(owner);
    expect(year.unconverted).toBe(0);
    expect(yearCsv(bookkeeperTaxCopy(taxCenter), '2026')).toContain('"Old US cost","","Other","","137.00","100.00","USD"');
  });

  it('downloads the year as a spreadsheet', () => {
    const lines = yearCsv(copy, '2026').split('\n');
    expect(lines[0]).toBe('"Date","Description","Vendor","Category","Trip","Amount (CAD)","Amount as charged","Currency as charged"');
    expect(lines).toContain('"2026-03-09","Fair table","","Fairs","Fair 2026","68.50","50.00","USD"');
    expect(lines).toContain('"2026-05-01","Unknown amount","","Other","","","","CAD"');
    expect(lines).toHaveLength(5);
  });
});

describe("the bookkeeper's sign-in and screen", () => {
  it('needs a verified pass with the bookkeeper role', () => {
    expect(isBookkeeperPass({ emailVerified: true }, { role: 'bookkeeper' })).toBe(true);
    expect(isBookkeeperPass({ emailVerified: false }, { role: 'bookkeeper' })).toBe(false);
    expect(isBookkeeperPass({ emailVerified: true }, { role: 'author' })).toBe(false);
    expect(isBookkeeperPass(null, { role: 'bookkeeper' })).toBe(false);
  });

  it('shows the year, offers only a download and sign out, and escapes what it shows', () => {
    const copy = bookkeeperTaxCopy({ ...TAX_CENTER, businessExpenses: [...TAX_CENTER.businessExpenses, { id: 9, date: '2026-01-02', desc: '<img src=x onerror=alert(1)>', cat: 'Other', currency: 'CAD', amount: 1 }] });
    const html = bookkeeperViewHtml(copy, '2026', 'kit@press.test');
    expect(html).toContain('Download 2026 expenses (CSV)');
    expect(html).not.toContain('<img src=x');
    const actions = [...html.matchAll(/data-(?:action|on-change)="([^"]+)"/g)].map(m => m[1]).sort();
    expect(actions).toEqual(['bookkeeper.download', 'bookkeeper.signOut', 'bookkeeper.year']);
    expect(html).not.toMatch(/onclick=/);
  });

  it('says plainly when the press has not saved a copy yet', () => {
    expect(bookkeeperViewHtml(null, '', 'kit@press.test')).toContain('Nothing to show yet');
  });
});
