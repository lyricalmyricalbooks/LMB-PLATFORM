// The bookkeeper's read-only tax centre (plan 7.17).
//
// The shop's Team can give someone the "bookkeeper" role: they read the money and change nothing. Here that means
// the Tax Centre's business expenses. settings/taxCenter itself also holds the AI keys (settings.geminiKey and the
// like), and rules can't hide one field of a document, so a bookkeeper never reads it. Instead, every time the
// publisher's device saves the Tax Centre, it also saves a copy with only the expense fields below
// (settings/taxCentreForBookkeeper, firebase.js _fbSaveSettings, and the shop admin's stockroomWrite.ts), and that copy
// is the one Tax Centre document the bookkeeper's rules open (firestore.rules isBookkeeper, database.rules.json). The bookkeeper's screen
// (features/bookkeeper-view.js) only reads it.
import { toCents } from './cents.js';
import { csvRow } from './csv.js';
import { roundCents } from './money.js';
import { expenseValue } from './sale-fx.js';
import { HOME_CURRENCY } from './shop-profile.js';

export const BOOKKEEPER_COPY_KEY = 'taxCentreForBookkeeper';

/** True for a verified sign-in pass with the Team's bookkeeper role (the shop's functions/roles.js). */
export function isBookkeeperPass(user, claims) {
  return !!user && user.emailVerified === true && claims?.role === 'bookkeeper';
}

// The expense fields a bookkeeper needs, receipt links included (an accountant checks each cost against its receipt).
// Email snippets, notes and anything else stay out.
const EXPENSE_FIELDS = ['id', 'date', 'desc', 'vendor', 'cat', 'trip', 'ref', 'currency', 'amount', 'baseAmount', 'origCurrency', 'origAmount',
  'fxRate', 'amountUnknown', 'fxMissing', 'voided', 'receipt', 'receiptFiles', 'receiptExempt',
  'taxPaid', 'capital', 'big'];

/** The saved exchange rates (`{ USD_CAD: 1.37 }`): plain numbers only, so the books add up as the owner sees them. */
function ratesOf(taxCenter) {
  const rates = taxCenter?.settings?.rates;
  if (!rates || typeof rates !== 'object') return {};
  return Object.fromEntries(Object.entries(rates).filter(([k, v]) => /^[A-Z]{3}_/.test(k) && typeof v === 'number' && Number.isFinite(v)));
}

// What else profit is worked out from (round two, 24 December 2026), so the accountant reads the owner's own figures: the
// drives (when, how far and why; never the addresses), how the car counts, and the share kept for income tax.
/** The parts copied whole. The shop admin's reader (stockroomData.ts `taxCenterFromCopy`) puts back this same list. */
export const FIGURE_KEYS = ['mileage', 'carYears', 'taxPot', 'costLimits', 'homeYears', 'bothRight', 'incomeTax', 'stockCounts', 'salesTaxReturns'];
const DRIVE_FIELDS = ['id', 'date', 'purpose', 'distance', 'unit', 'roundTrip'];
function figuresOf(taxCenter) {
  const out = {};
  for (const k of FIGURE_KEYS) if (taxCenter?.[k] && typeof taxCenter[k] === 'object') out[k] = taxCenter[k];
  // Which months are closed, and what they added up to then (the shop admin's closedMonths.ts).
  if (Array.isArray(taxCenter?.closedMonths) && taxCenter.closedMonths.length) out.closedMonths = taxCenter.closedMonths.filter(m => m && m.id).map(m => Object.fromEntries(['id', 'at', 'by', 'in', 'out'].filter(k => m[k] !== undefined && m[k] !== null).map(k => [k, m[k]])));
  // Who the makers are for the year-end slips: a name and what they are paid for. Never an email or a home address.
  const makers = Object.entries(taxCenter?.makers && typeof taxCenter.makers === 'object' ? taxCenter.makers : {}).filter(([, m]) => m && typeof m === 'object');
  if (makers.length) out.makers = Object.fromEntries(makers.map(([key, m]) => [key, Object.fromEntries(['name', 'kind', 'kindName', 'away'].filter(k => m[k] !== undefined && m[k] !== null).map(k => [k, m[k]]))]));
  const drives = (Array.isArray(taxCenter?.drives) ? taxCenter.drives : []).filter(d => d && typeof d === 'object' && !d.voided && d.date);
  if (drives.length) out.drives = drives.map(d => Object.fromEntries(DRIVE_FIELDS.filter(k => d[k] !== undefined && d[k] !== null).map(k => [k, d[k]])));
  return out;
}

/** The bookkeeper's copy of a Tax Centre: its base currency, the saved exchange rates and each business expense's listed fields. */
export function bookkeeperTaxCopy(taxCenter, at = new Date().toISOString()) {
  const expenses = Array.isArray(taxCenter?.businessExpenses) ? taxCenter.businessExpenses : [];
  return {
    baseCurrency: String(taxCenter?.settings?.baseCurrency || HOME_CURRENCY),
    rates: ratesOf(taxCenter),
    // The owner's own rate on till and fair sales: the sales tax returns count with it.
    ...(taxCenter?.settings?.inPersonTax && typeof taxCenter.settings.inPersonTax === 'object' ? { inPersonTax: taxCenter.settings.inPersonTax } : {}),
    at,
    ...figuresOf(taxCenter),
    businessExpenses: expenses
      .filter(e => e && typeof e === 'object' && typeof e.date === 'string')
      .map(e => Object.fromEntries(EXPENSE_FIELDS.filter(k => e[k] !== undefined && e[k] !== null).map(k => [k, e[k]]))),
    // Tax & Bookkeeping's "Ask my bookkeeper" (5 December 2026): the owner's open questions, words and dates only.
    questions: (Array.isArray(taxCenter?.bookkeeperQuestions) ? taxCenter.bookkeeperQuestions : [])
      .filter(q => q && typeof q === 'object' && !q.answered)
      .slice(0, 200)
      .map(q => ({ id: String(q.id || ''), title: String(q.title || ''), detail: String(q.detail || ''), askedAt: String(q.askedAt || '') })),
  };
}

/** The same copy without its time stamp, to tell whether anything a bookkeeper sees has changed. */
export function bookkeeperCopyKey(copy) {
  return JSON.stringify({ ...copy, at: undefined });
}

/** An expense in the base currency, valued as the owner's own ledger values it. 0 while its exchange rate is still to come. */
export function baseAmountOf(expense, baseCurrency = HOME_CURRENCY, rates = {}) {
  return !expense || expense.amountUnknown ? 0 : expenseValue(expense, rates, baseCurrency).amount;
}

/** The years with expenses, newest first. */
export function copyYears(copy) {
  return [...new Set((copy?.businessExpenses || []).map(e => e.date.slice(0, 4)).filter(y => /^\d{4}$/.test(y)))].sort().reverse();
}

/** One year's expenses, newest first, with the total per category and overall (in the base currency, cents). */
export function yearSummary(copy, year) {
  const base = copy?.baseCurrency || HOME_CURRENCY;
  const rows = (copy?.businessExpenses || []).filter(e => e.date.startsWith(String(year)))
    .sort((a, b) => b.date.localeCompare(a.date));
  const byCategory = new Map();
  let totalCents = 0;
  let unconverted = 0;
  for (const e of rows) {
    const cents = toCents(baseAmountOf(e, base, copy?.rates));
    if (!cents && !e.amountUnknown && (e.currency || base) !== base) unconverted++;
    totalCents += cents;
    const cat = e.cat || 'Other';
    byCategory.set(cat, (byCategory.get(cat) || 0) + cents);
  }
  const categories = [...byCategory].map(([cat, cents]) => ({ cat, total: cents / 100 })).sort((a, b) => b.total - a.total);
  return { rows, categories, total: totalCents / 100, unconverted, baseCurrency: base };
}

/** The year's expenses as a spreadsheet (one line each, in the base currency and as charged). */
export function yearCsv(copy, year) {
  const { rows, baseCurrency } = yearSummary(copy, year);
  const lines = [csvRow(['Date', 'Description', 'Vendor', 'Category', 'Trip', `Amount (${baseCurrency})`, 'Amount as charged', 'Currency as charged'])];
  for (const e of rows) {
    lines.push(csvRow([e.date, e.desc || '', e.vendor || '', e.cat || '', e.trip || '',
      e.amountUnknown ? '' : roundCents(baseAmountOf(e, baseCurrency, copy?.rates)).toFixed(2),
      e.amountUnknown || typeof e.amount !== 'number' ? '' : e.amount.toFixed(2), e.currency || baseCurrency]));
  }
  return lines.join('\n');
}
