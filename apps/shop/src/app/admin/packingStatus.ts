import { disputeOpen, itemsToPack, refundFailed, reviewOpen, terminal } from "./fulfillment";

export function packingBlocked(o: any) {
  return terminal(o) || o.customerRequest?.status === "open" || !!o.operations?.hold || reviewOpen(o) || refundFailed(o) || disputeOpen(o);
}

export function packingStatus(o: any, now = Date.now()) {
  if (!o || terminal(o) || ["refunded", "cancelled"].includes(o.status)) return "closed";
  if (o.shippedAt || [o.status, o.fulfillmentStatus].some(state =>
    ["shipped", "delivered", "completed", "out_for_delivery", "collected", "picked_up"].includes(state))) return "sent";
  if (o.customerRequest?.status === "open") return "request";
  if (packingBlocked(o)) return "hold";
  if (o.paymentStatus === "paid") return itemsToPack(o).length ? "ready" : "empty";
  if (o.paymentLink && !(Date.parse(o.paymentLink.expiresAt) > now)) return "expired";
  if (["unpaid", "pending", "pending_payment"].includes(o.paymentStatus)) return "waiting";
  return "review";
}
