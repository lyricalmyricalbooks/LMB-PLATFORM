// What a shopper may ask about their order, and how far an earlier ask has come (OrderRequests.tsx, account/OrderPanels.tsx).
// No React and no words: words come from Text & labels by key. The server decides again (functions/customerRequests.js).
import { accountChoices } from "../../../shared/orderChanges";
import { returnDeadline, returnRequestProblem, returnSettings } from "../../../shared/returnRequests";
import { shopTimeZone } from "../../../shared/shopTimeZone";

/** "December 24, 2026 at 3:00 PM EST", or only the day. */
export function returnTime(iso: string, dayOnly = false) {
  if (!Number.isFinite(Date.parse(iso))) return "";
  return new Intl.DateTimeFormat(/^fr/i.test(document.documentElement.lang) ? "fr-CA" : "en-CA", {
    timeZone: shopTimeZone(), dateStyle: "long", ...(dayOnly ? {} : { timeStyle: "long" }),
  }).format(new Date(iso));
}

const SHIPPED = ["shipped", "out_for_delivery", "delivered", "completed", "picked_up", "collected"];

/**
 * Which request the shopper may make for this order (mirrors functions/customerRequests.js): cancelling
 * before the parcel ships (unless the shop switched that off in Settings › Customer accounts, `choices`), and a return
 * after it when the press takes returns (`returns`, the saved Settings › Shipping › Returns; off by default) and the
 * window is still open.
 */
export function requestOptions(order: any, returns: any = null, now: number = Date.now(), choices: any = null): { cancel: boolean; return: boolean } {
  if (!order) return { cancel: false, return: false };
  const status = String(order.status || "").toLowerCase();
  const payment = String(order.paymentStatus || "").toLowerCase();
  const canReturn = returnRequestProblem(order, returnSettings(returns), now) === null;
  if (status === "cancelled" || status === "refunded" || payment.startsWith("refund")) return { cancel: false, return: false };
  const fulfillment = String(order.fulfillmentStatus || "").toLowerCase();
  const shipped = (Array.isArray(order.partShipments) && order.partShipments.length > 0) || SHIPPED.includes(fulfillment) || SHIPPED.includes(status);
  return { cancel: !shipped && accountChoices(choices).askCancel, return: canReturn };
}

/** Where the shopper's account order list sends them: the order page's requests box. */
export const REQUESTS_ANCHOR = "order-requests";

export type AccountRequestLine =
  | { kind: "progress"; key: string }
  | { kind: "open"; key: string }
  | { kind: "ask"; cancel: boolean; return: boolean; deadline: string | null };

/**
 * The account's line for one order (self-serve returns): how a return is going, that a request was received, or the
 * buttons to ask, by the same rules as the order page's requests box (requestOptions, the per-shop Take returns switch).
 */
export function progressKey(order: any) {
  const progress = order.returnProgress;
  const exchanged = progress.state === "completed" && (progress.exchanged || order.exchanges?.length);
  return exchanged ? "trackReturn_exchanged" : "trackReturn_" + progress.state;
}

export function cancellationUpdate(order: any) {
  const request = order?.customerRequest;
  if (request?.type !== "cancel" || request.status !== "handled" || order.returnProgress) return null;
  return order.status === "cancelled" ? "trackReqCancelled" : "trackReqReviewed";
}

export function requestTimeline(order: any) {
  const request = order?.customerRequest;
  const progress = order?.returnProgress;
  const events: { key: string; time: string }[] = [];
  function add(key: string, time?: string) {
    if (time && Number.isFinite(Date.parse(time))) events.push({ key, time });
  }
  if (request?.type === "return" || (request?.type === "cancel" && !progress)) {
    add("trackReqSubmitted", request.createdAt);
    if (!progress && request.status === "handled") add("trackReqHandled", request.handledAt);
  }
  if (progress) {
    for (const step of ["approved", "received", "inspected"]) {
      add("trackReturnHistory_" + step, progress[step + "At"] || (progress.state === step && progress.updatedAt));
    }
    if (!["approved", "received", "inspected"].includes(progress.state)) add("trackReqUpdated", progress.updatedAt);
  }
  return events.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
}

export function accountRequestLine(order: any, returns: any = null, now: number = Date.now(), choices: any = null): AccountRequestLine | null {
  if (!order) return null;
  const progress = order.returnProgress;
  if (progress?.state) return { kind: "progress", key: progressKey(order) };
  if (order.customerRequest?.status === "open") return { kind: "open", key: order.customerRequest.type === "cancel" ? "trackReqOpenCancel" : "trackReqOpenReturn" };
  const options = requestOptions(order, returns, now, choices);
  if (!options.cancel && !options.return) {
    const key = cancellationUpdate(order);
    return key ? { kind: "progress", key } : null;
  }
  const deadline = options.return ? returnDeadline(order, returnSettings(returns)) : null;
  return { kind: "ask", cancel: options.cancel, return: options.return, deadline };
}
