// The tax on an invoice or quote follows the Sales tax answers (Sales tax + Tax centre plan, step 3, 5 December 2026):
// the customer's place picks the rate, the same rate checkout charges there; a shop that doesn't collect tax gets none.
import { matchTaxRate, taxCollectionOn } from "../../features/site/taxRate";
import { US_SHOP } from "../moneySign";

export type InvoiceTax = { collecting: boolean; rate: string; place: string };

/** The rate for a customer in `region` (`country` blank = the shop's own), or "" when no rate covers the place. */
export function invoiceTaxFor(settings: any, country: string, region: string): InvoiceTax {
  const collecting = taxCollectionOn(settings) && (settings?.taxes?.rates || []).length > 0;
  if (!collecting) return { collecting: false, rate: "", place: "" };
  const general = (settings?.taxes?.rates || []).filter((r: any) => !r.kinds?.length);
  const matched = matchTaxRate(general, country.trim() || (US_SHOP ? "United States" : "Canada"), region) as any;
  return { collecting: true, rate: matched ? String(Number(matched.rate)) : "", place: matched ? String(matched.region || matched.country || "") : "" };
}

export type ResaleState = "none" | "valid" | "soon" | "expired";

/**
 * A stockist's resale certificate (Sales tax plan, choice E): a shop that buys to resell gives its number, and invoices to
 * it carry no sales tax while the certificate is good. No expiry date means it doesn't expire; "soon" is 30 days or less.
 * `today` is YYYY-MM-DD.
 */
export function resaleCertificate(store: { resaleNumber?: unknown; resaleExpires?: unknown } | null | undefined, today: string):
  { state: ResaleState; number: string; expires: string } {
  const number = String(store?.resaleNumber ?? "").trim();
  const expires = /^\d{4}-\d{2}-\d{2}$/.test(String(store?.resaleExpires ?? "")) ? String(store!.resaleExpires) : "";
  if (!number) return { state: "none", number: "", expires };
  if (!expires) return { state: "valid", number, expires };
  if (expires < today) return { state: "expired", number, expires };
  const days = (Date.parse(`${expires}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  return { state: days <= 30 ? "soon" : "valid", number, expires };
}

/**
 * Tax on in-person sales (till, fairs, stockists) from the Sales tax answers (plan step 3, choice D): the rate where the
 * shop is, inside the prices. `own` is the setting saved in the Tax centre, which wins; a shop that answered "Not yet"
 * has none at all. Null = no tax on in-person sales.
 */
export function inPersonTaxFrom(settings: any, own: { rate?: unknown; bookName?: unknown; included?: unknown } | null | undefined):
  { rate: string; bookName: string; included: boolean; fromAnswers: boolean } | null {
  if (settings?.taxes?.setup && settings.taxes.setup.registered === false) return null;
  if (own && String(own.rate ?? "").trim() !== "") return { rate: String(own.rate), bookName: String(own.bookName || ""), included: own.included !== false, fromAnswers: false };
  if (!settings) return null;
  const place = settings.location || {};
  const home = invoiceTaxFor(settings, String(place.country || ""), String(place.state || ""));
  if (!home.collecting || !home.rate) return null;
  const rate = (settings.taxes.rates || []).find((r: any) => !r.kinds?.length && String(r.region || "") === home.place);
  return { rate: home.rate, bookName: String(rate?.bookName || ""), included: true, fromAnswers: true };
}
