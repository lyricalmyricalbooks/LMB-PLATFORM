// What a card can finish on an order after it came in: money that came another way, holds, handing over, tracking,
// emails and returns (functions/shopDo/orderMoves.js). Every one runs the order page's own function, whose rules decide.
import { inspectedSummary, returnLines, returnRevision } from "../../../shared/returnReview";
import { isMarketplaceOrder } from "../../../shared/marketplaceSale";
import { adminApi } from "../api";
import { addressIssues, addressKey, booksLeftOutAfterRefund, canMarkManualPaid, disputeOpen, fulfillmentMethod, packingKey, queueOf, reviewOpen, REVIEW_PROBLEM } from "../fulfillment";
import { chargedOf, formatMinor, refundableMinor, returnedValueMinor } from "../orderLines";
import { providerName } from "../providerWords";
import { getTrackingUrl } from "../../lib/tracking";
import type { Finisher } from "./finish";

export const byHand = (o: any) => !!o.paymentMethod && !isMarketplaceOrder(o) && !/stripe|square|card|paypal|apple|google/i.test(String(o.paymentMethod));
export async function orderNow(id: string) {
  const order: any = await adminApi.getOrderById(id);
  if (!order) throw new Error("That order isn't there any more.");
  return order;
}
export const trackingLink = (carrier: string, number: string) => {
  const url = getTrackingUrl(carrier, number);
  // A search page is not the parcel's own page, so it isn't given to the customer (as on the order's page).
  return url.startsWith("https://www.google.com/") ? "" : url;
};
const TOLD: [string, string] = ["The customer", "Gets your usual email about it"], NOT_TOLD: [string, string] = ["The customer", "Isn't told"];
const undoable: [string, string] = ["After", "You can undo it"];

const markPaid: Finisher = {
  busy: "Marking it paid…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    if (!canMarkManualPaid(o)) return { stop: `Only an order paid by hand can be marked paid. ${providerName()} and PayPal payments mark themselves when they arrive.` };
    const { currency, minor } = chargedOf(o);
    return { yes: `I have the ${formatMinor(minor, currency)}`, rows: [["Paid by", o.paymentMethod], ["Stock", "Is taken off, as for any sale"], TOLD] };
  },
  async run({ orderId }) { await adminApi.markOrderPaid(orderId); return "Marked as paid. It's ready to pack."; },
};

const cancelOrder: Finisher = {
  busy: "Cancelling…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    if (o.status === "cancelled") return { stop: "This order was already cancelled." };
    if (["paid", "refunded", "refund_pending"].includes(o.paymentStatus)) return { stop: "This order was paid in the meantime. Ask me to refund it instead." };
    return { yes: "Cancel this order", rows: [["Any open payment page", "Is closed, so nobody can pay it later"], TOLD, ["After", "It can't be opened again"]] };
  },
  async run({ orderId }) { await adminApi.cancelUnpaidOrder(orderId); return "Cancelled. Nothing was charged."; },
};

const holdOrder: Finisher = {
  busy: "Holding…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    if (o.operations?.hold) return { stop: `It's on hold already: ${o.operations.hold}` };
    if (!["Needs attention", "Ready to pack", "Ready to ship"].includes(queueOf(o))) return { stop: "Only an order that is still here and waiting to be packed can be held." };
    return { yes: "Hold it", rows: [NOT_TOLD, undoable] };
  },
  async run({ orderId, reason }) { await adminApi.fulfillmentAction(orderId, "hold", { reason }); return "On hold. It stays in Needs attention until you let it go."; },
  async undo({ orderId }) { await adminApi.fulfillmentAction(orderId, "release"); return "Taken off hold again."; },
};

const releaseOrder: Finisher = {
  busy: "Taking it off hold…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    if (!o.operations?.hold) return { stop: "It isn't on hold any more." };
    return { yes: "Take it off hold", rows: [["It was held because", o.operations.hold]] };
  },
  async run({ orderId }) { await adminApi.fulfillmentAction(orderId, "release"); return "Off hold. It's back in line to be packed."; },
};

const archiveOrders: Finisher = {
  busy: "Working…",
  async check({ ids, away }) { return { yes: away ? "Put away" : "Bring back", rows: [["The numbers", "Stay the same in your sales and reports"], ...(ids.length > 1 ? [["How many", String(ids.length)] as [string, string]] : []), undoable] }; },
  async run({ ids, away }) {
    const { changed, failed } = await adminApi.archiveOrders(ids, away);
    if (!changed) throw new Error("Nothing was changed. Try again.");
    return `${away ? "Put away" : "Back in the list"}.${failed.length ? ` ${failed.length} didn't change: try those again on the Orders page.` : ""}`;
  },
  async undo({ ids, away }) { await adminApi.archiveOrders(ids, !away); return "Put back as it was."; },
};

const NEXT: Record<string, Record<string, string>> = {
  pickup: { "": "ready_for_pickup", processing: "ready_for_pickup", ready_for_pickup: "collected" },
  local_delivery: { "": "ready_for_delivery", processing: "ready_for_delivery", ready_for_delivery: "out_for_delivery", out_for_delivery: "delivered" },
};
/** The steps between where a local order is and where it is going, or null when it can't get there. */
export function stepsTo(order: any, to: string): string[] | null {
  const next = NEXT[fulfillmentMethod(order)] || {}, steps: string[] = [];
  for (let at = order.fulfillmentStatus || ""; at !== to; at = steps[steps.length - 1]) { if (!next[at] || steps.length > 4) return null; steps.push(next[at]); }
  return steps;
}
/** The steps a customer is emailed about (functions/index.js onOrderUpdated). */
const toldOf = (to: string) => (to === "collected" || to === "ready_for_delivery" ? NOT_TOLD : TOLD);
const YES: Record<string, string> = { ready_for_pickup: "It’s packed and ready", ready_for_delivery: "It’s packed and ready", collected: "They have it", out_for_delivery: "It’s on its way", delivered: "It arrived" };

const handOver: Finisher = {
  busy: "Updating…",
  async check({ orderId, to }) {
    const o = await orderNow(orderId), post = fulfillmentMethod(o) === "shipping";
    if (o.fulfillmentStatus === to) return { stop: "That's how it is already." };
    if (post) return queueOf(o) === "In transit" ? { yes: YES[to], rows: [toldOf(to)] } : { stop: "This parcel isn't on its way." };
    const steps = stepsTo(o, to);
    if (!steps) return { stop: "This order can't go back to that step. Look at it on its own page." };
    if (o.customerRequest?.status === "open") return { stop: "The customer asked to cancel or return this. Answer that first." };
    if (reviewOpen(o)) return { stop: REVIEW_PROBLEM };
    if (disputeOpen(o) && o.fulfillmentStatus !== "out_for_delivery") return { stop: `This payment is disputed. Don't hand it over until the customer's bank decides.` };
    if (o.operations?.hold) return { stop: `It's on hold: ${o.operations.hold}. Ask me to take it off hold first.` };
    if (queueOf(o) === "Awaiting release") return { stop: "This is a pre-order that isn't released yet." };
    const issues = fulfillmentMethod(o) === "local_delivery" ? addressIssues(o) : [];
    if (issues.length) return { stop: issues.join(" ") };
    const a = o.customer?.address || {};
    return { yes: YES[to], rows: [...(fulfillmentMethod(o) === "local_delivery" ? [["Going to", [o.customer?.name, [a.street, a.unit].filter(Boolean).join(", "), a.city, a.zip].filter(Boolean).join(", ")] as [string, string]] : [["For", o.customer?.name || "The customer"] as [string, string]]), toldOf(to)] };
  },
  async run({ orderId, to }) {
    const o = await orderNow(orderId);
    if (fulfillmentMethod(o) === "shipping") { await adminApi.fulfillmentAction(orderId, "delivery_status", { status: to }); return to === "delivered" ? "Marked as delivered." : "Marked as out for delivery."; }
    if (fulfillmentMethod(o) === "local_delivery" && o.operations?.addressReviewed !== addressKey(o)) await adminApi.fulfillmentAction(orderId, "review", { addressKey: addressKey(o) });
    if (o.operations?.packed !== packingKey(o)) await adminApi.fulfillmentAction(orderId, "pack", { packingKey: packingKey(o) });
    // Packing moves an untouched order on by itself, so each step reads where it is now.
    for (let now = await orderNow(orderId); (now.fulfillmentStatus || "") !== to; now = await orderNow(orderId)) {
      if (!stepsTo(now, to)) throw new Error("This order changed. Look at it on its own page.");
      await adminApi.fulfillmentAction(orderId, "local_transition", { expectedStatus: now.fulfillmentStatus || "" });
    }
    return ({ ready_for_pickup: "Ready for pick-up.", ready_for_delivery: "Ready to deliver.", collected: "Collected. This order is finished.", out_for_delivery: "On its way.", delivered: "Delivered. This order is finished." } as Record<string, string>)[to];
  },
};

const changeTracking: Finisher = {
  busy: "Correcting…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    if (fulfillmentMethod(o) !== "shipping" || queueOf(o) !== "In transit") return { stop: "Tracking can only be corrected while the parcel is on its way." };
    if (o.labelUrl) return { stop: "This parcel has a label bought here, so its number belongs to that label. Change it on the order's page." };
    return { yes: "Correct it", rows: [["The customer", "Sees the new number on their order page. Ask me to send the shipping email again if they should be told."]] };
  },
  async run({ orderId, carrier, tracking }) {
    await adminApi.fulfillmentAction(orderId, "edit_tracking", { trackingCarrier: carrier, trackingNumber: tracking, trackingUrl: trackingLink(carrier, tracking) });
    return "The tracking is corrected.";
  },
};

const resendEmail: Finisher = {
  busy: "Sending…",
  async check({ orderId, which }) {
    const o = await orderNow(orderId), to = o.customer?.email;
    if (!to) return { stop: "This order has no email address." };
    if (which === "shipping" && (queueOf(o) !== "In transit" || !o.trackingNumber)) return { stop: "The shipping email can only be sent while the parcel is on its way." };
    return { yes: "Send it again", rows: [["Goes to", to]] };
  },
  async run({ orderId, which }) { await adminApi.fulfillmentAction(orderId, which === "shipping" ? "resend_shipping_email" : "resend_confirmation_email"); return "It's being sent again."; },
};

const restockOrder: Finisher = {
  busy: "Putting it back…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    if (!booksLeftOutAfterRefund(o)) return { stop: "There's nothing on this order left to put back." };
    return { yes: "They’re back on the shelf", rows: [["Stock", "Goes up by what was on this order"]] };
  },
  async run({ orderId }) { await adminApi.restockRefundedOrder(orderId); return "Back in stock."; },
};

const releaseEarly: Finisher = {
  busy: "Letting it go…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    if (queueOf(o) !== "Awaiting release") return { stop: "This order isn't waiting for a release day." };
    return { yes: "It’s here, pack it now", rows: [["After", "It joins the orders to pack"], ["The customer", "Stops seeing the later date on their order page"]] };
  },
  async run({ orderId }) { await adminApi.fulfillmentAction(orderId, "release_preorder"); return "It's ready to pack."; },
};

const clearReview: Finisher = {
  busy: "Clearing it…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    if (!reviewOpen(o)) return { stop: "There's nothing left to check on this payment." };
    const why = (o.review?.reasons || []).join(" ");
    return { yes: "I checked it, it’s fine", rows: [...(why ? [["Why it was flagged", why] as [string, string]] : []), ["Ordered by", o.customer?.name || "Not given"], ["After", "It can be packed. If the payment is disputed later, the money can still be taken back."]] };
  },
  async run({ orderId }) { await adminApi.fulfillmentAction(orderId, "clear_review"); return "Cleared. It can be packed."; },
};

// Returns. The order page's own return steps, each only from the step before it (functions/returns.js).
const stateOf = (o: any) => o.returnProgress?.state || o.operations?.returnCase?.state || "requested";
const openReturn = (o: any, ...states: string[]) => o.customerRequest?.type === "return" && o.customerRequest.status === "open" && !o.refundRequest && states.includes(stateOf(o));
const GONE = { stop: "This return has moved on. Look at it on the order's page." };
const step = (o: any, action: string, details: any = {}) => adminApi.manageReturn(o.id, action, { ...details, returnRevision: returnRevision(o, o.operations?.returnCase) });
/** What the customer wrote, for the owner's eyes only: it never leaves this browser. */
const theirWords = (o: any): [string, string][] => (o.customerRequest?.message ? [["They wrote", String(o.customerRequest.message).slice(0, 400)]] : []);

const answerReturn: Finisher = {
  busy: "Answering…",
  async check({ orderId, to }) {
    const o = await orderNow(orderId);
    if (!openReturn(o, "requested")) return GONE;
    if (to === "approved" && !returnLines(o).length) return { stop: "Nothing on this order can be posted back. Ask me to refund it instead." };
    return { yes: to === "approved" ? "Accept the return" : "Turn it down", rows: [...theirWords(o), ["The customer", "Sees your answer on their order page. No email is sent."]] };
  },
  async run({ orderId, to, words }) { await step(await orderNow(orderId), to, { instructions: words }); return to === "approved" ? "Accepted. Tell me when the parcel is here." : "Turned down. The customer sees your answer."; },
};
const receiveReturn: Finisher = {
  busy: "Noting it…",
  async check({ orderId }) { return openReturn(await orderNow(orderId), "approved") ? { yes: "The parcel is here", rows: [["Next", "Look at what came back, then tell me if it's good or damaged"]] } : GONE; },
  async run({ orderId }) { await step(await orderNow(orderId), "received"); return "Noted. Is everything in it good, or damaged?"; },
};
/** Everything the customer said they'd send back (all of it when they didn't say), in one condition. */
export function inspectionFor(order: any, condition: string) {
  const asked = Array.isArray(order.customerRequest?.items) ? new Map<number, number>(order.customerRequest.items.map((i: any) => [i.index, Number(i.quantity)])) : null;
  return returnLines(order).map((line) => {
    const quantity = Math.min(Number(line.quantity), asked ? asked.get(line.index) || 0 : Number(line.quantity));
    return { index: line.index, id: line.id, variantId: line.variantId || null, ordered: Number(line.quantity), quantity, condition: quantity ? condition : "not_returned", restockQuantity: condition === "resellable" ? quantity : 0 };
  });
}
const checkReturn: Finisher = {
  busy: "Saving…",
  async check({ orderId, condition }) {
    const o = await orderNow(orderId);
    if (!openReturn(o, "received")) return GONE;
    const rows = inspectionFor(o, condition).filter((r) => r.quantity);
    if (!rows.length) return { stop: "I can't tell what came back. Check it on the order's page." };
    const lines = returnLines(o);
    return { yes: "That’s what came back", rows: [["In the parcel", rows.map((r) => `${r.quantity} × ${[lines.find((l) => l.index === r.index)?.title, lines.find((l) => l.index === r.index)?.variantName].filter(Boolean).join(", ")}`).join("; ")], ["If something is missing", "Fill it in on the order's page instead"]] };
  },
  async run({ orderId, condition }) { const o = await orderNow(orderId); await step(o, "inspected", { inspection: inspectionFor(o, condition) }); return "Saved. Now you can ask me to refund the return."; },
};
function returnSum(o: any) {
  const inspection = Array.isArray(o.operations?.returnCase?.inspection) ? o.operations.returnCase.inspection : [];
  const summary = inspectedSummary(returnLines(o), inspection);
  if (!summary) return null;
  const left = refundableMinor(o);
  const minor = summary.missing === 0 ? left : Math.min(left, returnedValueMinor(o, Object.fromEntries(inspection.map((r: any) => [r.index, Number(r.quantity) || 0]))));
  return minor > 0 ? { minor, full: minor === left, restock: summary.restock, currency: chargedOf(o).currency } : null;
}
const refundReturn: Finisher = {
  busy: "Refunding…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    if (!openReturn(o, "inspected")) return GONE;
    const sum = returnSum(o);
    if (!sum) return { stop: "I can't work out what to give back. Do this one on the order's page." };
    return { yes: `Refund ${formatMinor(sum.minor, sum.currency)}`, rows: [["Goes back", byHand(o) ? "By you, the way the customer paid. This only writes it down." : `Through ${o.paypalCaptureId ? "PayPal" : providerName()}, to the way they paid`], ["Stock", sum.restock ? `${sum.restock} back on sale` : "Nothing goes back on sale"]] };
  },
  async run({ orderId }) {
    const o = await orderNow(orderId), sum = returnSum(o);
    if (!sum) throw new Error("This return changed. Look at it on the order's page.");
    const result = await adminApi.refundOrder(orderId, { returnRevision: returnRevision(o, o.operations?.returnCase), reason: sum.full ? "Customer return" : "Customer return (partial)", restock: true, amountMinor: sum.minor });
    const words = formatMinor(sum.minor, sum.currency);
    return result?.provider === "manual" ? `${words} is written down as refunded. Send the money back the way the customer paid.` : result?.status === "pending" ? `The refund of ${words} has started.` : `${words} is on its way back to the customer.`;
  },
};
const closeReturn: Finisher = {
  busy: "Closing…",
  async check({ orderId }) {
    const o = await orderNow(orderId);
    return openReturn(o, "requested", "approved", "received", "inspected") ? { yes: "Close it, no refund", rows: [...(stateOf(o) === "requested" ? theirWords(o) : []), ["Money and stock", "Stay as they are"]] } : GONE;
  },
  async run({ orderId }) { const o = await orderNow(orderId); await step(o, stateOf(o) === "requested" ? "dismiss" : "closed"); return "Closed, with no refund."; },
};

export const ORDER_FINISHERS: Record<string, Finisher> = { markPaid, cancelOrder, holdOrder, releaseOrder, archiveOrders, handOver, changeTracking, resendEmail, restockOrder, releaseEarly, clearReview, answerReturn, receiveReturn, checkReturn, refundReturn, closeReturn };
