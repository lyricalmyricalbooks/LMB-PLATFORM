// Reduce already-valued ledger rows in whole cents. Revenue, cash transfers
// and non-cash adjustments are different views of the same audit trail.
import { toCents, fromCents } from './cents.js';

export function isOperatingRow(row) {
  return !row.voided && row.affectsCashFlow !== false && row.sourceType !== 'gift'
    && row.sourceType !== 'artistPayout' && row.sourceType !== 'artistDebtRecovery';
}

const COUNTED_SALES = new Set(['sale', 'booking', 'membership', 'ticket', 'rental']);
export function ledgerMetrics(rows) {
  let sales = 0, expenses = 0, payouts = 0, recovered = 0, adjustment = 0;
  let txnCount = 0, unitsSold = 0;
  for (const row of rows) {
    if (row.voided) continue;
    const cents = toCents(row.baseAmount);
    adjustment += toCents(row.settlementAdjustment);
    if (row.sourceType === 'artistPayout') payouts += cents;
    if (row.sourceType === 'artistDebtRecovery') recovered += cents;
    if (!isOperatingRow(row)) continue;
    if (!row.isIncome) { expenses += cents; continue; }
    sales += cents;
    // Shipping and tips contribute to receipts without creating another sale; a refund's own line takes money off, never adds a sale.
    if (COUNTED_SALES.has(row.sourceType) && !row.refund) txnCount++;
    if (row.sourceType === 'sale') unitsSold += Number(row.qty) || 0;
  }
  return { grossSales: fromCents(sales), operatingExpenses: fromCents(expenses),
    artistPayouts: fromCents(payouts), txnCount, unitsSold,
    ...(recovered ? { artistDebtRecovered: fromCents(recovered) } : {}),
    ...(adjustment ? { artistSettlementCashAdjustment: fromCents(adjustment) } : {}) };
}

// Period-over-period delta for one metric. Handles a zero prior period without
// producing NaN / Infinity:
//   • prior 0, current 0  → null (no change worth showing)
//   • prior 0, current >0 → { kind: 'new' }
//   • otherwise           → { kind: 'pct', pct, dir: 'up'|'down'|'flat' }
// `expenseSemantics: true` flips the good/bad direction (a rise in expenses is
// "bad" rather than "good"), letting the caller colour the chip correctly.
export function cashFlowDelta(current, prior) {
  const cur = Number(current) || 0;
  const prev = Number(prior) || 0;
  if (prev === 0) {
    if (cur === 0) return null;
    return { kind: 'new' };
  }
  const pct = ((cur - prev) / Math.abs(prev)) * 100;
  const dir = pct > 0.05 ? 'up' : pct < -0.05 ? 'down' : 'flat';
  return { kind: 'pct', pct, dir };
}
