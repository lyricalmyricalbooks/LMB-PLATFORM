// In-person sales as the bookkeeper's daily lines (plan 7.13).
//
// The shop's "Download for your bookkeeper" file has one line per day: sales
// before tax, shipping, discounts, gift cards sold and used, refunds, each tax
// by its name in the books, card fees, net. The tax-season export adds the
// same lines for fair and in-person sales, with the same columns and the same
// tax names, so a press with both apps hands its bookkeeper one set of
// numbers. tests/bookkeeping-days.test.js checks this file against the shop's
// (apps/shop/src/shared/bookkeeping.ts and taxBooks.ts).
//
// A stockroom sale records the price only, so the tax on it comes from the
// Tax Centre's "Tax on in-person sales" setting: a rate, its name in the books
// and whether the prices already include it. No setting = no tax column.
//
// Pure: no DOM, no state.

import { toCents } from './cents.js';
import { IN_PERSON_CHANNELS } from './market-day.js';
import { HOME_CURRENCY } from './shop-profile.js';

/** Where an in-person tax is charged when nothing says: Canada, or no place at all for a US-dollar shop. */
export const IN_PERSON_COUNTRY = HOME_CURRENCY === 'USD' ? '' : 'Canada';

/** The columns before and after the tax columns, exactly as the shop writes them. */
export const DAY_COLUMNS_BEFORE_TAX = Object.freeze(['Date', 'Sales before tax', 'Shipping', 'Discounts', 'Gift cards sold', 'Gift cards used', 'Refunds']);
export const DAY_COLUMNS_AFTER_TAX = Object.freeze(['Tips', 'Card fees', 'Net', 'Currency']);

/** The names offered for a tax, the shop's list (TAX_BOOK_NAMES in taxBooks.ts). */
// Manitoba's provincial tax is the retail sales tax (RST), as in the shop (plan 5.10).
export const TAX_BOOK_NAMES = Object.freeze(['GST', 'HST ON', 'HST NS', 'HST NB', 'HST NL', 'HST PE', 'PST BC', 'PST SK', 'RST MB', 'QST', 'GST + PST BC', 'GST + PST SK', 'GST + RST MB', 'GST + QST', 'Exempt', 'Sales tax']);

const CANADA = {
  AB: 'alberta', BC: 'british columbia', MB: 'manitoba', NB: 'new brunswick', NL: 'newfoundland and labrador',
  NS: 'nova scotia', NT: 'northwest territories', NU: 'nunavut', ON: 'ontario', PE: 'prince edward island',
  QC: 'quebec', SK: 'saskatchewan', YT: 'yukon',
};
const HST = new Set(['ON', 'NS', 'NB', 'NL', 'PE']);
/** The provincial sales tax's name in each province that has one apart from GST. */
const PROVINCIAL = { BC: 'PST BC', SK: 'PST SK', MB: 'RST MB' };
const clean = (v) => String(v ?? '').trim();

function canadaCode(region) {
  const text = clean(region);
  if (!text) return '';
  if (text.length === 2 && CANADA[text.toUpperCase()]) return text.toUpperCase();
  const name = text.toLowerCase().replace(/é/g, 'e');
  return Object.keys(CANADA).find((code) => CANADA[code] === name) || '';
}

/**
 * The shop's suggested name for a rate (GST, HST ON, PST BC, QST, Exempt…),
 * the same rules as suggestedTaxBookName in the shop's taxBooks.ts.
 * @param {{country?: string, region?: string, rate?: string|number}|null} rate
 */
export function suggestedTaxBookName(rate) {
  if (!rate) return 'Sales tax';
  const percent = Number(clean(rate.rate));
  if (percent === 0) return 'Exempt';
  if (['ca', 'canada'].includes(clean(rate.country).toLowerCase())) {
    const code = canadaCode(rate.region);
    if (percent === 5) return 'GST';
    if (HST.has(code)) return `HST ${code}`;
    if (code === 'QC') return percent === 9.975 ? 'QST' : 'GST + QST';
    if (PROVINCIAL[code]) return percent <= 7 ? PROVINCIAL[code] : `GST + ${PROVINCIAL[code]}`;
    return code ? `Tax ${code}` : 'Sales tax';
  }
  const place = clean(rate.region) || clean(rate.country);
  return place ? `Sales tax ${place}`.slice(0, 40) : 'Sales tax';
}

/**
 * The saved "Tax on in-person sales" setting, cleaned, or null when there is
 * none (or the rate isn't a number from 0 to 100).
 * @param {*} setting  TAX_CENTER.settings.inPersonTax
 * @returns {{rate: number, name: string, included: boolean}|null}
 */
export function inPersonTaxOf(setting) {
  if (!setting || clean(setting.rate) === '') return null;
  const rate = Number(clean(setting.rate).replace(',', '.')); // 9,975 is how many people type 9.975
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) return null;
  const name = clean(setting.bookName).replace(/\s+/g, ' ').slice(0, 40)
    || suggestedTaxBookName({ country: setting.country || IN_PERSON_COUNTRY, region: setting.region, rate });
  return { rate, name, included: setting.included !== false };
}

/** Is this history row a fair or in-person sale that counts? */
export function isInPersonSale(row) {
  return !!row && !row.voided && !row.gratuity && IN_PERSON_CHANNELS.has(row.chan) && /^\d{4}-\d{2}-\d{2}/.test(String(row.date || ''));
}

/**
 * In-person money by day and rate, in cents, split into the sale and its tax. Rounded once a day for each rate, so the
 * bookkeeper's day lines and the sales tax return always say the same.
 *
 * @param {Array<{date: string, amount: number, tax?: {rate: number, name: string, included: boolean}|null}>} sales
 *   `tax` is that sale's own (null: none); left out, `tax` below is used.
 * @param {{rate: number, name: string, included: boolean}|null} [tax]
 * @returns {Array<{date: string, name: string, rate: number, salesCents: number, taxCents: number, count: number}>}
 */
export function inPersonParts(sales, tax = null) {
  const groups = new Map();
  for (const sale of sales || []) {
    const date = String(sale.date || '').slice(0, 10);
    const cents = toCents(sale.amount);
    if (!date || !cents) continue;
    const own = sale.tax === undefined ? tax : sale.tax;
    const taxed = own && own.rate > 0 ? own : null;
    const key = `${date}|${taxed ? `${taxed.name}|${taxed.rate}|${taxed.included}` : ''}`;
    const g = groups.get(key) || { date, tax: taxed, cents: 0, count: 0 };
    g.cents += cents; g.count += 1;
    groups.set(key, g);
  }
  return [...groups.values()].filter(g => g.cents).sort((a, b) => a.date.localeCompare(b.date) || (a.tax?.name || '').localeCompare(b.tax?.name || '')).map(({ date, tax: t, cents, count }) => {
    const salesCents = t && t.included ? Math.round(cents / (1 + t.rate / 100)) : cents;
    const taxCents = !t ? 0 : t.included ? cents - salesCents : Math.round(cents * t.rate / 100);
    return { date, name: t ? t.name : '', rate: t ? t.rate : 0, salesCents, taxCents, count };
  });
}

/**
 * One line per day with in-person sales, oldest first, in the shop's day-line
 * shape (cents). `sales` are { date, amount } in the export's currency, tax
 * included or not as the setting says.
 *
 * @param {Array<{date: string, amount: number, tax?: {rate: number, name: string, included: boolean}|null}>} sales
 * @param {{tax?: {rate: number, name: string, included: boolean}|null, currency?: string}} [opts]
 */
export function inPersonDailyLines(sales, { tax = null, currency = 'CAD' } = {}) {
  const days = new Map();
  for (const part of inPersonParts(sales, tax)) {
    const day = days.get(part.date) || { salesCents: 0, taxes: {} };
    day.salesCents += part.salesCents;
    if (part.taxCents) day.taxes[part.name] = (day.taxes[part.name] || 0) + part.taxCents;
    days.set(part.date, day);
  }
  return [...days].map(([date, { salesCents, taxes }]) => ({
    date, salesCents, shippingCents: 0, discountsCents: 0, giftCardsSoldCents: 0, giftCardsUsedCents: 0, refundsCents: 0,
    taxes, tipsCents: 0, feesCents: 0, netCents: salesCents + Object.values(taxes).reduce((a, b) => a + b, 0), currency,
  }));
}

/** The day lines as CSV rows (header first), the columns the shop's Days sheet uses. */
export function dayLineRows(days) {
  const taxes = [...new Set(days.flatMap((d) => Object.keys(d.taxes)))].sort((a, b) => a.localeCompare(b));
  const money = (c) => (c / 100).toFixed(2);
  return [
    [...DAY_COLUMNS_BEFORE_TAX, ...taxes, ...DAY_COLUMNS_AFTER_TAX],
    ...days.map((d) => [d.date, money(d.salesCents), money(d.shippingCents), money(d.discountsCents), money(d.giftCardsSoldCents),
      money(d.giftCardsUsedCents), money(d.refundsCents), ...taxes.map((t) => money(d.taxes[t] || 0)), money(d.tipsCents || 0), money(d.feesCents), money(d.netCents), d.currency]),
  ];
}
