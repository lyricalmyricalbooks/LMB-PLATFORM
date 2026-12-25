// Prices by country (an extra feature, Settings › General › Extra features). Everything in the shop is priced and kept in
// the shop's own currency; a shopper browsing in another one sees and pays it converted at the day's rate. With this on,
// the owner decides more for each currency: a percentage up or down, how prices end, and their own price on a product.
//
// One rule for the shop and the server (`priceOrder`): `priceBookFor` gives the product a shop-currency price that
// converts to exactly the price the owner chose. So bags, discounts, tax, emails and the books all carry on in the shop's
// own currency, and what is recorded for a sale is what it was really worth. Pure: no Firebase, no page.
import { extraOn } from "./extraFeatures";
import { isGiftCardProduct } from "./promotions";
import { shopCurrencyOf } from "./shopCurrency";
import { soldAmount } from "./soldByAmount";

export const COUNTRY_CURRENCIES = ["USD", "EUR", "GBP", "AUD", "CAD"] as const;
export type CountryCurrency = (typeof COUNTRY_CURRENCIES)[number];
/** How a worked-out price ends. Always up, never down, so a price is never less than the owner's percentage asked for. */
export const PRICE_ENDINGS = ["whole", "99", "90", "none"] as const;
export type PriceEnding = (typeof PRICE_ENDINGS)[number];
export const MIN_PERCENT = -50;
export const MAX_PERCENT = 100;
/** The most prices of their own one country can hold: they travel with the shop's public settings. */
export const MAX_OWN_PRICES = 500;

export interface CountryPrice { on: boolean; percent: number; ending: PriceEnding; own: Record<string, number> }
export type CountryPrices = Partial<Record<CountryCurrency, CountryPrice>>;
/** The country a product was priced for, on the product (and on a bag line) once it was. */
export type PricedFor = { currency: string; rate: number };

/** The key of a product's own price, or one size's. */
export const ownKey = (bookId: string, variantId?: string | null): string => (variantId ? `${bookId}:${variantId}` : bookId);

export function cleanCountryPrice(raw: any): CountryPrice {
  const percent = Math.round(Number(raw?.percent));
  const own: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw?.own || {}).slice(0, MAX_OWN_PRICES)) {
    const n = Math.round(Number(value) * 100) / 100;
    if (key && Number.isFinite(n) && n > 0 && n < 1_000_000) own[key] = n;
  }
  return {
    on: raw?.on === true,
    percent: Number.isFinite(percent) ? Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, percent)) : 0,
    ending: PRICE_ENDINGS.includes(raw?.ending) ? raw.ending : "none",
    own,
  };
}

/** The rule for shoppers in this currency, or null when they pay the shop's own prices at the day's rate. */
export function countryPriceFor(settings: any, currency: unknown, home: unknown): CountryPrice | null {
  const code = String(currency || "").toUpperCase() as CountryCurrency;
  if (!extraOn(settings, "countries") || code === shopCurrencyOf(home) || !COUNTRY_CURRENCIES.includes(code)) return null;
  const raw = settings.countryPrices?.[code];
  return raw?.on === true ? cleanCountryPrice(raw) : null;
}

/** An amount brought up to the ending the owner chose. Under 1 it stays as worked out: a 30p sticker isn't sold for a pound. */
export function endPrice(amount: number, ending: PriceEnding): number {
  const cents = Math.round(amount * 100);
  if (ending === "none" || cents < 100) return cents / 100;
  const last = ending === "whole" ? 0 : Number(ending);
  const up = Math.ceil((cents - last) / 100) * 100 + last;
  return up / 100;
}

/** What a home price becomes in this currency, before any price of its own. */
export const workedPrice = (homePrice: number, rate: number, rule: Pick<CountryPrice, "percent" | "ending">): number =>
  (homePrice > 0 ? endPrice(homePrice * rate * (1 + rule.percent / 100), rule.ending) : 0);

/** Four decimals: enough for the price to convert back to the exact cent, whichever way the rate goes. */
const backHome = (local: number, rate: number) => Math.round((local / rate) * 10_000) / 10_000;
/** A shop-currency price for one: to the cent, or finer for a product priced for another country (see backHome). */
export const unitPrice = (amount: number, book?: any): number => (book?.pricedFor ? Math.round(amount * 10_000) / 10_000 : Math.round(amount * 100) / 100);

const typed = (value: unknown) => value !== undefined && value !== null && value !== "" && Number.isFinite(Number(value));

function pair(regular: number, sale: unknown, rate: number, rule: CountryPrice, own: number | undefined) {
  const local = own ?? workedPrice(regular, rate, rule);
  const price = regular > 0 ? backHome(local, rate) : regular;
  if (!typed(sale) || !(Number(sale) > 0) || !(regular > 0)) return { price, sale };
  // A sale takes the same share off here as it does at home. An ending that would swallow it is left out.
  const cut = local * (Number(sale) / regular);
  const ended = endPrice(cut, rule.ending);
  return { price, sale: backHome(ended < local || Number(sale) >= regular ? ended : Math.round(cut * 100) / 100, rate) };
}

/**
 * The product as shoppers in this currency buy it. The same object comes back when nothing changes for them: the shop's
 * own currency, a country that is off, a gift card (always its face value) or a price the buyer chooses.
 */
export function priceBookFor<T>(book: T, bookId: string, settings: any, currency: unknown, rate: number, home: unknown): T {
  const b = book as any;
  const rule = b && countryPriceFor(settings, currency, home);
  if (!rule || !(rate > 0) || isGiftCardProduct(b) || b.payWhatYouWant === true) return book;
  const pricedFor: PricedFor = { currency: String(currency).toUpperCase(), rate };
  // Sold by the metre or the gram: the price is one small step's, so it only takes the percentage.
  if (soldAmount(b)) {
    const up = (n: unknown) => (typed(n) ? Math.round(Number(n) * (100 + rule.percent) * 100) / 10_000 : n);
    return { ...b, retailPrice: up(b.retailPrice), ...(b.salePrice === undefined ? {} : { salePrice: up(b.salePrice) }), pricedFor };
  }
  const regular = Number(b.retailPrice);
  const main = Number.isFinite(regular) ? pair(regular, b.salePrice, rate, rule, rule.own[ownKey(bookId)]) : null;
  const share = main && regular > 0 ? main.price / regular : 1;
  return {
    ...b,
    ...(main ? { retailPrice: main.price, ...(b.salePrice === undefined ? {} : { salePrice: main.sale }) } : {}),
    // The "was" price of a sale is read from these, so they move with the price.
    ...(Array.isArray(b.priceHistory) && share !== 1 ? { priceHistory: b.priceHistory.map((h: any) => (typeof h?.price === "number" ? { ...h, price: backHome(h.price * share * rate, rate) } : h)) } : {}),
    ...(Array.isArray(b.variants) ? {
      variants: b.variants.map((v: any) => {
        if (!v || !typed(v.price)) return v;
        const p = pair(Number(v.price), v.salePrice, rate, rule, rule.own[ownKey(bookId, v.id)]);
        return { ...v, price: p.price, ...(v.salePrice === undefined ? {} : { salePrice: p.sale }) };
      }),
    } : {}),
    pricedFor,
  };
}

/** What Stripe takes to change money into the shop's currency, on top of its card fee (stripe.com, checked 24 December 2026). */
export const conversionPercent = (home: unknown): number => (shopCurrencyOf(home) === "USD" ? 1 : 2);
/** What a sale in another currency brings in once it is changed, before the usual card fee. */
export const reachesYou = (local: number, rate: number, home: unknown): number => Math.round((local / rate) * (100 - conversionPercent(home))) / 100;
