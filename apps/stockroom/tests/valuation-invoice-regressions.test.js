import { expect, it } from 'vitest';
import { buildHarness } from './helpers/extract-decl.js';
import { printRunCounts, deriveStockBreakdown } from '../src/lib/inventory.js';
import { createSection10Adjustment, inventoryWriteDown } from '../src/lib/inventory-adjustment.js';
import { roundCents } from '../src/lib/money.js';
import * as invoices from '../src/lib/invoices.js';

function feature(name, deps) {
  return buildHarness({ names: [name], deps, returns: name });
}

const book = { id: 'b', title: 'Book', currency: 'CAD', maxPrint: 10, productionCost: 40, listPrice: 20 };
function valuation(...books) {
  return feature('calculateInventoryValuationData', {
    BOOK_LIST: books, HOME_CURRENCY: 'CAD', _fxRateCache: {}, states: {},
    defaultState: () => ({ stock: 10, authorStock: 4 }),
    isTestBook: () => false, getBookCurrencyCode: b => b.currency, printRunCounts, deriveStockBreakdown,
  })();
}

it('spreads even a small printing bill over the full run', () => {
  expect(valuation(book).totals.totalAssetValueCostCAD).toBe(40);
});

it('counts author copies once in assets and keeps them out of the warehouse', () => {
  expect(valuation(book).totals).toMatchObject({
    totalPublisherHeld: 6, totalAuthorHeld: 4, totalUnsoldUnits: 10, totalAssetValueRetailCAD: 200,
  });
});

it('includes negative margins in the average', () => {
  expect(valuation({ ...book, productionCost: 300 }).totals.weightedAvgMarginPct).toBe(-50);
});

it('excludes titles without exchange rates from both sides of the average', () => {
  expect(valuation(book, { ...book, id: 'e', currency: 'EUR', productionCost: 180 })
    .totals.weightedAvgMarginPct).toBe(80);
});

it('previews the exact foreign currency write-down that will be saved', () => {
  const fields = { 'wo-qty': { value: 1 }, 'wo-nrv': { value: 1.10 }, 'wo-total-deduction': {} };
  feature('recalcWriteOffValue', {
    $: id => fields[id], HOME_CURRENCY: 'CAD', _inventoryAdjustmentMode: 'valuation',
    _selectedInventoryValuationItem: () => ({ unitCost: 10, fxRate: 1.35 }),
    _priorSection10WriteDown: () => 0, inventoryWriteDown, roundCents,
  })();
  const saved = createSection10Adjustment({ unitCostNative: 10, fxRate: 1.35, nrvPerUnitNative: 1.10,
    quantity: 1, date: '2026-01-01', reason: 'damage', evidence: 'photo' });
  expect(saved.amount).toBe(12.01);
  expect(fields['wo-total-deduction'].textContent).toBe('$12.01 CAD');
});

it('keeps a three-decimal discount through reopening', () => {
  const fields = { 'inv-discount-type': {}, 'inv-discount-input': {} };
  feature('setInvoiceDiscountUI', { $: id => fields[id], syncInvoiceDiscountControls() {} })('percent', 12.345);
  const entry = invoices.parseDiscountEntry(fields['inv-discount-input'].value, fields['inv-discount-type'].value);
  expect(invoices.computeInvoiceTotals({ items: [{ qty: 1, unitPrice: 1000 }],
    discountType: entry.type, discountValue: entry.value }).total).toBe(876.55);
});

it('rounds the discounted line up at a half cent', () => {
  expect(invoices.invoiceLineAmount({ qty: 1, unitPrice: 10.10, discountPct: 5 })).toBe(9.60);
});

it('rounds the invoice discount up at a half cent', () => {
  expect(invoices.computeInvoiceTotals({ items: [{ qty: 1, unitPrice: 10.05 }],
    discountType: 'percent', discountValue: 10 }).discount).toBe(1.01);
});

it('shows a unit price that reproduces the consignment line total in the editor', () => {
  const body = {};
  feature('renderInvoiceItems', {
    ...invoices, $: () => body, getInvoiceCurrency: () => 'CAD', getSym: () => '$',
    renderInvoiceAddBookChips() {}, renderInvoiceBooksHint() {}, invoiceBookOptions: () => [book],
    invoiceCtx: { ownerBookId: 'b', items: [{ qty: 3, unitPrice: 23.38 / 3, bookId: 'b' }] },
    escapeHtml: String, words: String, getBook: () => book, fmt: n => n.toFixed(2),
  })();
  const price = body.innerHTML.match(/data-f="unitPrice"[^>]*value="([^"]+)"/)[1];
  expect(roundCents(3 * Number(price))).toBe(23.38);
});
