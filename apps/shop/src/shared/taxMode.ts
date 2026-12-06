// Tax registration gate & opt-in automatic tax mode (WordPress parity Phase 5, round-2 gaps 5.3).
// Compiled to functions/shared/taxMode.js via `pnpm run build:shared`.

export type TaxMode = "presets" | "stripe_tax";

export function isTaxRegistered(settings: any): boolean {
  // Existing shops without the explicit flag stay registered so live tax rules never silently drop to $0.
  return settings?.taxes?.registered !== false;
}

export function taxModeOf(settings: any): TaxMode {
  return settings?.taxes?.taxMode === "stripe_tax" ? "stripe_tax" : "presets";
}

export function shouldUseStripeAutomaticTax(settings: any): boolean {
  return isTaxRegistered(settings) && taxModeOf(settings) === "stripe_tax";
}
