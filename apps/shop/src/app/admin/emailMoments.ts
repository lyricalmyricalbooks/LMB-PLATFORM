// Settings › Emails: each customer email under the moment it goes out, with one line saying when (redesign, 23 December 2026).
import type { TemplateId } from "./emailTemplateChecks";

export type EmailLine = { id: TemplateId; label: string; when: string };

export const EMAIL_MOMENTS: Array<{ title: string; emails: EmailLine[] }> = [
  { title: "Before they buy", emails: [
    { id: "still_thinking", label: "Still thinking", when: "1 day after they looked at something" },
    { id: "abandoned_cart", label: "Left in the cart", when: "1 hour after they leave" },
  ] },
  { title: "When they order", emails: [
    { id: "order_confirmation", label: "Order paid", when: "Straight after they pay" },
    { id: "order_pending_payment", label: "Waiting for payment", when: "When they'll pay another way" },
    { id: "payment_failed", label: "Payment didn't go through", when: "When the bank says no" },
    { id: "payment_link", label: "Payment link", when: "When you email a link to pay" },
    { id: "payment_link_reminder", label: "Payment link reminder", when: "2 days before the link closes" },
  ] },
  { title: "On its way", emails: [
    { id: "shipping_confirmation", label: "Shipped", when: "When you mark an order shipped" },
    { id: "part_shipped", label: "Part shipped", when: "When only some of it goes" },
    { id: "carrier_delivery_update", label: "Out for delivery", when: "On the day it arrives" },
    { id: "delivery_update", label: "Your own delivery", when: "When you update a local delivery" },
    { id: "order_picked_up", label: "Picked up", when: "When they collect it" },
  ] },
  { title: "Afterwards", emails: [
    { id: "review_request", label: "Ask for a review", when: "14 days after it ships" },
    { id: "order_refunded", label: "Refunded", when: "When you give money back" },
    { id: "order_cancelled", label: "Cancelled", when: "When an order is cancelled" },
    { id: "request_received", label: "Return or cancel request", when: "When they ask for one" },
  ] },
  { title: "Any time", emails: [
    { id: "customer_welcome", label: "Welcome", when: "When someone makes an account" },
    { id: "contact_reply", label: "Message received", when: "When they write to you" },
    { id: "gift_card", label: "Gift card", when: "When someone is given one" },
  ] },
];

const ALL = EMAIL_MOMENTS.flatMap((m) => m.emails);
export const emailLine = (id: string): EmailLine => ALL.find((e) => e.id === id) || { id: id as TemplateId, label: id.replace(/_/g, " "), when: "" };

const DELAY_WORDS: Record<number, string> = { 3: "3 hours", 24: "1 day", 72: "3 days" };
/** The line under an email's name, with the owner's own timing where it has one. */
export function whenLine(id: string, saved: { delayHours?: number; delayDays?: number } = {}): string {
  if (id === "still_thinking") return `${DELAY_WORDS[saved.delayHours || 24] || "1 day"} after they looked at something`;
  if (id === "review_request") { const days = Number(saved.delayDays) || 14; return `${days} ${days === 1 ? "day" : "days"} after it ships`; }
  return emailLine(id).when;
}

/** What the owner sees in place of `{{order_id}}` and the rest. */
const TOKEN_LABELS: Record<string, string> = {
  customer_name: "Customer name", order_id: "Order number", order_url: "Order link", items_list: "What's in the parcel", total_price: "Total",
  shipping_method: "Shipping method", delivery_estimate: "When it should arrive", tracking_carrier: "Carrier", tracking_number: "Tracking number",
  tracking_url: "Tracking link", cart_url: "Cart link", payment_method: "How they'll pay", expires_on: "Closing date", note: "Your note", email: "Their email",
  status: "Delivery status", request: "What they asked for", book_titles: "What they bought", item_title: "Product name", item_price: "Price",
  recipient_name: "Who it's for", sender_name: "Who sent it", amount: "Amount", code: "Gift card code", message: "Their message", expires: "When it expires",
  shop_url: "Shop link", shop_name: "Shop name",
};
export function tokenLabel(name: string, templateId?: string): string {
  if (name === "items_table") return templateId === "still_thinking" ? "The product, with its photo and price" : "The order, with photos and prices";
  return TOKEN_LABELS[name] || name.replace(/_/g, " ");
}
/** Swaps the codes in a check's sentence for the words on the page. */
export const plainTokens = (text: string, templateId?: string) => text.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (all, name: string) => (name in TOKEN_LABELS || name === "items_table" ? `“${tokenLabel(name, templateId)}”` : all));
