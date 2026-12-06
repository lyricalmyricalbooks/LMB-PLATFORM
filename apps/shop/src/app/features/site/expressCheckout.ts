import { walletChoice, type WalletSwitches } from "./walletChoice";

export type ExpressCheckoutSource = "pdp" | "cart" | "checkout";

export type ExpressCheckoutEligibilityInput = {
  stripeEnabled: boolean;
  hostedSquare?: boolean;
  hasItems: boolean;
  totalCents: number;
  hasMissingRequiredAddOn?: boolean;
  walletSwitches?: WalletSwitches;
};

export type ExpressCheckoutEligibility = {
  eligible: boolean;
  applePay: boolean;
  googlePay: boolean;
  reason?: string;
};

/**
 * Determines whether 1-click wallet express checkout (Apple Pay / Google Pay)
 * can be offered for the current item/bag/checkout state.
 */
export function canExpressCheckout(input: ExpressCheckoutEligibilityInput): ExpressCheckoutEligibility {
  const wallets = walletChoice(input.walletSwitches);
  const applePay = wallets.applePay === "auto";
  const googlePay = wallets.googlePay === "auto";

  if (!input.stripeEnabled || input.hostedSquare) {
    return { eligible: false, applePay, googlePay, reason: "wallet_unavailable" };
  }
  if (!applePay && !googlePay) {
    return { eligible: false, applePay: false, googlePay: false, reason: "wallets_disabled" };
  }
  if (!input.hasItems || !Number.isFinite(input.totalCents) || input.totalCents <= 0) {
    return { eligible: false, applePay, googlePay, reason: "empty_or_zero" };
  }
  if (input.hasMissingRequiredAddOn) {
    return { eligible: false, applePay, googlePay, reason: "missing_required_addon" };
  }
  return { eligible: true, applePay, googlePay };
}

export type ExpressLineItem = {
  id: string;
  title: string;
  variantId?: string | null;
  variantName?: string | null;
  price: number;
  quantity: number;
  addOns?: Array<{ id: string; label: string; price: number; text?: string }>;
  digital?: boolean;
};

/** Builds a normalized express checkout line item from a catalog product and variant. */
export function expressItemFromBook(
  book: any,
  variant: any = null,
  quantity = 1,
  addOns: Array<{ id: string; label: string; price: number; text?: string }> = [],
): ExpressLineItem {
  const qty = Math.max(1, Math.min(99, Math.floor(Number(quantity) || 1)));
  const rawPrice = variant && Number.isFinite(Number(variant.price)) ? Number(variant.price) : Number(book?.price || 0);
  const price = Math.max(0, Math.round(rawPrice * 100) / 100);
  const format = String(variant?.format || book?.format || "").toLowerCase();
  const digital = Boolean(
    book?.isDigital ||
    variant?.isDigital ||
    /digital|e-?book|epub|pdf|audiobook/.test(format),
  );
  return {
    id: String(book?.id || ""),
    title: String(book?.title || ""),
    ...(variant?.id ? { variantId: String(variant.id) } : {}),
    ...(variant?.name ? { variantName: String(variant.name) } : {}),
    price,
    quantity: qty,
    ...(addOns.length ? { addOns } : {}),
    digital,
  };
}

/** Builds a validated express checkout intent payload for PDP, Cart Drawer, or Checkout. */
export function buildExpressCheckoutPayload(opts: {
  items: ExpressLineItem[];
  currency: string;
  source: ExpressCheckoutSource;
}) {
  const items = (Array.isArray(opts.items) ? opts.items : []).filter(
    (item) => item && typeof item.id === "string" && item.id.trim() !== "" && Number(item.quantity) > 0,
  );
  if (!items.length) {
    throw new Error("Express checkout requires at least one valid item.");
  }
  return {
    action: "express_checkout_intent" as const,
    source: opts.source,
    currency: String(opts.currency || "CAD").toUpperCase(),
    items: items.map((item) => ({
      ...item,
      quantity: Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1))),
    })),
  };
}
