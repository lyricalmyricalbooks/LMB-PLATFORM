// Which costs still need the exchange rate of their own day (healExpenseRates in main.js fills it in once online).
// A refund is a negative cost and needs one too. A cost with no value yet is always one of them; so are the ones an
// older build booked 1 for 1 because it had no rate, told apart by what that build wrote. Pure.
const foreign = (e, base) => !!e && !e.voided && !e.deleted && !e.amountUnknown && !!Number(e.amount)
  && String(e.currency || base).toUpperCase() !== base;
const noValue = (e, base) => e.fxMissing === true || (e.baseAmount == null && (base !== 'CAD' || e.amountCAD == null));
const oneForOne = (e) => Math.abs(Number(e.baseAmount) - Number(e.amount)) < 0.005;

/** A cost in the business books. Postage was booked 1 for 1 without a rate; everything else with a rate of 1. */
export function businessCostNeedsRate(e, base) {
  if (!foreign(e, base)) return false;
  return noValue(e, base) || (oneForOne(e) && (Number(e.fxRate) === 1 || (!!e.postageSource && e.fxRate == null)));
}

/** A cost in a book's own ledger. Only a gifted copy's was ever booked 1 for 1. */
export function bookCostNeedsRate(e, base) {
  if (!foreign(e, base)) return false;
  return noValue(e, base) || (e.gratuity === true && e.fxRate == null && oneForOne(e));
}
