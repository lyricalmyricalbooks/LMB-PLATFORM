// GENERATED from src/shared/zeroDecimalCurrency.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Display & Stripe minor-unit helpers for multi-currency support (including zero-decimal currencies like JPY).
// Pure: no Firebase, no DOM, no network.
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUPPORTED_DISPLAY_CURRENCIES = void 0;
exports.isZeroDecimalCurrency = isZeroDecimalCurrency;
exports.toStripeMinorUnits = toStripeMinorUnits;
exports.formatCurrencyAmount = formatCurrencyAmount;
/** What shoppers can see prices in: exactly what checkout can charge (functions/paymentGuards.js CHECKOUT_CURRENCIES).
 *  No yen: the server counts in hundredths everywhere, so a yen order would be charged a hundred times over. */
exports.SUPPORTED_DISPLAY_CURRENCIES = ["CAD", "USD", "EUR", "GBP", "AUD"];
const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "CLP", "PYG", "UGX", "ISK"]);
function isZeroDecimalCurrency(code) {
    return ZERO_DECIMAL.has(String(code || "").trim().toUpperCase());
}
/** Converts a major currency amount to Stripe minor units (e.g., 1500 JPY -> 1500, 15.00 CAD -> 1500). */
function toStripeMinorUnits(amount, currency) {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0)
        return 0;
    return isZeroDecimalCurrency(currency) ? Math.round(num) : Math.round(num * 100);
}
/** Formats a numeric amount cleanly with 0 decimals for zero-decimal currencies and 2 decimals otherwise. */
function formatCurrencyAmount(amount, currency) {
    const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    return isZeroDecimalCurrency(currency) ? String(Math.round(num)) : num.toFixed(2);
}
