// Orders, the richer page (23 December 2026): the words and steps each row shows, the wide "next" tile, the orders per
// day and the parcels on their way. Pure; what an order needs comes from fulfillment.queueOf, as everywhere else.
import { daysInTransit, fulfillmentMethod, isOverdueInTransit, preorderShipDate } from "./fulfillment";
import { isMarketplaceOrder } from "../../shared/marketplaceSale";
import { deskQueue } from "./ordersDesk";
import { attentionReason, inListFilter, stationQueue } from "./shipStation";
import { listDate, orderDate, orderTime } from "./orderListHelpers";
import { shopNearDay } from "./shopMoments";
import { orderNextStep } from "./orderNextStep";
import { addDays, orderDay, shopDayKey } from "../lib/shopDay";

export type OrderProgress = {
  /** Steps done, of four: paid, packed, on its way, arrived. */
  step: 0 | 1 | 2 | 3 | 4;
  text: string;
  /** The owner has something to do. */
  strong?: boolean;
  /** Something is wrong with this order. */
  warn?: boolean;
};

export function orderProgress(o: any): OrderProgress {
  if (o?.paymentStatus === "refunded") return { step: 0, text: "Refunded" };
  if (o?.paymentStatus === "refund_pending") return { step: 0, text: "Refund on its way" };
  const part = o?.partiallyRefunded ? ", part refunded" : "";
  const q = deskQueue(o);
  if (q === "Needs attention") return { step: 1, text: attentionReason(o), strong: true, warn: true };
  if (q === "Unpaid") return o?.status === "cancelled" ? { step: 0, text: "Cancelled" } : { step: 0, text: o?.paymentStatus === "pending" ? "Waiting on payment" : "Not paid" };
  if (q === "Awaiting release") { const on = listDate(preorderShipDate(o) || ""); return { step: 1, text: `${on ? `Pre-order, ships ${on}` : "Pre-order, no date yet"}${part}` }; }
  if (q === "Ready to pack") return { step: 1, text: `Ready to pack${part}`, strong: true };
  if (q === "Ready to ship") return { step: 2, text: `${o?.labelUrl ? "Has a label, hand it over" : "Packed, needs a label"}${part}`, strong: true };
  if (q === "Ready for pickup") return { step: 2, text: `Ready to be picked up${part}`, strong: true };
  if (q === "Ready for local delivery") return { step: 2, text: `Ready to deliver${part}`, strong: true };
  if (q === "In transit") { const on = shopNearDay(o?.shippedAt || o?.outForDeliveryAt); return { step: 3, text: `On the way${on ? `, sent ${on}` : ""}${part}` }; }
  if (o?.status === "cancelled") return { step: 0, text: "Cancelled" };
  const on = listDate(o?.deliveredAt);
  const how = o?.fulfillmentStatus === "collected" ? "Picked up" : o?.fulfillmentStatus === "delivered" ? "Delivered" : "Done";
  return { step: 4, text: `${how}${on && how !== "Done" ? ` ${on}` : ""}${part}` };
}

/** The one thing left to do on an order, as a button on its row. "open" goes to the order: an address needs reading, and a
 *  test label can't ship. The rest use the same steps as ticking the order. */
export type RowAct = { label: string; act: "open" | "pack" | "label" | "ship" | "deliver" };
export function rowAct(o: any): RowAct | null {
  const next = orderNextStep(o, new Set());
  if (!next || o?.shipsWith) return null;
  if (next.act === "review") return { label: "Check address", act: "open" };
  if (next.act === "correct") return { label: "Fix address", act: "open" };
  if (next.act === "pack") return { label: "Mark packed", act: "pack" };
  if (next.act === "label") return { label: "Buy label", act: "label" };
  if (next.act === "dispatch") return { label: "Mark shipped", act: next.blocked || isMarketplaceOrder(o) ? "open" : "ship" }; // a marketplace is told the tracking, so that is done on the order
  return { label: "Mark delivered", act: "deliver" };
}

/** What is in an order: "Stoneware mug, Linen napkins" or "Candle tin set and 2 more". */
export function orderContents(o: any): string {
  const lines = (o?.items || []).filter((i: any) => i && !i.promoGift);
  const name = (i: any) => `${Number(i.quantity) > 1 ? `${i.quantity} × ` : ""}${String(i.title || i.name || "").trim()}`;
  if (lines.length <= 2) return lines.map(name).filter(Boolean).join(", ");
  return `${name(lines[0])} and ${lines.length - 1} more`;
}

export type NextUp = { order: any; title: string; button: string; waited: string };
/** The order the wide tile opens: the first in the ship queue (problems, then packing, then labels; oldest first). */
export function nextUp(orders: any[], showTest = false, now = Date.now()): NextUp | null {
  const order = stationQueue(orders, "", showTest)[0];
  if (!order) return null;
  const q = deskQueue(order);
  const days = Math.floor((now - orderTime(order)) / 86_400_000);
  const waited = !orderDate(order) ? "" : days < 1 ? "Came in today" : `Waiting ${days} day${days === 1 ? "" : "s"}`;
  const [title, button] = q === "Needs attention" ? ["Needs a look first", "See what's wrong"]
    : q === "Ready to pack" ? ["Next to pack", "Pack this order"]
    : q === "Ready to ship" ? (order.labelUrl ? ["Next to hand over", "Open this order"] : ["Next to ship", "Get the label"])
    : q === "Ready for pickup" ? ["Waiting to be picked up", "Open this order"] : ["Next to deliver", "Open this order"];
  return { order, title, button, waited };
}

/** Orders on each of the last seven shop days, today last. */
export function ordersByDay(orders: any[], showTest = false, now = Date.now()): Array<{ day: string; count: number }> {
  const today = shopDayKey(now);
  const counts = new Map<string, number>();
  for (const o of orders || []) {
    if (!o || (!showTest && o.isTest === true) || !["paid", "refunded", "refund_pending"].includes(o.paymentStatus)) continue;
    const day = orderDay(orderDate(o));
    counts.set(day, (counts.get(day) || 0) + 1);
  }
  return Array.from({ length: 7 }, (_, i) => { const day = addDays(today, i - 6); return { day, count: counts.get(day) || 0 }; });
}

/** Parcels on their way, the longest out first, with how long ago each left. */
export function onTheWay(orders: any[], showTest = false, now = Date.now()): Array<{ order: any; note: string; late: boolean }> {
  return (orders || []).filter((o) => o && (showTest || o.isTest !== true) && inListFilter(o, "transit"))
    .sort((a, b) => (Date.parse(a.shippedAt || "") || orderTime(a)) - (Date.parse(b.shippedAt || "") || orderTime(b)))
    .map((order) => {
      const method = fulfillmentMethod(order);
      const days = method === "shipping" ? daysInTransit(order, now) : null;
      const late = isOverdueInTransit(order, now);
      const sent = days === null ? (method === "local_delivery" ? "Out for delivery" : "On its way") : days < 1 ? "Sent today" : `Sent ${days} day${days === 1 ? "" : "s"} ago`;
      return { order, late, note: late ? `Out ${days} days, check on it` : sent };
    });
}
