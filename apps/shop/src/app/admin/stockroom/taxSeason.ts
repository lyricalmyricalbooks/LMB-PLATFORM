import { taxSeasonFile } from "@stockroom/tax-season.js";
import { expenseValue } from "@stockroom/sale-fx.js";
import { SHOP_CURRENCY } from "../moneySign";
import type { ServiceSale } from "./serviceSales";
export { artistEarningsInYear } from "@stockroom/financial-period.js";

type Row = Record<string, any>;
/** `serviceSales`: what the shop's bookings brought in (serviceSales.ts), counted as sales in the year figures. */
export type TaxSeasonInput = { books: Row[]; states: Record<string, Row>; taxCenter: Row | null; fxRateCache: Record<string, number>; serviceSales?: ServiceSale[];
  /** The tax on one in-person sale and the rates in words (inPersonTax.ts withTaxInUse), for the year file. */
  saleTax?: (row: Row) => { rate: number; name: string; included: boolean } | null; saleTaxWords?: string; saleTaxIncluded?: boolean };

export function isExpenseAwaitingRate(e: Row | null | undefined): boolean {
  return !!e && expenseValue(e, {}, SHOP_CURRENCY).missing;
}

export type TaxSeasonFile = { text: string; name: string; waiting: number; unconverted: Array<{ title: string; cur: string }> };

/** The export for `year` ("all" for every year). `pressName` heads the file; `today` is its date. */
export function taxSeasonExport(input: TaxSeasonInput, year: string, { pressName, today }: { pressName: string; today: string }): TaxSeasonFile {
  return taxSeasonFile(input, year, { pressName, today }, SHOP_CURRENCY);
}
