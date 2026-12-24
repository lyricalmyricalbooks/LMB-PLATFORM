// What a shopper sends about their own order (OrderPanels.tsx) and the papers they fetch for it. The server checks who is
// asking and decides everything; in Studio's preview nothing is sent, and the sample order just shows how it would look.
import { functionFetch } from "../../../lib/functionsBase";
import { orderAccessHeaders } from "../../../lib/orderAccessClient";
import { inAccountPreview } from "./accountPreview";

export type OrderAsk =
  | { action: "orderRequest"; type: "cancel" | "return"; message: string; returnItems?: { index: number; quantity: number }[]; reason?: string; wants?: string }
  | { action: "orderAddress"; address: Record<string, string> };

/** The saved order, or the server's reason it couldn't be done. */
export async function sendOrderAsk(order: any, key: string | undefined, ask: OrderAsk): Promise<{ order: any } | { error: string }> {
  const id = order.id || order.orderId;
  if (inAccountPreview()) {
    return { order: ask.action === "orderAddress" ? { customer: { ...order.customer, address: { ...order.customer?.address, ...ask.address } } }
      : { customerRequest: { type: ask.type, message: ask.message, items: ask.returnItems, status: "open", createdAt: new Date().toISOString() } } };
  }
  try {
    const response = await functionFetch("createStripeCheckoutSession", {
      method: "POST", headers: await orderAccessHeaders(id, key), body: JSON.stringify({ ...ask, orderId: id }),
    });
    const body = await response.json().catch(() => ({}));
    return response.ok && body.order ? { order: body.order } : { error: String(body.error || "failed") };
  } catch {
    return { error: "failed" };
  }
}

/** Saves the receipt or return label to the shopper's device. False when it couldn't be fetched. */
export async function savePaper(order: any, key: string | undefined, paper: "orderReceipt" | "returnLabel"): Promise<boolean> {
  if (inAccountPreview()) return true;
  const id = order.id || order.orderId;
  try {
    const response = await functionFetch("createStripeCheckoutSession", {
      method: "POST", headers: await orderAccessHeaders(id, key), body: JSON.stringify({ action: paper, orderId: id, lang: document.documentElement.lang }),
    });
    if (!response.ok) return false;
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const kind = ({ "image/png": "png", "image/jpeg": "jpg" } as Record<string, string>)[blob.type] || "pdf";
    link.download = `${paper === "orderReceipt" ? "receipt" : "return-label"}-${order.orderId || id}.${kind}`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  } catch {
    return false;
  }
}
