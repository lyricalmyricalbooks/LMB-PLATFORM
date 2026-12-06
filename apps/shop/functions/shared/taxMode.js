// GENERATED from src/shared/taxMode.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Tax registration gate & opt-in automatic tax mode (WordPress parity Phase 5, round-2 gaps 5.3).
// Compiled to functions/shared/taxMode.js via `pnpm run build:shared`.
Object.defineProperty(exports, "__esModule", { value: true });
exports.isTaxRegistered = isTaxRegistered;
exports.taxModeOf = taxModeOf;
exports.shouldUseStripeAutomaticTax = shouldUseStripeAutomaticTax;
function isTaxRegistered(settings) {
    // Existing shops without the explicit flag stay registered so live tax rules never silently drop to $0.
    return settings?.taxes?.registered !== false;
}
function taxModeOf(settings) {
    return settings?.taxes?.taxMode === "stripe_tax" ? "stripe_tax" : "presets";
}
function shouldUseStripeAutomaticTax(settings) {
    return isTaxRegistered(settings) && taxModeOf(settings) === "stripe_tax";
}
