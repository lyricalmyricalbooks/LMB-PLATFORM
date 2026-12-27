// The words and rows of Products › Prices by country. Pure; the prices themselves come from shared/countryPrices.
import { settleCommas } from "../typedAmount";
import { COUNTRY_CURRENCIES, ownKey, workedPrice, type CountryCurrency, type CountryPrice, type PriceEnding } from "../../../shared/countryPrices";
import { isGiftCardProduct } from "../../../shared/promotions";
import { shopCurrencyOf } from "../../../shared/shopCurrency";
import { soldAmount } from "../../../shared/soldByAmount";

export const COUNTRY: Record<CountryCurrency, { name: string; sign: string; money: string }> = {
  USD: { name: "United States", sign: "US$", money: "US dollars" },
  EUR: { name: "Europe", sign: "€", money: "euros" },
  GBP: { name: "United Kingdom", sign: "£", money: "British pounds" },
  AUD: { name: "Australia and New Zealand", sign: "A$", money: "Australian dollars" },
  CAD: { name: "Canada", sign: "CA$", money: "Canadian dollars" },
};
/** Every country but the shop's own. */
export const abroad = (home: unknown): CountryCurrency[] => COUNTRY_CURRENCIES.filter((c) => c !== shopCurrencyOf(home));

const TWO = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const local = (code: CountryCurrency, amount: number): string => `${COUNTRY[code].sign}${TWO.format(amount)}`;

export const compared = (percent: number): string => (percent ? `${Math.abs(percent)}% ${percent > 0 ? "more" : "less"}` : "Same as home");
const ENDS: Record<PriceEnding, string> = { whole: ", rounded up", "99": ", ends in .99", "90": ", ends in .90", none: "" };
export const ruleLine = (rule: CountryPrice): string => `${rule.percent ? `${compared(rule.percent)} than at home` : "Same as at home"}${ENDS[rule.ending]}`;
export function ownLine(rule: CountryPrice): string {
  const n = new Set(Object.keys(rule.own).map((k) => k.split(":")[0])).size;
  return n ? `Your own price on ${n} ${n === 1 ? "product" : "products"}` : "";
}

export interface PriceRow { key: string; title: string; size: string; home: number; book: any }
/** Everything with a price that a country can have its own of: a row for the product, and one for each size with a price. */
export function priceRows(books: any[]): PriceRow[] {
  return (books || []).flatMap((book) => {
    if (!book?.id || book.status === "archived" || isGiftCardProduct(book) || book.payWhatYouWant === true || soldAmount(book)) return [];
    const row = (home: unknown, variant?: any): PriceRow[] => (Number(home) > 0 ? [{ key: ownKey(book.id, variant?.id), title: book.title || "Untitled", size: variant?.name || "", home: Number(home), book }] : []);
    return [...row(book.retailPrice), ...(Array.isArray(book.variants) ? book.variants : []).flatMap((v: any) => (v?.id ? row(v.price, v) : []))];
  });
}
export const rowPrice = (row: PriceRow, rate: number, rule: CountryPrice): number => rule.own[row.key] ?? workedPrice(row.home, rate, rule);

/** What the owner typed in a price box: a price of their own, back to the worked-out one, or not a price. */
export function typedPrice(text: string, worked: number): number | null | "wrong" {
  const clean = settleCommas(text);
  if (!clean) return null;
  const n = Math.round(Number(clean) * 100) / 100;
  if (!/^\d*\.?\d*$/.test(clean) || !(n > 0) || n >= 1_000_000) return "wrong";
  return n === worked ? null : n;
}
