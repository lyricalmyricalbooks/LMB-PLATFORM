// The customer account's plain rules (Account.tsx): which page an address opens, what an order is called, how far along
// it is and the day it is expected. No React and no words: words come from Text & labels through `copy`.
import { orderStage, orderStep } from "../orderStatus";

export type AccountView = "home" | "orders" | "order" | "deliveries" | "saved" | "gift-cards" | "trade" | "details" | "bookings" | "membership" | "card";
export type Copy = (key: string, vars?: Record<string, string | number>) => string;

export const ACCOUNT_PATHS = { home: "/account", orders: "/account/orders", deliveries: "/account/deliveries", saved: "/account/saved", cards: "/account/gift-cards", trade: "/account/trade", details: "/account/details", bookings: "/account/bookings", membership: "/account/membership", card: "/account/card" } as const;

/** Which part of the account an address opens. Anything unknown under /account opens its first page. */
export function accountView(pathname: string): { view: AccountView; orderId?: string } {
  const [, second = "", third = ""] = pathname.replace(/^.*?\/account(?=\/|$)/, "").split("/");
  if (second === "orders" && third) {
    try { return { view: "order", orderId: decodeURIComponent(third) }; } catch { return { view: "orders" }; }
  }
  return { view: (["orders", "deliveries", "saved", "gift-cards", "trade", "details", "bookings", "membership", "card"].includes(second) ? second : "home") as AccountView };
}

export const orderPath = (order: any) => `${ACCOUNT_PATHS.orders}/${encodeURIComponent(order?.id || order?.orderId || "")}`;

/** "Teapot, 2 × Speckled tumbler", or its first two products "and 3 more". */
export function orderTitle(order: any, copy: Copy): string {
  const lines = (Array.isArray(order?.items) ? order.items : []).filter((i: any) => i?.title);
  if (!lines.length) return copy("accountOrderNumber", { order: order?.orderId || order?.id || "" });
  const names = lines.slice(0, 2).map((i: any) => (!i.amount && Number(i.quantity) > 1 ? `${i.quantity} × ${i.title}` : String(i.title))).join(", ");
  return lines.length > 2 ? copy("accountOrderMore", { items: names, count: lines.length - 2 }) : names;
}

const day = (iso: unknown, options: Intl.DateTimeFormatOptions, now: Date): string => {
  const at = typeof iso === "string" || typeof iso === "number" ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const lang = typeof document !== "undefined" ? document.documentElement.lang : "";
  return new Intl.DateTimeFormat(/^fr/i.test(lang) ? "fr-CA" : lang || undefined, at.getFullYear() === now.getFullYear() ? options : { ...options, year: "numeric" }).format(at);
};
/** "October 14", with the year only when it isn't this year. */
export const shortDay = (iso: unknown, now = new Date()) => day(iso, { month: "long", day: "numeric" }, now);

/** "Due January 13", or "Was due December 21" once that day has passed. */
export const dueLine = (iso: string, copy: Copy, now = new Date()): string =>
  (Date.parse(iso) < now.getTime() ? copy("accountTradeLate", { date: shortDay(iso, now) }) : copy("accountTradeDue", { date: shortDay(iso, now) }));

/** One line under an order: "Delivered October 14", "Ordered December 19" (a day is only claimed when it was recorded). */
export function orderDayLine(order: any, copy: Copy, now = new Date()): string {
  const collected = order?.fulfillmentStatus === "collected";
  const done = shortDay(collected ? order?.collectedAt : order?.deliveredAt, now);
  if (orderStage(order) === "active" && orderStep(order) === 3 && done) return copy(collected ? "accountCollectedOn" : "accountDeliveredOn", { date: done });
  const placed = shortDay(order?.createdAt, now);
  return placed ? copy("accountOrderedOn", { date: placed }) : "";
}

/**
 * The day a parcel on its way should arrive: the carrier's longest quoted working days, counted from the day it left.
 * Empty when nothing was quoted, the parcel isn't on its way, or that day has passed (a late parcel gets no false date).
 */
export function expectedDay(order: any, now = new Date()): string {
  if (orderStage(order) !== "active" || orderStep(order) !== 2) return "";
  const days = (String(order?.shippingEstimate?.days ?? "").match(/\d+/g) || []).map(Number);
  const left = Date.parse(order?.shippedAt || "");
  if (!days.length || !Number.isFinite(left)) return "";
  const at = new Date(left);
  for (let n = Math.min(60, Math.max(...days)); n > 0;) {
    at.setDate(at.getDate() + 1);
    if (at.getDay() !== 0 && at.getDay() !== 6) n--;
  }
  return at.getTime() < now.getTime() ? "" : day(at.getTime(), { weekday: "long", month: "long", day: "numeric" }, now);
}

/** The copy keys of the four progress steps, for a parcel, a pickup or a local delivery. */
export function stepKeys(order: any): string[] {
  const method = order?.fulfillmentSelection?.method || order?.fulfillment?.method;
  if (method === "pickup") return ["accountStepPaid", "accountStepPacking", "trackPickupReady", "trackCollected"];
  if (method === "local_delivery") return ["accountStepPaid", "accountStepPacking", "trackOutForDelivery", "accountDelivered"];
  return ["accountStepPaid", "accountStepPacking", "accountShipped", "accountDelivered"];
}

/** A finished step says so: "Packing" while it happens, "Packed" once the parcel has left. */
export const stepKey = (key: string, n: number, at: number) => (key === "accountStepPacking" && n < at ? "accountStepPacked" : key);

/** Progress is only drawn for a paid order that still has something to send or hand over. */
export function showsProgress(order: any): boolean {
  if (orderStage(order) !== "active") return false;
  if (order?.fulfillmentStatus) return orderStep(order) < 3;
  return order?.status !== "completed" && order?.status !== "delivered";
}

/** What to call the customer: their first name, from their saved details or their sign-in. */
export const firstName = (profile: any, user: any): string => String(profile?.name || user?.displayName || "").trim().split(/\s+/)[0] || "";
