// Accrued sales and costs come from the same period as the export.
import { financialPeriod } from "@stockroom/financial-period.js";
import { roundCents } from "@stockroom/money.js";
import { csvRow } from "@stockroom/csv.js";
import { fileStem } from "@stockroom/shop-profile.js";
import { mileageYear } from "./mileage";
import { OTHER_SALES, SERVICE_SOURCE, serviceLedgerRows } from "./serviceSales";
import type { TaxSeasonInput } from "./taxSeason";
import { SHOP_CURRENCY } from "../moneySign";

/** Delivery customers paid for, as a line of its own among the titles. */
export const SHIPPING_ROW = "Shipping customers paid";
export type BookYear = { id?: string; title: string; units: number; revenue: number; unitCost: number; cogs: number; shares: number; net: number };
/** `services`: the part of `revenue` that came from bookings; `shipping`: the part customers paid for delivery. `fees`: the part of `opex` that is card fees. */
export type YearFigures = { revenue: number; services: number; shipping: number; fees: number; cogs: number; opex: number; shares: number; profit: number; bookStats: BookYear[]; missingReceiptsCount: number; fxWaitingCount: number };

export function yearFigures(input: TaxSeasonInput, year: number | string): YearFigures {
  const y = String(year);
  const period = financialPeriod(input, y, SHOP_CURRENCY);
  return figuresWithServices(input, y, period);
}

export function figuresWithServices(input: TaxSeasonInput, y: string, period: ReturnType<typeof financialPeriod>) {
  const fees = period.expenses.filter(row => row.cat === "Sales Processing Fees").reduce((sum, row) => sum + row.baseAmount, 0);
  const r: YearFigures = { revenue: period.revenue, services: 0, shipping: period.shipping, fees: roundCents(fees),
    cogs: period.cogs, opex: period.opex, shares: period.shares, profit: period.profit, bookStats: [...period.bookStats],
    missingReceiptsCount: period.missingReceiptsCount, fxWaitingCount: period.fxWaitingCount };
  // What customers paid for delivery is income, as in the ledger; the postage it pays for is among the costs.
  if (r.shipping) {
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
  // Memberships, tickets and rentals: each payment is revenue (no cost of goods, no artist share).
  for (const way of OTHER_SALES) {
    const paid = serviceLedgerRows(input.serviceSales, y, SHOP_CURRENCY).filter((row) => row.sourceType === way.source);
    if (!paid.length) continue;
    const revenue = paid.reduce((sum, row) => sum + row.baseAmount, 0);
    r.revenue += revenue;
    r.bookStats.push({ title: way.name, units: paid.filter((row) => !row.refund).length, revenue, unitCost: 0, cogs: 0, shares: 0, net: revenue });
  }
  r.revenue = roundCents(r.revenue);
  r.profit = roundCents(r.revenue - r.cogs - r.opex - r.shares);
  return r;
}

/** The "Tax report" spreadsheet for `year`. */
export function yearReportCsv(input: TaxSeasonInput, year: number | string): { text: string; name: string; waiting: number } {
  const y = String(year);
  const period = financialPeriod(input, y, SHOP_CURRENCY);
  const fin = figuresWithServices(input, y, period);
  const titles = new Map(period.bookStats.map(book => [book.id, book.title]));
  let csv = "Date,Type,Book/Source,Category,Description,Receipt URL,Revenue,COGS,Expense,Maker Payout,Net\n";
  for (const row of period.rows) {
    const title = titles.get(row.sourceId) || "Business";
    const amount = row.baseAmount.toFixed(2);
    if (row.sourceType === "sale" || row.sourceType === "shippingIncome") {
      const sale = row.sourceType === "sale";
      csv += csvRow([row.date, sale ? "Order" : "Shipping", title, sale ? "Sale" : SHIPPING_ROW,
        sale ? `${row.record.chan} Order #${row.ref}` : row.desc, "", amount, 0, 0, 0, amount]) + "\n";
    } else if (row.sourceType === "bookExpense" || row.sourceType === "businessExpense") {
      csv += csvRow([row.date, "Expense", title, row.cat, row.record.desc, row.receipt || "", 0, 0, amount, 0, (-row.baseAmount).toFixed(2)]) + "\n";
    }
  }
  for (const row of serviceLedgerRows(input.serviceSales, y, SHOP_CURRENCY)) {
    const other = OTHER_SALES.find((way) => way.source === row.sourceType);
    if (row.sourceType !== SERVICE_SOURCE && !other) continue;
    const gross = row.baseAmount.toFixed(2);
    csv += csvRow([row.date, other ? other.one : "Booking", other ? other.name : "Bookings", "Sale", row.desc, "", gross, 0, 0, 0, gross]) + "\n";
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
    csv += csvRow([`${y}-12-31`, "Maker Share", bs.title, "Royalty", "Tiered Payout", "", 0, 0, 0, bs.shares.toFixed(2), -bs.shares.toFixed(2)]) + "\n";
  }
  if (drives.deduction) csv += csvRow([`${y}-12-31`, "TAX RETURN ONLY", "", "Vehicle", `${drives.deduction.toFixed(2)} of car use to claim on the return. It is not in the lines above.`, "", 0, 0, 0, 0, 0]) + "\n";
  if (fin.fxWaitingCount) {
    const n = fin.fxWaitingCount;
    csv += csvRow([`${y}-12-31`, "WARNING", "", "", `${n} amount${n === 1 ? " is" : "s are"} still waiting for an exchange rate — counted as 0 in the ${SHOP_CURRENCY} totals, so they are not final.`, "", 0, 0, 0, 0, 0]) + "\n";
  }
  return { text: csv, name: `${fileStem()}_Tax_Report_${y}.csv`, waiting: fin.fxWaitingCount };
}
