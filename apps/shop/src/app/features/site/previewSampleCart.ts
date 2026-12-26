import { catalogUnitPrice, type CartItem } from "../../CartContext";
import { bundleComponents, isGiftCardProduct } from "./promotions";
import { smallPhotoUrl } from "./photoSources";
import { isPhysicalItem } from "../../../shared/localFulfillment";
import type { CheckoutEvent } from "./checkoutFlow";

/**
 * Studio preview only: checkout with an empty bag shows just "Your bag is empty", so none of the
 * Checkout style controls, words or Cart-template sections could be seen while editing them. The
 * preview borrows one ordinary book as a display-only line. It is never put in the shopper's bag
 * (CartContext / storage), and Pay already does nothing in `?preview=true`.
 */
export function previewSampleCart(books: any[]): CartItem[] {
  for (const book of Array.isArray(books) ? books : []) {
    if (!book?.id || isGiftCardProduct(book) || bundleComponents(book).length || book.comingSoon === true) continue;
    const variants = Array.isArray(book.variants) ? book.variants : [];
    const variant = variants.find((v: any) => catalogUnitPrice(book, v) > 0);
    const price = variants.length ? (variant ? catalogUnitPrice(book, variant) : NaN) : catalogUnitPrice(book);
    if (!(price > 0)) continue;
    return [{
      id: book.id,
      ...(variant ? { variantId: variant.id, variantName: variant.name } : {}),
      title: String(book.title || ""),
      price,
      quantity: 1,
      photoUrl: smallPhotoUrl(book.photos?.[0]) || book.photoUrl || "",
      shippingProfileId: book.shippingProfileId || "",
    }];
  }
  return [];
}

/** The order number of the preview's sample paid order (`/checkout?success=true&order_id=sample` in a preview). */
export const PREVIEW_ORDER_ID = "sample";
/** Who placed it: an address nobody can own (scripts/starter-check.mjs knows it is not a word left to replace). */
export const PREVIEW_ORDER_EMAIL = "alex@example.com";
/** The number that order shows, written like a real one (functions/guestOrders.js › makeOrderId). */
const PREVIEW_ORDER_NUMBER = "KRMT-482913-WPXA";
/** What the thank-you page prints as the order number: the sample order's own, or the real order's id. */
export const shownOrderNumber = (order: any, id: string): string => (order?.sample === true && id === PREVIEW_ORDER_ID ? PREVIEW_ORDER_NUMBER : id);

/**
 * A display-only paid order for the preview's "Order confirmed" screen (starter playbook part 2), so Studio and the
 * starter check can see it. Never saved or sent; real shoppers never reach it (Checkout only builds it in a preview).
 */
export function previewSampleOrder(books: any[], as: AfterPaying = "paid") {
  const items = previewSampleCart(books), shipped = items.some(i => isPhysicalItem((books || []).find(b => b?.id === i.id)));
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return {
    id: PREVIEW_ORDER_ID, paymentStatus: as === "later" ? "pending" : as === "paid" || as === "again" ? "paid" : "unpaid", items, subtotal: total, total, sample: true,
    // No town of its own: a sample never says where a shop is.
    customer: { name: "Alex Martin", email: PREVIEW_ORDER_EMAIL, ...(shipped ? { address: { street: "12 Example Street" } } : {}) },
    ...(shipped ? { shippingMethod: "Standard" } : {}),
  };
}

/**
 * Every page a shopper can land on after paying, by how the order stands: paid, a bank payment still on its way, to be
 * paid later (e-transfer, cash), and the rarer ones. The designer names one in the preview's address (`&state=processing`).
 */
export const AFTER_PAYING_STATES = ["paid", "processing", "later", "checking", "slow", "unsure", "again"] as const;
export type AfterPaying = (typeof AFTER_PAYING_STATES)[number];
export const afterPayingFrom = (search: string): AfterPaying =>
  AFTER_PAYING_STATES.find(s => s === new URLSearchParams(search).get("state")) || "paid";

/** What Checkout hears for that page, in the order a real landing would say it. */
export function previewLanding(as: AfterPaying): CheckoutEvent[] {
  const landed: CheckoutEvent = { type: "landed", orderId: PREVIEW_ORDER_ID, manual: as === "later", previousPaid: as === "again" };
  switch (as) {
    case "paid": case "again": return [landed, { type: "orderSeen", paymentStatus: "paid" }];
    case "processing": return [landed, { type: "stripeStatus", status: "processing" }];
    case "slow": return [landed, { type: "stripeStatus", status: "complete" }, { type: "gaveUp" }];
    case "unsure": return [landed, { type: "gaveUp" }];
    default: return [landed];
  }
}
