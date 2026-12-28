// Receipts waiting to be filed: each real one reaches the books once, and a
// failed save, an unread price or a neighbour that looks alike never makes one vanish.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { loadApp, makeBook } from './helpers/load-app.js';

let app, win, TC;
const DAY = '2026-11-12';
const receipt = (over = {}) => ({
  ref: `receipt-email:${over.msgId || 'm1'}`, msgId: 'm1', vendor: 'Paper Mill', description: 'Paper', amount: 20, currency: 'CAD',
  category: 'Office Supplies', date: DAY, confidence: 0.95, include: true, _fromSweep: true, receipt: `https://example.com/${over.msgId || 'm1'}.pdf`, ...over,
});
const waiting = () => win.reviewableReceiptDrafts({ refresh: false }).drafts;
const load = async ({ expenses = [], drafts = [], base = 'CAD' } = {}) => {
  TC().recurring = [];
  TC().businessExpenses = expenses;
  TC().settings.baseCurrency = base;
  app.cloud.settings.taxCenter = JSON.parse(JSON.stringify(TC()));
  // Clear what an earlier test left in the list, then put these in it.
  for (const d of waiting()) await win.discardReviewedReceipt(d);
  localStorage.removeItem('lm-dismissed-email-receipts-v1');
  localStorage.setItem('lm-email-receipt-drafts', JSON.stringify(drafts));
  await app.settle();
};

let saveSettings;
beforeAll(async () => {
  app = await loadApp({ books: [makeBook({ id: 'hound', title: 'The Hound' })] });
  win = app.window;
  Object.assign(win, await import('../src/features/receipts.js').then(m => ({
    reviewableReceiptDrafts: m.reviewableReceiptDrafts, fileReviewedReceipts: m.fileReviewedReceipts, discardReviewedReceipt: m.discardReviewedReceipt,
    startEmailInboxWatcher: m.startEmailInboxWatcher,
  })));
  TC = () => app.main.TAX_CENTER;
  // The cloud hands out copies, never the object the app then edits.
  win._fbLoadSettings = async (key) => JSON.parse(JSON.stringify(app.cloud.settings[key] ?? null));
  win._fbSaveSettings = async (key, data) => { app.cloud.settings[key] = JSON.parse(JSON.stringify(data)); };
  saveSettings = win._fbSaveSettings;
}, 30000);
beforeEach(() => { win._fbSaveSettings = saveSettings; });

describe('one email holding several receipts', () => {
  it('keeps the others waiting when one is filed', async () => {
    await load({ drafts: [0, 1, 2].map(i => receipt({ ref: `receipt-email:m1:${i}`, amount: 20 + i, vendor: `Shop ${i}` })) });
    await win.fileReviewedReceipts([waiting()[0]]);
    expect(waiting().map(d => d.vendor)).toEqual(['Shop 1', 'Shop 2']);
  });

  it('files two purchases of the same amount from it as two', async () => {
    await load({ drafts: [0, 1].map(i => receipt({ ref: `receipt-email:m1:${i}`, vendor: 'City Taxi', description: `Ride ${i}`, amount: 14 })) });
    const counts = await win.fileReviewedReceipts(waiting());
    expect(counts.imported).toBe(2);
    expect(TC().businessExpenses.map(e => e.desc).sort()).toEqual(['Ride 0', 'Ride 1']);
  });
});

describe('two shops, same day, same price', () => {
  it('files both, and neither is called a duplicate', async () => {
    await load({ drafts: [receipt({ msgId: 'a', vendor: 'Paper Mill' }), receipt({ msgId: 'b', vendor: 'City Taxi' })] });
    const counts = await win.fileReviewedReceipts(waiting());
    expect(counts).toMatchObject({ imported: 2, skippedDup: 0 });
  });

  it('still files one purchase once when the same shop sends two emails about it', async () => {
    await load({ drafts: [receipt({ msgId: 'a' }), receipt({ msgId: 'b', vendor: 'Paper Mill Inc.' })] });
    expect(await win.fileReviewedReceipts(waiting())).toMatchObject({ imported: 1, skippedDup: 1 });
  });

  it('still recognises a cost typed in by hand', async () => {
    await load({ expenses: [{ id: 1, desc: 'printer paper', amount: 20, currency: 'CAD', date: DAY, cat: 'Office Supplies', receipt: 'https://example.com/x.pdf' }], drafts: [receipt({ msgId: 'a' })] });
    expect(await win.fileReviewedReceipts(waiting())).toMatchObject({ imported: 0, skippedDup: 1 });
  });
});

describe('a save that fails', () => {
  it('leaves the books and the waiting list as they were, so it can be tried again', async () => {
    await load({ drafts: [receipt({ msgId: 'a' })] });
    win._fbSaveSettings = async () => false; // how firebase.js reports a failed save
    expect((await win.fileReviewedReceipts(waiting())).saved).toBe(false);
    expect(TC().businessExpenses).toHaveLength(0);
    expect(waiting()).toHaveLength(1);
    win._fbSaveSettings = saveSettings;
    expect((await win.fileReviewedReceipts(waiting())).imported).toBe(1);
    expect(app.cloud.settings.taxCenter.businessExpenses).toHaveLength(1);
  });

  it('is not reported as filed in the review inbox', async () => {
    await load({ drafts: [receipt({ msgId: 'a' })] });
    win.openReviewInbox({ filter: 'receipt' });
    win._fbSaveSettings = async () => false; // how firebase.js reports a failed save
    document.querySelector('#ri-detail [data-ri-action="file"]').click();
    await app.settle(15);
    expect(app.toast()).not.toContain('Filed');
    expect(app.toast()).toContain('could not be saved');
    win.closeM('review-inbox');
  });
});

describe('receipts sent from the Gmail button', () => {
  const send = async (items) => {
    let push;
    const gone = [];
    win._fbWatchEmailInbox = (cb) => { push = cb; };
    win._fbDeleteInboxItem = async (id) => { gone.push(id); };
    win.startEmailInboxWatcher();
    push(items);
    await app.settle();
    return { gone, clear: () => push([]) };
  };

  it('files one with no readable price as needing an amount, instead of throwing it away', async () => {
    await load();
    const { gone, clear } = await send([{ _inboxId: 'i1', vendor: 'Paper Mill', date: DAY, currency: 'CAD' }]);
    const [draft] = win.reviewableReceiptDrafts().drafts;
    expect(draft).toMatchObject({ amountUnknown: true, include: false });
    await win.fileReviewedReceipts([draft]);
    clear();
    expect(TC().businessExpenses).toHaveLength(1);
    expect(TC().businessExpenses[0].amountUnknown).toBe(true);
    expect(gone).toEqual(['i1']);
  });

  it('reads a comma price, and takes the shop\'s own currency when none is named', async () => {
    await load({ base: 'USD' });
    const { clear } = await send([{ _inboxId: 'i2', vendor: 'Paper Mill', date: DAY, amount: '12,50' }]);
    expect(win.reviewableReceiptDrafts().drafts[0]).toMatchObject({ amount: 12.5, currency: 'USD', amountUnknown: false });
    clear();
  });
});

it('shows a receipt\'s own currency in the table, even one the list does not offer', async () => {
  await load({ drafts: [receipt({ msgId: 'a', currency: 'GBP' })] });
  win.openEmailReceiptImportModal({ review: true });
  await app.settle();
  expect(document.querySelector('[data-erd-field="currency"]').value).toBe('GBP');
  win.closeM('email-receipt-import-modal');
});
