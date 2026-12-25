import { PAGES_BASE } from "./languageAddress";
import { orderAccessHeaders } from "../../lib/orderAccessClient";
import { functionFetch } from "../../lib/functionsBase";

/**
 * Asks the server for a second order (same parcel, shop's prices) holding `lines`, then opens its page to pay.
 * Returns the words to show when it can't (a Text & labels key), or "" once the page is opening.
 */
export async function addToOrder(order: any, access: { email?: string; key?: string }, lines: { id: string; variantId: string | null; quantity: number }[]): Promise<string> {
  try {
    const id = order.id || order.orderId;
    const response = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: await orderAccessHeaders(id, access.key),
      body: JSON.stringify({ action: "addToOrder", orderId: id, email: access.email || "", key: access.key || "", lines }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.orderId || !body.trackingKey) {
      return body.error === "too_many_open" ? "trackAddTooMany" : body.error === "too_many" ? "trackErrTooMany" : typeof body.error === "string" && body.error.length > 20 ? "trackAddUnavailable" : "trackAddError";
    }
    // The new order's own page, where the shopper pays for just these items.
    window.location.assign(`${PAGES_BASE}track?orderId=${encodeURIComponent(body.orderId)}&key=${encodeURIComponent(body.trackingKey)}`);
    return "";
  } catch {
    return "trackAddError";
  }
}
