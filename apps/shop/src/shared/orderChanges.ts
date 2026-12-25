// What a shopper may sort out on an order themselves (better customer accounts, stage 3): why something comes back and what
// they would like for it, and a new delivery address until the order is packed. One copy for the order page and the
// server (functions/orderRequests.js, functions/orderAddress.js), which is the one that decides.
import { addressMissing } from "./addressRules";
import { isPhysicalItem } from "./localFulfillment";
import { isMarketplaceOrder } from "./marketplaceSale";

/** Why something is coming back. "other" needs a few words. */
export const RETURN_REASONS = ["damaged", "wrong_item", "not_expected", "wrong_size", "changed_mind", "other"] as const;
/** What the shopper would like: only a wish, the shop still decides. */
export const RETURN_WANTS = ["refund", "gift_card", "same_again"] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];
export type ReturnWant = (typeof RETURN_WANTS)[number];

/** The reason and wish on a request, or an empty object when none were given (older pages send neither). */
export function returnWish(raw: any): { reason?: ReturnReason; wants?: ReturnWant } {
  return {
    ...(RETURN_REASONS.includes(raw?.reason) ? { reason: raw.reason } : {}),
    ...(RETURN_WANTS.includes(raw?.wants) ? { wants: raw.wants } : {}),
  };
}

/** The same two answers in the owner's words. */
export const REASON_WORDS: Record<ReturnReason, [string, string]> = {
  damaged: ["Arrived damaged", "Arrivé endommagé"],
  wrong_item: ["Not what they ordered", "Pas l’article commandé"],
  not_expected: ["Not what they expected", "Différent de ce qui était attendu"],
  wrong_size: ["Wrong size or fit", "Mauvaise taille ou coupe"],
  changed_mind: ["Changed their mind", "A changé d’avis"],
  other: ["Something else", "Autre raison"],
};
export const WANT_WORDS: Record<ReturnWant, [string, string]> = {
  refund: ["Money back", "Un remboursement"],
  gift_card: ["A gift card", "Une carte-cadeau"],
  same_again: ["The same item again", "Le même article"],
};

const SENT = ["shipped", "out_for_delivery", "delivered", "completed", "picked_up", "collected"];
const same = (a: unknown, b: unknown) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
export const ADDRESS_FIELDS = ["street", "unit", "city", "state", "zip", "country"] as const;

export type AddressProblem = "not_found" | "off" | "closed" | "not_paid" | "already_shipped" | "already_packed" | "no_address"
  | "other_region" | "incomplete";

/**
 * Why this order's delivery address can't be changed by the shopper now, or null. `operations` is the shop's private record
 * (packed, label being bought): the page can't see it, so only the server knows the order is already packed.
 */
export function addressChangeProblem(order: any, { allowed = true, operations = null }: { allowed?: boolean; operations?: any } = {}): AddressProblem | null {
  if (!order) return "not_found";
  if (!allowed) return "off";
  if (order.source === "import" || isMarketplaceOrder(order) || order.shipsWith) return "closed";
  const status = String(order.status || "").toLowerCase();
  const payment = String(order.paymentStatus || "").toLowerCase();
  const fulfillment = String(order.fulfillmentStatus || "").toLowerCase();
  if (status === "cancelled" || status === "refunded" || fulfillment === "cancelled" || payment.startsWith("refund")) return "closed";
  if (payment !== "paid" && payment !== "partially_refunded") return "not_paid";
  if ((order.fulfillmentSelection?.method || order.fulfillment?.method) === "pickup" || !order.customer?.address?.street
    || !(order.items || []).some((item: any) => item && item.giftCard !== true && isPhysicalItem(item))) return "no_address";
  if (SENT.includes(fulfillment) || SENT.includes(status) || (Array.isArray(order.partShipments) && order.partShipments.length)) return "already_shipped";
  if (order.labelUrl || order.trackingNumber || operations?.packed || operations?.labelPurchasePending) return "already_packed";
  return null;
}

/**
 * The new address, cleaned, or why it can't be used. Delivery and tax were charged for the province and country on the
 * order (and, for the shop's own delivery round, the postal code), so those stay as they are.
 */
export function newAddress(order: any, raw: any): { address: Record<string, string> } | { problem: AddressProblem } {
  const now = order?.customer?.address || {};
  const address = Object.fromEntries(ADDRESS_FIELDS.map((key) => [key, String(raw?.[key] ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 200)]));
  const local = (order?.fulfillmentSelection?.method || order?.fulfillment?.method) === "local_delivery";
  const fixed = local ? ["state", "country", "zip"] : ["state", "country"];
  if (fixed.some((key) => !same(address[key], now[key]))) return { problem: "other_region" };
  // Kept exactly as it was charged, whatever the capitals typed.
  for (const key of fixed) address[key] = String(now[key] || "");
  return addressMissing(address).length ? { problem: "incomplete" } : { address };
}

/**
 * What a shop lets its customers do and see in their account (Settings › Customer accounts, saved at settings/website
 * `accountChoices`). Everything is on until the owner switches it off, except suggestions, which start off so the page stays about the customer's own things.
 */
export const ACCOUNT_CHOICES = ["changeAddress", "addItems", "askCancel", "savedProducts", "giftCards", "askReview", "suggestions"] as const;
export type AccountChoice = (typeof ACCOUNT_CHOICES)[number];
export function accountChoices(raw: any): Record<AccountChoice, boolean> {
  return Object.fromEntries(ACCOUNT_CHOICES.map((key) => [key, key === "suggestions" ? raw?.[key] === true : raw?.[key] !== false])) as Record<AccountChoice, boolean>;
}
