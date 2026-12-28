// The expense forms: one press is one expense, in the book it was typed for,
// at the receipt's own rate, and nothing typed is thrown away on a failure.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { loadApp, makeBook } from './helpers/load-app.js';

let app, win, receipts;
const A = 'harbour', B = 'orchard', C = 'pound';
const $ = id => document.getElementById(id);
const pause = () => { let go; const wait = new Promise(r => { go = r; }); return { wait, go }; };
const expenses = id => app.main.states[id].expenses;

function type({ desc = 'Paper', amount = '20', cur = 'CAD', date = '2026-03-02' } = {}) {
  $('exp-desc').value = desc; $('exp-amount').value = amount; $('exp-date').value = date;
  if (![...$('exp-cur').options].some(o => o.value === cur)) $('exp-cur').add(new win.Option(cur, cur));
  $('exp-cur').value = cur;
}

beforeAll(async () => {
  app = await loadApp({ books: [makeBook({ id: A }), makeBook({ id: B, title: 'Orchard' }), makeBook({ id: C, title: 'Pound', currency: '€' })] });
  win = app.window;
  receipts = await import('../src/features/receipts.js');
  // jsdom has neither a settable FileList nor DataTransfer; browsers have both.
  globalThis.DataTransfer = win.DataTransfer = class { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } };
}, 30000);
beforeEach(async () => {
  await app.resetBook(A, {}); await app.resetBook(B, {}); await app.resetBook(C, {});
  win.switchBook(A);
  await app.settle();
  win._fbUploadReceipt = async (_f, path) => `https://firebasestorage.googleapis.com/v0/b/x/o/${encodeURIComponent(path)}?alt=media`;
  Object.assign(app.main._fxRateCache, { USD_CAD: 1.5, 'USD_CAD@2026-03-02': 1.333 });
  win.expFileClear();
});

function attach(name = 'r.jpg') {
  Object.defineProperty($('exp-file'), 'files', { configurable: true, writable: true, value: [new win.File([name], name, { type: 'image/jpeg' })] });
  win.expFileChosen();
}

describe('the single expense form', () => {
  it('logs one expense for a double press', async () => {
    type();
    await Promise.all([win.submitExpense(), win.submitExpense()]);
    await app.settle();
    expect(expenses(A)).toHaveLength(1);
  });

  it('logs to the book it was typed for, when the owner opens another while the receipt uploads', async () => {
    const hold = pause();
    win._fbUploadReceipt = async () => { await hold.wait; return 'https://firebasestorage.googleapis.com/v0/b/x/o/r.jpg'; };
    type(); attach();
    const done = win.submitExpense();
    await app.settle();
    win.switchBook(B);
    hold.go();
    await done; await app.settle();
    expect(expenses(B)).toHaveLength(0);
    expect(expenses(A)).toHaveLength(1);
    expect(app.cloud.lastSave(A).state.expenses).toHaveLength(1);
  });

  it('converts at the rate of the receipt\'s own day, to the cent', async () => {
    type({ amount: '10.01', cur: 'USD' });
    await win.onExpenseCurrencyChange();
    await win.submitExpense();
    expect(expenses(A)[0]).toMatchObject({ amount: 13.34, currency: 'CAD', fxRate: 1.333, origAmount: 10.01 });
  });

  it('asks before logging the same foreign expense twice, and survives an old row with no description', async () => {
    await app.resetBook(A, { expenses: [{ id: 5, amount: 1, currency: 'CAD', date: '2026-03-02' }] });
    type({ cur: 'USD' });
    await win.submitExpense();
    type({ cur: 'USD' });
    const again = win.submitExpense();
    await app.answerConfirm(false);
    await again;
    expect(expenses(A)).toHaveLength(2);
  });

  it('does not take the same figure in another currency for a copy', async () => {
    type({ cur: 'CAD' }); await win.submitExpense();
    type({ cur: 'USD' });
    const done = win.submitExpense().then(() => 'logged');
    expect(await Promise.race([done, app.settle(20).then(() => 'asked')])).toBe('logged');
  });
});

it('keeps what an artist typed and attached when it could not be sent', async () => {
  const unlocked = sessionStorage.getItem('lm-unlocked') || '';
  sessionStorage.setItem('lm-unlocked', `author:${A}`); win.IS_PUBLISHER = false;
  try {
    win._fbSubmitActivity = async () => { throw new Error('offline'); };
    type({ desc: 'Train to the fair' }); attach();
    await win.submitExpense();
    expect(app.toast()).toContain('Could not submit');
    expect($('exp-desc').value).toBe('Train to the fair');
    expect($('exp-amount').value).toBe('20');
    expect(document.querySelectorAll('#exp-file-list .dz-file')).toHaveLength(1);
  } finally { sessionStorage.setItem('lm-unlocked', unlocked); win.IS_PUBLISHER = true; }
});

describe('many receipts at once', () => {
  const fill = (row) => {
    const tr = [...document.querySelectorAll('[data-bx-row]')].pop();
    for (const [field, value] of Object.entries(row)) {
      const el = tr.querySelector(`[data-bx-field="${field}"]`);
      el.value = value;
      el.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
  };
  const stage = async (dest, rows) => {
    win.openBatchExpenseModal(dest);
    for (const row of rows) { win.batchExpenseAddBlankRow(); fill(row); }
  };

  it('keeps what another device just added, and the batch, when both land together', async () => {
    const hold = pause();
    win._fbUploadReceipt = async () => { await hold.wait; return 'https://example.com/r.jpg'; };
    win.openBatchExpenseModal('project');
    Object.defineProperty($('bx-files'), 'files', { configurable: true, writable: true, value: [new win.File(['a'], 'r.jpg', { type: 'image/jpeg' })] });
    win.batchExpenseFilesChosen();
    fill({ description: 'Ink', amount: '5', date: '2026-03-02' });
    const posting = win.submitBatchExpenses();
    await app.settle();
    // The other device's copy replaces this book on screen while the receipt uploads.
    app.main.states[A] = { ...JSON.parse(JSON.stringify(app.main.states[A])), expenses: [{ id: 9, desc: 'From the phone', amount: 3, currency: 'CAD', date: '2026-03-01' }] };
    hold.go(); await posting; await app.settle();
    expect(expenses(A).map(e => e.desc).sort()).toEqual(['From the phone', 'Ink']);
  });

  it('converts each at its own day\'s rate, to the cent', async () => {
    await stage('project', [{ description: 'Ink', amount: '10.01', currency: 'USD', date: '2026-03-02' }]);
    await win.submitBatchExpenses();
    expect(expenses(A)[0]).toMatchObject({ amount: 13.34, fxRate: 1.333 });
  });

  it('stays open with the rows when the business books cannot be saved', async () => {
    const TC = app.main.TAX_CENTER;
    TC.businessExpenses = [];
    const save = win._fbSaveSettings;
    win._fbSaveSettings = async () => false; // how firebase.js reports a failed save
    await stage('business', [{ description: 'Ink', amount: '5', date: '2026-03-02' }]);
    await win.submitBatchExpenses();
    win._fbSaveSettings = save;
    expect(app.toast()).toContain('Could not log this batch');
    expect(app.main.TAX_CENTER.businessExpenses).toHaveLength(0);
    expect(document.querySelectorAll('[data-bx-row]')).toHaveLength(1);
    win.closeBatchExpenseModal();
  });

  it('puts an untouched row in the new book\'s currency when the ledger is switched', async () => {
    win.switchBook(C);
    win.openBatchExpenseModal('business');
    win.batchExpenseAddBlankRow();
    expect(document.querySelector('[data-bx-field="currency"]').value).toBe('CAD');
    win.setBatchExpenseDest('project');
    expect(document.querySelector('[data-bx-field="currency"]').value).toBe('EUR');
    win.closeBatchExpenseModal();
  });
});

it('removes the expense even if another device\'s copy arrived while it asked', async () => {
  await app.resetBook(A, { expenses: [{ id: 5, desc: 'Ink', amount: 1, currency: 'CAD', date: '2026-03-02' }] });
  const done = win.voidExpense(5);
  await app.settle();
  app.main.states[A] = JSON.parse(JSON.stringify(app.main.states[A]));
  await app.answerConfirm(true); await done; await app.settle();
  expect(expenses(A)).toHaveLength(0);
});

it('gives two photos with the same name taken in the same moment their own files', async () => {
  const paths = [];
  win._fbUploadReceipt = async (_f, path) => { paths.push(path); return 'https://example.com/x'; };
  const f = () => new win.File(['a'], 'image.jpg', { type: 'image/jpeg' });
  await Promise.all([receipts.uploadReceiptToCloud(f(), 'x'), receipts.uploadReceiptToCloud(f(), 'x')]);
  expect(new Set(paths).size).toBe(2);
  expect(paths[0]).toMatch(/image\.jpg$/);
});

it('guesses a category from whole words, not from the middle of one', () => {
  expect(receipts.inferReceiptCategory('Corner Cafe', 'cups and drinks')).toBe('Other');
  expect(receipts.inferReceiptCategory('UPS', 'parcel')).toBe('Shipping & Postage');
});

/** Just enough of the browser's store to hand back the connected folder. */
function handleStore(dir) {
  const later = (req, result) => { setTimeout(() => { req.result = result; req.onsuccess?.(); }, 0); return req; };
  const store = { get: () => later({}, dir), put: () => later({}), createIndex() {} };
  const tx = () => { const t = { objectStore: () => store }; setTimeout(() => t.oncomplete?.(), 0); return t; };
  return { open: () => later({}, { objectStoreNames: { contains: () => true }, transaction: tx, close() {} }) };
}

describe('moving receipts from the cloud into the folder', () => {
  const url = n => `https://firebasestorage.googleapis.com/v0/b/x/o/receipts%2F${n}?alt=media`;
  const folder = () => {
    const file = { createWritable: async () => ({ write: async () => {}, close: async () => {} }) };
    const dir = { kind: 'directory', name: 'Receipts', queryPermission: async () => 'granted', requestPermission: async () => 'granted',
      getDirectoryHandle: async () => dir,
      getFileHandle: async (_n, o) => { if (o?.create) return file; throw new win.DOMException('none', 'NotFoundError'); } };
    return dir;
  };
  const run = async (onFetch = () => {}) => {
    const deleted = [];
    win._fbDeleteReceipt = async (u) => { deleted.push(u); };
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (u) => { onFetch(u); return { ok: true, blob: async () => new win.Blob(['x'], { type: 'image/jpeg' }) }; };
    globalThis.indexedDB = handleStore(folder());
    try { return { ...(await receipts.reclaimCloudReceipts()), deleted }; } finally { globalThis.fetch = realFetch; delete globalThis.indexedDB; }
  };

  it('keeps a file that another expense still uses', async () => {
    const TC = app.main.TAX_CENTER;
    TC.businessExpenses = [1, 2].map(id => ({ id, desc: `Ride ${id}`, amount: 5, currency: 'CAD', date: '2026-03-02', receipt: url('both.jpg'), receiptFiles: [url('both.jpg')] }));
    let first = true;
    const { deleted } = await run(() => { if (!first) throw new Error('connection lost'); first = false; });
    expect(TC.businessExpenses[1].receipt).toBe(url('both.jpg'));
    expect(deleted).toEqual([]);
  });

  it('writes the new place onto the books as they are now, not a copy that was replaced meanwhile', async () => {
    app.main.TAX_CENTER.businessExpenses = [];
    await app.resetBook(A, { expenses: [{ id: 5, desc: 'Ink', amount: 1, currency: 'CAD', date: '2026-03-02', receipt: url('a.jpg'), receiptFiles: [url('a.jpg')] }] });
    const { deleted } = await run(() => { app.main.states[A] = JSON.parse(JSON.stringify(app.main.states[A])); });
    expect(deleted).toEqual([url('a.jpg')]);
    expect(expenses(A)[0].receipt).toMatch(/^local:/);
  });
});
