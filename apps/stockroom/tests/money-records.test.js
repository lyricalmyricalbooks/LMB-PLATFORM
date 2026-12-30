// Sales the stockroom wrote down with the wrong money: another currency for several copies, a gift at a named fair,
// a mixed-currency cart and a restore from the Google Sheet. Each runs in the real app.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadApp, makeBook } from './helpers/load-app.js';
import { saveCurrentFair } from '../src/lib/fair-mode.js';
import { correctedPayment } from '../src/lib/money.js';
import { restoredSale } from '../src/lib/restored-sale.js';
import { summarizeRecurring } from '../src/lib/recurring.js';

let app, win, fetchBefore;
const $ = (id) => document.getElementById(id);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sheet = 'https://script.google.com/macros/s/AKfycbTESTTESTTEST/exec';

beforeAll(async () => {
  app = await loadApp({
    books: [
      makeBook({ id: 'harbour', currency: 'CA$', listPrice: 40 }),
      makeBook({ id: 'euro', title: 'Euro Book', currency: '€', listPrice: 30 }),
      makeBook({ id: 'aa', title: 'A Zine', currency: '€', listPrice: 4.5 }),
      makeBook({ id: 'bb', title: 'B Zine', currency: '€', listPrice: 8.5 }),
      makeBook({ id: 'tiers', title: 'Tier Book', currency: 'CA$', listPrice: 40, productionCost: 1000, profitTiers: [{ label: 'Pre Break-even', revenueUpTo: 1000, artistPct: 15 }, { label: 'Post Break-even', revenueUpTo: null, artistPct: 35 }] }),
    ],
    storage: { 'lm-sheets-url': sheet },
  });
  win = app.window;
  fetchBefore = globalThis.fetch;
}, 60000);
beforeEach(async () => { for (const id of ['harbour', 'euro', 'aa', 'bb']) await app.resetBook(id, {}); win.switchBook('harbour'); });
afterEach(() => { saveCurrentFair('', today()); globalThis.fetch = fetchBefore; });

describe('the register', () => {
  it('a gift at a named fair brings in nothing', async () => {
    saveCurrentFair('Fall Fair', today());
    win.posSetCurrency('CAD');
    win.posUpdateQty('harbour', 1);
    await win.fairCharge('Comp/Gift');
    await app.settle();
    const s = app.main.states.harbour;
    expect(s.hist[0]).toMatchObject({ gratuity: true, price: 0, qty: 1 });
    expect(s.hist[0].notes).toContain('Fall Fair');
    expect(s.revenue).toBe(0);
  });
  it('charges exactly what its rows add up to in another currency', async () => {
    win.posSetCurrency('CAD');
    win.posUpdateQty('aa', 1);
    win.posUpdateQty('bb', 1);
    $('pos-payment-method').value = 'Card';
    win.posCheckout();
    const charged = Number($('pos-confirm-total').textContent.replace(/[^0-9.]/g, ''));
    await win.posConfirmSale();
    await app.settle();
    const cents = ['aa', 'bb'].reduce((sum, id) => sum + Math.round(app.main.states[id].hist[0].payment.amount * 100), 0);
    expect(Math.round(charged * 100)).toBe(cents);
  });
});

describe('a sale typed in by hand', () => {
  it('counts every copy paid in another currency', async () => {
    win.switchBook('euro');
    $('m-qty').value = '3';
    $('m-chan').selectedIndex = 0;
    $('m-payment-type').value = [...$('m-payment-type').options].map((o) => o.value).find((v) => v && !/artist/i.test(v));
    $('m-price-cur').value = 'CAD';
    win.onManualCurrencyChange();
    await app.settle(10);
    $('m-price').value = '45';
    $('m-manual-rate').value = '0.6666666667';
    win.calcManualFxRate();
    await win.submitManual();
    await app.settle();
    expect(app.main.states.euro.hist[0].payment).toMatchObject({ currency: 'CAD', amount: 135 });
  });
});

describe('restoring from the Google Sheet', () => {
  const sheet = { num: 'M1', chan: 'Website', qty: 1, price: 40, notes: 'Paid', sheetsId: 'a', enteredBy: 'Publisher', payment: { currency: 'CAD', amount: 40, rate: 1 } };
  it('keeps what only this device knows', () => {
    const was = { ...sheet, taxPaid: 2, address: 'Kept', enteredBy: 'Artist', voided: true, payment: { currency: 'USD', amount: 29, rate: 1.38 } };
    const back = restoredSale(sheet, was);
    expect(back).toMatchObject({ taxPaid: 2, address: 'Kept', enteredBy: 'Artist', payment: { currency: 'USD', amount: 29 } });
    expect(back.voided).toBeUndefined();
    expect(restoredSale({ ...sheet, qty: 2 }, was).payment.amount).toBe(58);
    // Settled on another device since: the Sheet says so, and it is no longer waiting here.
    const held = { ...sheet, artistPending: true, directToArtist: true };
    for (const mark of ['[ARTIST TRANSFER RECEIVED]', '[ARTIST KEPT SHARE]', '[ARTIST KEPT ALL — PUBLISHER CUT FORGIVEN]', '[AUTHOR NET SETTLEMENT RECORDED]', '· Transfer received']) {
      expect(restoredSale({ ...sheet, notes: `Paid ${mark}` }, held)).toMatchObject({ artistPending: false, notes: `Paid ${mark}` });
    }
    expect(restoredSale(sheet, held).artistPending).toBe(true);
    // Already received here: the Sheet's older note doesn't put it back to waiting.
    const received = restoredSale({ ...sheet, notes: 'Cash [PENDING ARTIST TRANSFER]' }, { ...sheet, notes: 'Cash', directToArtist: true });
    expect(received).toMatchObject({ directToArtist: true, notes: 'Cash' });
    expect(received.artistPending).toBeUndefined();
  });
  it('reads the Sheet when it knows nothing', () => {
    expect(restoredSale(sheet, null)).toBe(sheet);
    expect(restoredSale({ ...sheet, chan: 'Gratuity', price: 0, notes: 'Review · author pile' }, null)).toMatchObject({ gratuity: true, gratSource: 'author', notes: 'Review' });
    expect(restoredSale({ ...sheet, chan: 'Book Fair', price: 0, notes: 'Comp/Gift · Fall Fair' }, null)).toMatchObject({ gratuity: true });
    expect(restoredSale({ ...sheet, notes: 'Cash [PENDING ARTIST TRANSFER]' }, null)).toMatchObject({ artistPending: true, directToArtist: true, notes: 'Cash' });
  });
  it('a corrected sale takes its payment along', () => {
    expect(correctedPayment({ qty: 3, price: 30, payment: { currency: 'CAD', amount: 135, rate: 2 / 3 } }, 2, 30).amount).toBe(90);
  });
  it('a gift stays a gift and money the artist holds stays waiting', async () => {
    const row = (id, num, chan, price, notes) => ({ _eventId: id, Date: '2026-09-01', Type: 'order', 'Event/Num': num, 'Store/Chan': chan, Qty: 1, Currency: 'CAD', 'Price/Rate': price, 'Total/Amount': price, 'CAD Equivalent': price, Status: 'OK', Notes: notes });
    const rows = [row('g1', 'GRAT-1', 'Gratuity', 0, 'author pile'), row('p1', 'MAN-1', 'In Person', 40, ' [PENDING ARTIST TRANSFER]'), row('n1', 'MAN-2', 'In Person', 40, '')];
    globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => ({ rows }), text: async () => JSON.stringify({ rows }) }));
    await win.restoreBookDataFromSheets();
    await win.confirmRestoreBookDataFromSheets();
    await app.settle();
    const s = app.main.states.harbour;
    const by = Object.fromEntries(s.hist.map((h) => [h.num, h]));
    expect(by['GRAT-1']).toMatchObject({ gratuity: true, gratSource: 'author' });
    expect(by['MAN-1']).toMatchObject({ artistPending: true, directToArtist: true });
    expect(s.artistTransfers).toEqual([expect.objectContaining({ num: 'MAN-1', total: 40, sheetsId: 'p1' })]);
    expect(by['MAN-2'].artistPending).toBeUndefined();
    expect(s.revenue).toBe(40);

    // Received on another device: a restore counts it here too and clears it from the waiting list.
    rows[1].Notes = '[ARTIST TRANSFER RECEIVED]';
    const fetchNow = globalThis.fetch;
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ rows }), text: async () => JSON.stringify({ rows }) });
    try {
      await win.restoreBookDataFromSheets();
      await win.confirmRestoreBookDataFromSheets();
      await app.settle();
    } finally { globalThis.fetch = fetchNow; }
    expect(app.main.states.harbour.artistTransfers).toEqual([]);
    expect(app.main.states.harbour.revenue).toBe(80);
  });
});

it('a price corrected to nothing and back brings the payment back', () => {
  const row = { qty: 2, price: 20, payment: { currency: 'CAD', amount: 40, rate: 1, convertedTotal: 40 } };
  const free = correctedPayment(row, 2, 0);
  expect(free).toMatchObject({ amount: 0, convertedTotal: 0 });
  expect(correctedPayment({ qty: 2, price: 0, payment: free }, 2, 20)).toEqual(row.payment);
});

describe('figures on the screens', () => {
  it('a yearly plan of 100.00 costs 100.00 a year', () => {
    const sum = summarizeRecurring([{ id: 'a', desc: 'Domain', amount: 100, frequency: 'annual', currency: 'CAD', startDate: '2025-03-01' }], {}, 'CAD', new Date('2026-09-10'));
    expect(sum).toMatchObject({ monthlyBase: 8.33, annualBase: 100 });
  });
  it('the stage after break-even has no ceiling', async () => {
    win.switchBook('tiers');
    await app.resetBook('tiers', { hist: Array.from({ length: 30 }, (_, i) => ({ num: `M${i}`, chan: 'Website', qty: 1, price: 40, date: '2026-09-01', sheetsId: `t${i}`, notes: '' })) });
    win.updateDash?.();
    await app.settle();
    const post = [...document.querySelectorAll('.ps-tier-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()).find((t) => t.includes('Post Break-even'));
    expect(post).toContain('No cap');
    expect(post).not.toContain('✓');
  });
});
