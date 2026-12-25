// Display & Stripe minor-unit helpers for multi-currency support (including zero-decimal currencies like JPY).
// Pure: no Firebase, no DOM, no network.

/** What shoppers can see prices in: exactly what checkout can charge (functions/paymentGuards.js CHECKOUT_CURRENCIES).
 *  No yen: the server counts in hundredths everywhere, so a yen order would be charged a hundred times over. */
export const SUPPORTED_DISPLAY_CURRENCIES = ["CAD", "USD", "EUR", "GBP", "AUD"] as const;
export type DisplayCurrency = (typeof SUPPORTED_DISPLAY_CURRENCIES)[number];

const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "CLP", "PYG", "UGX", "ISK"]);

export function isZeroDecimalCurrency(code: string): boolean {
  return ZERO_DECIMAL.has(String(code || "").trim().toUpperCase());
}

/** Converts a major currency amount to Stripe minor units (e.g., 1500 JPY -> 1500, 15.00 CAD -> 1500). */
export function toStripeMinorUnits(amount: number, currency: string): number {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return isZeroDecimalCurrency(currency) ? Math.round(num) : Math.round(num * 100);
}

/** Formats a numeric amount cleanly with 0 decimals for zero-decimal currencies and 2 decimals otherwise. */
export function formatCurrencyAmount(amount: number, currency: string): string {
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return isZeroDecimalCurrency(currency) ? String(Math.round(num)) : num.toFixed(2);
}
