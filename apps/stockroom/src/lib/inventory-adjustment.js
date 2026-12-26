import { roundCents } from './money.js';

function positiveWhole(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : 0;
}

function validIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) &&
    !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
}

// Preview and ledger both convert each balance to cents before subtracting.
export function inventoryWriteDown(quantity, unitCostNative, endingValueNative, fxRate) {
  const originalCostCAD = roundCents(quantity * unitCostNative * fxRate);
  const endingValueCAD = roundCents(quantity * endingValueNative * fxRate);
  const writeDownCAD = roundCents(originalCostCAD - endingValueCAD);
  return { originalCostCAD, endingValueCAD, writeDownCAD };
}

function commonRecord(input, type, endingValueNative) {
  const base = input.baseCurrency === 'USD' ? 'USD' : 'CAD';
  const quantity = positiveWhole(input.quantity);
  if (!quantity) throw new Error('Quantity must be a positive whole number');
  if (!validIsoDate(input.date)) throw new Error('A valid valuation date is required');

  const unitCostNative = Number(input.unitCostNative);
  const fxRate = Number(input.fxRate);
  if (!(unitCostNative >= 0)) throw new Error('Original unit cost is required');
  if (!(fxRate > 0)) throw new Error(`A valid ${base} exchange rate is required`);
  if (!String(input.reason || '').trim()) throw new Error('A reason is required');
  if (!String(input.evidence || '').trim()) throw new Error('Evidence is required');

  const { originalCostCAD, endingValueCAD, writeDownCAD } =
    inventoryWriteDown(quantity, unitCostNative, endingValueNative, fxRate);
  const priorWriteDownCAD = type === 'section10'
    ? roundCents(Math.max(0, Number(input.priorWriteDownCAD) || 0))
    : 0;
  const taxAdjustmentCAD = type === 'section10'
    ? roundCents(writeDownCAD - priorWriteDownCAD)
    : writeDownCAD;

  return {
    id: input.id,
    date: input.date,
    desc: type === 'section10'
      ? `${base === "CAD" ? "Section 10 inventory" : "Inventory"} valuation — ${input.title}`
      : `Inventory disposal — ${input.title}`,
    cat: 'Inventory Valuation Adjustment',
    currency: base,
    amount: taxAdjustmentCAD,
    baseAmount: taxAdjustmentCAD,
    fxRate: 1,
    ref: `${base === "CAD" ? "ITA s.10" : "Inventory"} · ${input.title}`,
    receipt: '',
    receiptFiles: [],
    receiptExempt: true,
    nonCash: true,
    affectsCashFlow: false,
    inventoryAdjustment: {
      type,
      bookId: input.bookId,
      title: input.title,
      quantity,
      currency: input.currency || 'CAD',
      fxRate,
      unitCostNative: roundCents(unitCostNative),
      nrvPerUnitNative: roundCents(endingValueNative),
      originalCostCAD,
      endingValueCAD,
      writeDownCAD,
      priorWriteDownCAD,
      closingWriteDownCAD: writeDownCAD,
      taxAdjustmentCAD,
      reason: String(input.reason || '').trim(),
      evidence: String(input.evidence || '').trim(),
      notes: String(input.notes || '').trim(),
      valuationMethod: 'lower-of-cost-and-fmv',
      physicalStockChanged: type === 'physical-disposal',
    },
  };
}

export function createSection10Adjustment(input) {
  const nrvPerUnitNative = Number(input.nrvPerUnitNative);
  if (!(nrvPerUnitNative >= 0)) throw new Error('NRV must be zero or greater');
  if (nrvPerUnitNative > Number(input.unitCostNative)) {
    throw new Error('NRV cannot exceed original unit cost');
  }
  return commonRecord(input, 'section10', nrvPerUnitNative);
}

export function createInventoryDisposalExpense(input) {
  return commonRecord(input, 'physical-disposal', 0);
}

export function inventoryAdjustmentCsvRows(records, base = 'CAD') {
  const rows = [[
    'Date', 'Type', 'Book', 'Quantity', 'Currency', 'Unit Cost',
    'NRV / Ending Value', 'FX to CAD', 'Original Cost CAD',
    'Ending Value CAD', 'Prior Closing Write-Down CAD',
    'Closing Write-Down CAD', 'Current-Year Tax Adjustment CAD',
    'Reason', 'Evidence', 'Notes',
    'Physical Stock Changed',
  ]];
  const mixed = (records || []).some(r => r?.inventoryAdjustment && (r.currency || 'CAD') !== base);
  rows[0] = rows[0].map(label => label.replace(/CAD$/, mixed ? "in recorded currency" : base));
  if (mixed) rows[0].push("Recorded currency");
  (records || []).forEach((record) => {
    const adjustment = record?.inventoryAdjustment;
    if (!adjustment) return;
    rows.push([
      record.date || '',
      adjustment.type === 'physical-disposal' ? 'Physical disposal' : record.currency === 'USD' ? 'Inventory valuation' : 'Section 10 valuation',
      adjustment.title || '',
      adjustment.quantity,
      adjustment.currency || 'CAD',
      Number(adjustment.unitCostNative || 0).toFixed(2),
      Number(adjustment.nrvPerUnitNative || 0).toFixed(2),
      Number(adjustment.fxRate || 1).toFixed(4),
      Number(adjustment.originalCostCAD || 0).toFixed(2),
      Number(adjustment.endingValueCAD || 0).toFixed(2),
      Number(adjustment.priorWriteDownCAD || 0).toFixed(2),
      Number(adjustment.closingWriteDownCAD ?? adjustment.writeDownCAD ?? 0).toFixed(2),
      Number(adjustment.taxAdjustmentCAD ?? adjustment.writeDownCAD ?? 0).toFixed(2),
      adjustment.reason || '',
      adjustment.evidence || '',
      adjustment.notes || '',
      adjustment.physicalStockChanged ? 'Yes' : 'No',
    ]);
    if (mixed) rows[rows.length - 1].push(record.currency || 'CAD');
  });
  return rows;
}
