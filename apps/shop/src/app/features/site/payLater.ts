// Style › Product page › Pay-over-time line (off by default). Stripe's own messaging element writes the
// plans (Klarna, Afterpay, Affirm): only the ones the shop has switched on in Stripe and the shopper's
// country, currency and price qualify for, so the shop never promises a plan checkout can't offer.
import { platformStripe } from "../../../lib/shopProfile";

const CURRENCIES = ["AUD", "CAD", "CHF", "CZK", "DKK", "EUR", "GBP", "NOK", "NZD", "PLN", "RON", "SEK", "USD"];

/** The key card payments use on this shop (checkout picks it the same way); "" when cards aren't taken through Stripe. */
export function payLaterKey(settings: any): { publishableKey: string; stripeAccount?: string } {
  const none = { publishableKey: "" };
  const payments = settings?.payments;
  if (payments?.square?.enabled || payments?.stripe?.enabled === false) return none;
  const testMode = Boolean(payments?.testMode);
  const platform = platformStripe(testMode);
  if (platform) return { publishableKey: platform.publishableKey, stripeAccount: platform.stripeAccount };
  const key = String((testMode ? payments?.stripe?.testPublicKey : payments?.stripe?.publicKey) || "");
  return key.startsWith(testMode ? "pk_test_" : "pk_live_") ? { publishableKey: key } : none;
}

/** What to ask Stripe about, or null when there is nothing it could offer. `price` is in the shopper's currency. */
export function payLaterAmount(price: number, currency: string): { amount: number; currency: string } | null {
  const amount = Math.round((Number(price) || 0) * 100);
  const code = String(currency || "").toUpperCase();
  return amount > 0 && CURRENCIES.includes(code) ? { amount, currency: code } : null;
}
