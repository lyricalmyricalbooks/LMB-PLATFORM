// What a shopper pays, worked out in the admin with checkout's own rules (shipping profiles, tax by place and by product,
// tax on shipping). For Settings › Shipping and Sales tax › "What would they pay?". Pure; nothing is saved or charged.
// Left out, and said on the window: discounts, live carrier prices and US city and county tax.
import { catalogUnitPrice } from "../CartContext";
import { catalogFulfillmentItems } from "../features/site/checkoutFulfillment";
import { bundleWeightGrams, isGiftCardProduct } from "../features/site/promotions";
import { activeTaxRates, matchTaxRate } from "../features/site/taxRate";
import { chargesTax, discountedLineValues, productTaxGroup, taxPartsByKind, untaxedValue } from "../../shared/taxByKind";
import { taxBookName } from "../../shared/taxBooks";
import { shippingTaxParts, taxWhyLines, type TaxWhy } from "../../shared/taxShipping";
import { parseWeightGrams, quoteShipping } from "../../shared/shippingEngine";
import { profileRatesFor, shipLimits } from "../../shared/shippingLimits";
import { COUNTRIES, findCountry, isCatchAllZone } from "../../shared/shippingZones";
import { productKind } from "../../shared/productOptions";
import { US_LOCAL_COVERED, usStateCode } from "../../shared/usLocalTax";

export type CheckLine = { id: string; variantId?: string; quantity: number };
export type CheckPlace = { country: string; region: string; postal: string };
export type CheckOption = { id: string; name: string; days?: string; shipping: number; tax: number; total: number; why: TaxWhy[] };
export type PriceCheck = {
  items: number;
  /** One per way it can be posted, cheapest first; a single one with no shipping when nothing is posted. */
  options: CheckOption[];
  /** Nothing to post, only collected or delivered nearby, or no shipping price reaches the place. */
  stop: "" | "digital" | "fresh" | "nowhere";
  /** A US address: its city and county can add to the state's rate. */
  localTax: boolean;
  /** Tax is collected, but no rate covers this place. */
  noRate: boolean;
};

const cents = (n: number) => Math.round(n * 100) / 100;

export function unitOf(book: any, variantId?: string): number {
  const variant = variantId ? (book?.variants || []).find((v: any) => v.id === variantId) : null;
  const price = catalogUnitPrice(book, variant);
  const own = Number.isFinite(price) ? price : catalogUnitPrice(book);
  return Number.isFinite(own) ? own : 0;
}

export function checkPrice({ lines, books, place, profiles, settings }: { lines: CheckLine[]; books: any[]; place: CheckPlace; profiles: any[]; settings: any }): PriceCheck {
  const byId = new Map<string, any>(books.map((b) => [b.id, b]));
  const cart = lines.filter((l) => byId.has(l.id) && l.quantity > 0).map((l) => ({ ...l, price: unitOf(byId.get(l.id), l.variantId) }));
  const items = cents(cart.reduce((sum, l) => sum + l.price * l.quantity, 0));
  const catalog = catalogFulfillmentItems(cart, byId) || [];
  const posted = cart.filter((_l, i) => catalog[i]?.physical);
  const limits = shipLimits(posted.map((l) => byId.get(l.id)));

  const taxedLines = cart.filter((l) => !isGiftCardProduct(byId.get(l.id)));
  const values = discountedLineValues(taxedLines, 0, null, (id) => byId.get(id));
  const charged = (l: CheckLine) => chargesTax(byId.get(l.id));
  const rates = activeTaxRates<any>(settings);
  const taxable = Math.max(0, taxedLines.reduce((sum, l) => sum + l.price * l.quantity, 0) - untaxedValue(taxedLines, taxedLines, values, charged));
  const parts = taxPartsByKind(taxedLines.map((l, i) => ({ kind: productKind(byId.get(l.id)), group: productTaxGroup(byId.get(l.id)), value: charged(l) ? values[i] : 0 })), taxable, rates,
    (set) => matchTaxRate(set, place.country, place.region));
  const option = (id: string, name: string, shipping: number, days?: string): CheckOption => {
    const onShipping = shippingTaxParts(parts, shipping, settings?.taxes?.setup, place.country, place.region);
    const tax = cents([...parts, ...onShipping].reduce((sum, p) => sum + p.amount, 0));
    return { id, name, days, shipping, tax, total: cents(items + shipping + tax), why: taxWhyLines(parts, onShipping, taxBookName).filter((l) => l.cents > 0) };
  };

  const quotes = posted.length ? profileRatesFor(quoteShipping(posted.map((l) => {
    const book = byId.get(l.id);
    const variant = l.variantId ? (book.variants || []).find((v: any) => v.id === l.variantId) : null;
    return { price: l.price, quantity: l.quantity, shippingProfileId: book.shippingProfileId || null, weightGrams: parseWeightGrams(variant?.weight) ?? parseWeightGrams(book.weight) ?? bundleWeightGrams(book, byId) };
  }), { country: place.country, state: place.region, zip: place.postal }, profiles).filter((q) => q.type !== "pickup"), limits) : [];
  const stop = !cart.length ? "" : !posted.length ? "digital" : limits.perishable ? "fresh" : quotes.length ? "" : "nowhere";
  const state = findCountry(place.country)?.code === "US" ? usStateCode(place.region) : "";
  return {
    items, stop,
    options: quotes.length ? quotes.map((q) => option(q.id, q.name, q.price, q.deliveryDays)) : stop === "digital" ? [option("none", "Nothing to post", 0)] : [],
    localTax: !!state && US_LOCAL_COVERED.has(state) && parts.some((p) => (p.rate as any)?.auto && Number(p.rate?.rate) > 0),
    noRate: rates.length > 0 && taxable > 0 && parts.every((p) => !p.rate),
  };
}

/** One place for each zone these products ship to, for a look at the same order elsewhere: [zone's name, a country in it]. */
export function placesToCompare(lines: CheckLine[], books: any[], profiles: any[]): { name: string; country: string }[] {
  const used = lines.map((l) => books.find((b) => b.id === l.id)?.shippingProfileId);
  const general = profiles.find((p) => p.id === "general-profile") || profiles[0];
  const mine = [...new Set(used.map((id) => profiles.find((p) => p.id === id) || general).filter(Boolean))];
  const zones = mine.flatMap((p: any) => p.zones || []);
  const named = new Set(zones.flatMap((z: any) => (z.countries || []).map((c: unknown) => findCountry(c)?.code)).filter(Boolean));
  const out = new Map<string, { name: string; country: string }>();
  for (const zone of zones) {
    const all = isCatchAllZone(zone);
    const country = all ? COUNTRIES.find((c) => c.code === "GB" && !named.has("GB")) || COUNTRIES.find((c) => !named.has(c.code) && c.continent === "Europe") : findCountry((zone.countries || [])[0]);
    if (country && !out.has(country.code)) out.set(country.code, { name: all ? "Everywhere else" : String(zone.name || country.name), country: country.name });
  }
  return [...out.values()].slice(0, 6);
}
