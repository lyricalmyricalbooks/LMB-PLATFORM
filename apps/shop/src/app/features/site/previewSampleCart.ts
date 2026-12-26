import { catalogUnitPrice, type CartItem } from "../../CartContext";
import { bundleComponents, isGiftCardProduct } from "./promotions";
import { smallPhotoUrl } from "./photoSources";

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
/** The number that order shows, written like a real one (functions/guestOrders.js › makeOrderId). */
const PREVIEW_ORDER_NUMBER = "KRMT-482913-WPXA";
/** What the thank-you page prints as the order number: the sample order's own, or the real order's id. */
export const shownOrderNumber = (order: any, id: string): string => (order?.sample === true && id === PREVIEW_ORDER_ID ? PREVIEW_ORDER_NUMBER : id);

/**
 * A display-only paid order for the preview's "Order confirmed" screen (starter playbook part 2), so Studio and the
 * starter check can see it. Never saved or sent; real shoppers never reach it (Checkout only builds it in a preview).
 */
export function previewSampleOrder(books: any[]) {
  const items = previewSampleCart(books);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return { id: PREVIEW_ORDER_ID, paymentStatus: "paid", items, subtotal: total, total, sample: true };
}
