import { saleCadAmounts } from "@stockroom/sale-fx.js";
// The old Financial Centre's year figures and its "Download tax report" file (main.js calculateFinancials,
// taxcentre.js downloadTaxReport), line for line: sales at their own price, cost of goods sold at the print run's cost
// per copy, operating expenses (a foreign one still waiting for its rate counts 0 and is counted), artist shares by
// tier, and profit. The file lists every sale and book expense of the year, then a COGS and an artist-share line per book.
import { reconcileConsignmentMirrors } from "@stockroom/consignment.js";
import { csvRow } from "@stockroom/csv.js";
import { expenseMissingReceipt } from "@stockroom/receipt-storage.js";
import { fileStem } from "@stockroom/shop-profile.js";

import { getBookCurrencyCode } from "@stockroom/money.js";

import { mileageYear } from "./mileage";
import { MEMBERSHIP_SOURCE, SERVICE_SOURCE, serviceLedgerRows } from "./serviceSales";
import { stockValue } from "./stockValue";
import { artistEarningsInYear, isExpenseAwaitingRate, type TaxSeasonInput } from "./taxSeason";
import { SHOP_CURRENCY } from "../moneySign";
import { inMoneyPeriod } from "./moneyPeriod";

type Row = Record<string, any>;
/** Delivery customers paid for, as a line of its own among the titles. */
export const SHIPPING_ROW = "Shipping customers paid";
export type BookYear = { title: string; units: number; revenue: number; unitCost: number; cogs: number; shares: number; net: number };
/** `services`: the part of `revenue` that came from bookings; `shipping`: the part customers paid for delivery. `fees`: the part of `opex` that is card fees. */
export type YearFigures = { revenue: number; services: number; shipping: number; fees: number; cogs: number; opex: number; shares: number; profit: number; bookStats: BookYear[]; missingReceiptsCount: number; fxWaitingCount: number };

/** One of the title's currency in Canadian dollars, at the saved rate (as the Tax season file converts). */
const rateOf = (input: TaxSeasonInput, book: Row): number => {
  const cur = getBookCurrencyCode(book);
  return cur === SHOP_CURRENCY ? 1 : Number(input.fxRateCache?.[`${cur}_${SHOP_CURRENCY}`]) || 1;
};

const stateOf = (input: TaxSeasonInput, book: Row): Row => ({ hist: [], expenses: [], artistPayouts: [], ...(input.states[book.id] || {}) });

export function yearFigures(input: TaxSeasonInput, year: number | string): YearFigures {
  const y = String(year);
  const r: YearFigures = { revenue: 0, services: 0, shipping: 0, fees: 0, cogs: 0, opex: 0, shares: 0, profit: 0, bookStats: [], missingReceiptsCount: 0, fxWaitingCount: 0 };
  const amt = (e: Row) => (isExpenseAwaitingRate(e) ? (r.fxWaitingCount++, 0) : e.baseAmount || e.amountCAD || e.amount || 0);
  const expense = (e: Row) => {
    if (e.voided || !inMoneyPeriod(e.date, y)) return;
    const spent = amt(e);
    r.opex += spent;
    if (e.cat === "Sales Processing Fees") r.fees += spent;
    if (expenseMissingReceipt(e)) r.missingReceiptsCount++;
  };
  for (const book of input.books) {
    const s = stateOf(input, book);
    // The whole run's cost over the run. With no print run typed, the run is every copy sold plus every copy left
    // (the Stock value card's count), so ten sales never carry the whole cost ten times.
    const run = stockValue([book], input.states, input.fxRateCache).items[0]?.printRun || 0;
    const rate = rateOf(input, book);
    const unitCost = run > 0 ? ((book.productionCost || 0) / run) * rate : 0;
    let revenue = 0, units = 0;
    for (const h of s.hist || []) {
      if (h.voided || h.gratuity || !inMoneyPeriod(h.date, y)) continue;
      const amounts = saleCadAmounts(h, getBookCurrencyCode(book), input.fxRateCache, SHOP_CURRENCY);
      revenue += amounts.merchandiseCad;
      r.shipping += amounts.shippingCad;
      units += parseInt(h.qty) || 0;
    }
    const cogs = units * unitCost;
    const shares = artistEarningsInYear(book, s, y) * rate;
    r.revenue += revenue; r.cogs += cogs; r.shares += shares;
    r.bookStats.push({ title: book.title, units, revenue, unitCost, cogs, shares, net: revenue - cogs - shares });
    (s.expenses || []).forEach(expense);
  }
  (input.taxCenter?.businessExpenses || []).forEach(expense);
  // What customers paid for delivery is income, as in the ledger; the postage it pays for is among the costs.
  if (r.shipping) {
    r.revenue += r.shipping;
    r.bookStats.push({ title: SHIPPING_ROW, units: 0, revenue: r.shipping, unitCost: 0, cogs: 0, shares: 0, net: r.shipping });
  }
  // Bookings: each visit's takings (tips are money in but not sales). No cost of goods and no artist share.
  const visits = serviceLedgerRows(input.serviceSales, y, SHOP_CURRENCY).filter((row) => row.sourceType === SERVICE_SOURCE);
  if (visits.length) {
    const revenue = visits.reduce((sum, row) => sum + row.baseAmount, 0);
    r.revenue += revenue;
    r.services = revenue;
    r.bookStats.push({ title: "Bookings", units: visits.length, revenue, unitCost: 0, cogs: 0, shares: 0, net: revenue });
  }
  // Memberships: each payment is revenue (no cost of goods, no artist share).
  const paid = serviceLedgerRows(input.serviceSales, y, SHOP_CURRENCY).filter((row) => row.sourceType === MEMBERSHIP_SOURCE);
  if (paid.length) {
    const revenue = paid.reduce((sum, row) => sum + row.baseAmount, 0);
    r.revenue += revenue;
    r.bookStats.push({ title: "Memberships", units: paid.length, revenue, unitCost: 0, cogs: 0, shares: 0, net: revenue });
  }
  r.profit = r.revenue - r.cogs - r.opex - r.shares;
  return r;
}

/** The "Tax report" spreadsheet for `year`. */
export function yearReportCsv(input: TaxSeasonInput, year: number | string): { text: string; name: string; waiting: number } {
  const y = String(year);
  const fin = yearFigures(input, y);
  let csv = "Date,Type,Book/Source,Category,Description,Receipt URL,Revenue,COGS,Expense,Artist Payout,Net\n";
  for (const book of input.books) {
    // Sale rows come off the History mirrors, so bring a corrected consignment sale in first (on a copy).
    const s = structuredClone(stateOf(input, book));
    reconcileConsignmentMirrors(s);
    for (const h of s.hist || []) {
      if (h.voided || h.gratuity || !inMoneyPeriod(h.date, y)) continue;
      const gross = saleCadAmounts(h, getBookCurrencyCode(book), input.fxRateCache, SHOP_CURRENCY).merchandiseCad.toFixed(2);
      csv += csvRow([h.date, "Order", book.title, "Sale", `${h.chan} Order #${h.num}`, "", gross, 0, 0, 0, gross]) + "\n";
      const delivery = saleCadAmounts(h, getBookCurrencyCode(book), input.fxRateCache, SHOP_CURRENCY).shippingCad;
      if (delivery) csv += csvRow([h.date, "Shipping", book.title, "Shipping customers paid", `${h.chan} Order #${h.num}`, "", delivery.toFixed(2), 0, 0, 0, delivery.toFixed(2)]) + "\n";
    }
    for (const e of s.expenses || []) {
      if (!inMoneyPeriod(e.date, y)) continue;
      const a = Number(e.amount) || 0;
      csv += csvRow([e.date, "Expense", book.title, e.cat, e.desc, e.receipt || "", 0, 0, a.toFixed(2), 0, -a.toFixed(2)]) + "\n";
    }
  }
  // The shop's own costs (the ones that belong to no single title), card fees included, at their value in the books.
  for (const e of (input.taxCenter?.businessExpenses || []) as Row[]) {
    if (e.voided || !inMoneyPeriod(e.date, y)) continue;
    const a = isExpenseAwaitingRate(e) ? 0 : Number(e.baseAmount || e.amountCAD || e.amount) || 0;
    csv += csvRow([e.date, "Expense", "Business", e.cat, e.desc, e.receipt || "", 0, 0, a.toFixed(2), 0, (-a).toFixed(2)]) + "\n";
  }
  for (const row of serviceLedgerRows(input.serviceSales, y, SHOP_CURRENCY)) {
    if (row.sourceType !== SERVICE_SOURCE && row.sourceType !== MEMBERSHIP_SOURCE) continue;
    const gross = row.baseAmount.toFixed(2);
    const member = row.sourceType === MEMBERSHIP_SOURCE;
    csv += csvRow([row.date, member ? "Membership" : "Booking", member ? "Memberships" : "Bookings", "Sale", row.desc, "", gross, 0, 0, 0, gross]) + "\n";
  }
  // Business drives, one line each. They cost no money by themselves, so they stay out of the profit; what they are
  // worth on the tax return is the line after the summary (mileage.ts).
  const drives = mileageYear(input.taxCenter || null, y);
  for (const d of drives.drives) {
    csv += csvRow([d.date, "Mileage", d.trip || d.stockist || "", "Vehicle (mileage)", `${d.from ? `${d.from} to ${d.to}` : d.to}${d.roundTrip ? " and back" : ""}, ${Math.round(d.total * 10) / 10} ${d.unit}${d.purpose ? ` (${d.purpose})` : ""}`, "", 0, 0, 0, 0, 0]) + "\n";
  }
  csv += `\nSUMMARY FOR ${y},,,,,,,,,\n`;
  for (const bs of fin.bookStats) {
    if ((bs.title === "Bookings" || bs.title === SHIPPING_ROW) && !bs.cogs && !bs.shares) continue;
    csv += csvRow([`${y}-12-31`, "COGS Summary", bs.title, "COGS", "Inventory Recovery", "", 0, bs.cogs.toFixed(2), 0, 0, -bs.cogs.toFixed(2)]) + "\n";
    csv += csvRow([`${y}-12-31`, "Artist Share", bs.title, "Royalty", "Tiered Payout", "", 0, 0, 0, bs.shares.toFixed(2), -bs.shares.toFixed(2)]) + "\n";
  }
  if (drives.deduction) csv += csvRow([`${y}-12-31`, "TAX RETURN ONLY", "", "Vehicle", `${drives.deduction.toFixed(2)} of car use to claim on the return. It is not in the lines above.`, "", 0, 0, 0, 0, 0]) + "\n";
  if (fin.fxWaitingCount) {
    const n = fin.fxWaitingCount;
    csv += csvRow([`${y}-12-31`, "WARNING", "", "", `${n} expense${n === 1 ? " is" : "s are"} still waiting for an exchange rate — counted as 0 in the ${SHOP_CURRENCY} totals, so they are not final.`, "", 0, 0, 0, 0, 0]) + "\n";
  }
  return { text: csv, name: `${fileStem()}_Tax_Report_${y}.csv`, waiting: fin.fxWaitingCount };
}
