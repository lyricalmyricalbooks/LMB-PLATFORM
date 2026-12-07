export interface CountryStarterDefaults {
  country: string;
  currency: string;
  shippingZoneName: string;
  flatRateCents: number;
  freeOverCents: number;
  taxGuidance: string;
}

export interface GoLiveCheckItem {
  id: "items" | "shipping" | "payments" | "policies" | "contact";
  label: string;
  ok: boolean;
  fix: string;
}

export interface GoLiveGateResult {
  canGoLive: boolean;
  passedCount: number;
  totalCount: number;
  blockers: string[];
  checks: GoLiveCheckItem[];
}

const DEFAULTS_BY_COUNTRY: Record<string, CountryStarterDefaults> = {
  CA: {
    country: "CA",
    currency: "CAD",
    shippingZoneName: "Canada",
    flatRateCents: 1000,
    freeOverCents: 7500,
    taxGuidance: "Add GST/HST or provincial tax in Settings when you register.",
  },
  US: {
    country: "US",
    currency: "USD",
    shippingZoneName: "United States",
    flatRateCents: 700,
    freeOverCents: 6000,
    taxGuidance: "Set state sales tax in Settings for states where you collect tax.",
  },
  GB: {
    country: "GB",
    currency: "GBP",
    shippingZoneName: "United Kingdom",
    flatRateCents: 500,
    freeOverCents: 5000,
    taxGuidance: "Include VAT settings in Tax if your press is VAT-registered.",
  },
  AU: {
    country: "AU",
    currency: "AUD",
    shippingZoneName: "Australia",
    flatRateCents: 1000,
    freeOverCents: 8000,
    taxGuidance: "Turn on GST in Settings if your business is GST-registered.",
  },
};

/**
 * Returns country-matched out-of-the-box currency, starter shipping, and tax defaults.
 */
export function starterDefaultsForCountry(country?: string | null): CountryStarterDefaults {
  const code = String(country || "CA").trim().toUpperCase();
  if (DEFAULTS_BY_COUNTRY[code]) return DEFAULTS_BY_COUNTRY[code];
  return {
    country: code || "CA",
    currency: "CAD",
    shippingZoneName: "Domestic",
    flatRateCents: 1000,
    freeOverCents: 7500,
    taxGuidance: "Review your local sales tax settings before going live.",
  };
}

/**
 * Evaluates the 5-point Go-Live Gate so no shop goes live missing items, shipping, payments, or policies.
 */
export function evaluateGoLiveGate(input: {
  publishedItemsWithPriceAndPhoto: number;
  hasShippingOrPickup: boolean;
  paymentsConnected: boolean;
  policiesReviewed: boolean;
  contactEmailConfirmed: boolean;
  isServicesShop?: boolean;
}): GoLiveGateResult {
  const checks: GoLiveCheckItem[] = [
    {
      id: "items",
      label: input.isServicesShop ? "At least 1 active service to book" : "At least 1 live item with price and photo",
      ok: input.publishedItemsWithPriceAndPhoto >= 1,
      fix: input.isServicesShop ? "Add and turn on at least one service in Calendar." : "Publish at least one item with a price and photo.",
    },
    {
      id: "shipping",
      label: input.isServicesShop ? "Opening hours and booking window set" : "Shipping rate or local pickup set",
      ok: input.hasShippingOrPickup === true,
      fix: input.isServicesShop ? "Set your opening hours in Calendar." : "Add a shipping price or turn on local pickup in Shipping.",
    },
    {
      id: "payments",
      label: "Payments connected",
      ok: input.paymentsConnected === true,
      fix: "Connect Stripe or Square in Payments to accept real cards.",
    },
    {
      id: "policies",
      label: "Shop policies reviewed",
      ok: input.policiesReviewed === true,
      fix: "Check your shipping, returns, and privacy pages in Settings.",
    },
    {
      id: "contact",
      label: "Contact email confirmed",
      ok: input.contactEmailConfirmed === true,
      fix: "Add your shop's contact email in Settings so buyers can reach you.",
    },
  ];

  const passedCount = checks.filter((c) => c.ok).length;
  const blockers = checks.filter((c) => !c.ok).map((c) => c.fix);
  return {
    canGoLive: blockers.length === 0,
    passedCount,
    totalCount: checks.length,
    blockers,
    checks,
  };
}

/**
 * Returns a plain-English practice-mode vs live-payments status banner for admin headers.
 */
export function practiceModeBanner(opts: {
  practiceMode: boolean;
  paymentsConnected: boolean;
  providerName?: string;
}): { tone: "info" | "success" | "warning"; title: string; actionLabel: string } {
  const provider = opts.providerName || "Stripe";
  if (!opts.practiceMode && opts.paymentsConnected) {
    return {
      tone: "success",
      title: `Live payments on with ${provider} — your shop is ready for real orders.`,
      actionLabel: "Open Payments",
    };
  }
  if (opts.paymentsConnected) {
    return {
      tone: "warning",
      title: `${provider} is connected, and your shop is still in practice mode.`,
      actionLabel: "Switch to live",
    };
  }
  return {
    tone: "info",
    title: `Practice mode — connect ${provider} or Square when you are ready to accept real cards.`,
    actionLabel: "Connect payments",
  };
}
