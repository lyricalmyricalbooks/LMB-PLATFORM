// Per-product Subscribe & Save rules (WordPress parity Phase 5): pure pricing, cadence, and Stripe interval mapping.
// Compiled to functions/shared/productSubscriptions.js via `pnpm run build:shared`.

export type SubscriptionInterval = "2w" | "1m" | "2m" | "3m";

export type ProductSubscriptionConfig = {
  enabled: boolean;
  intervals: SubscriptionInterval[];
  discountPercent: number;
};

export const SUBSCRIPTION_INTERVALS: readonly SubscriptionInterval[] = ["2w", "1m", "2m", "3m"];

export const INTERVAL_LABELS: Record<SubscriptionInterval, { en: string; fr: string }> = {
  "2w": { en: "Every 2 weeks", fr: "Toutes les 2 semaines" },
  "1m": { en: "Every month", fr: "Chaque mois" },
  "2m": { en: "Every 2 months", fr: "Tous les 2 mois" },
  "3m": { en: "Every 3 months", fr: "Tous les 3 mois" },
};

export const STRIPE_INTERVALS: Record<SubscriptionInterval, { interval: "week" | "month"; interval_count: number }> = {
  "2w": { interval: "week", interval_count: 2 },
  "1m": { interval: "month", interval_count: 1 },
  "2m": { interval: "month", interval_count: 2 },
  "3m": { interval: "month", interval_count: 3 },
};

export function cleanProductSubscription(raw: unknown): ProductSubscriptionConfig {
  if (!raw || typeof raw !== "object") {
    return { enabled: false, intervals: ["1m"], discountPercent: 0 };
  }
  const src = raw as Record<string, unknown>;
  const enabled = src.enabled === true;
  const rawIntervals = Array.isArray(src.intervals) ? src.intervals : [];
  const intervals = SUBSCRIPTION_INTERVALS.filter((i) => rawIntervals.includes(i));
  const pct = Number(src.discountPercent);
  const discountPercent = Number.isFinite(pct) ? Math.max(0, Math.min(50, Math.round(pct))) : 0;
  return {
    enabled,
    intervals: intervals.length ? intervals : ["1m"],
    discountPercent,
  };
}

export function subscriptionUnitPrice(basePrice: number, config: ProductSubscriptionConfig | null | undefined): number {
  const base = Number(basePrice);
  if (!Number.isFinite(base) || base < 0) return NaN;
  if (!config?.enabled || !config.discountPercent) return Math.round(base * 100) / 100;
  const discounted = base * (1 - config.discountPercent / 100);
  return Math.max(0, Math.round(discounted * 100) / 100);
}
