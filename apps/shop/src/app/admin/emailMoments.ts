// Settings › Emails: each customer email under the moment it goes out, with one line saying when (redesign, 23 December 2026).
import { cartOffer, cartWaitHours, isCartReminder, offerWords, type CartOffer } from "../../shared/cartReminders";
import { welcomeChoice, welcomeWords, type WelcomeOfferSettings } from "../../shared/welcomeOffer";
import type { BirthdaySettings } from "../../shared/birthdayTreat";
import { MONEY_SIGN } from "./moneySign";
import type { TemplateId } from "./emailTemplateChecks";

export type EmailLine = { id: TemplateId; label: string; when: string };

export const EMAIL_MOMENTS: Array<{ title: string; emails: EmailLine[] }> = [
  { title: "Before they buy", emails: [
    { id: "welcome_offer", label: "Welcome offer", when: "When someone joins your newsletter" },
    { id: "still_thinking", label: "Still thinking", when: "1 day after they looked at something" },
    { id: "price_drop", label: "It's cheaper now", when: "When you lower a price" },
    { id: "launch_joined", label: "On the list", when: "When someone joins the list for a launch" },
    { id: "launch_early", label: "In early", when: "When early access to a launch opens" },
    { id: "launch_out", label: "It's on sale now", when: "The moment a launch goes on sale" },
    { id: "abandoned_cart", label: "Left in the cart", when: "1 hour after they leave" },
    { id: "abandoned_cart_step2", label: "Second cart reminder", when: "1 day after they leave" },
    { id: "abandoned_cart_step3", label: "Last cart reminder", when: "3 days after they leave" },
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
    { id: "first_hello", label: "Hello after a first order", when: "2 days after their first order" },
    { id: "review_request", label: "Ask for a review", when: "14 days after it ships" },
    { id: "missed_you", label: "We've missed you", when: "Once, after 3 months without an order" },
    { id: "order_refunded", label: "Refunded", when: "When you give money back" },
    { id: "order_cancelled", label: "Cancelled", when: "When an order is cancelled" },
    { id: "request_received", label: "Return or cancel request", when: "When they ask for one" },
    { id: "return_answer", label: "Your answer to a return", when: "When you say yes or no, or add a label" },
  ] },
  { title: "Any time", emails: [
    { id: "customer_welcome", label: "Welcome", when: "When someone makes an account" },
    { id: "contact_reply", label: "Message received", when: "When they write to you" },
    { id: "birthday_treat", label: "A birthday treat", when: "The week of their birthday" },
    { id: "gift_card", label: "Gift card", when: "When someone is given one" },
  ] },
];

const ALL = EMAIL_MOMENTS.flatMap((m) => m.emails);
export const emailLine = (id: string): EmailLine => ALL.find((e) => e.id === id) || { id: id as TemplateId, label: id.replace(/_/g, " "), when: "" };

/** The waits an owner can pick for the two emails that bring people back (functions/bringBack.js takes no others). */
export const HELLO_WAITS = [{ value: 1, label: "1 day" }, { value: 2, label: "2 days" }, { value: 7, label: "1 week" }];
export const MISSED_WAITS = [{ value: 60, label: "2 months" }, { value: 90, label: "3 months" }, { value: 180, label: "6 months" }];
export const pickLabel = (options: { value: number; label: string }[], value: number | undefined, usual: number) => (options.find((o) => o.value === value) || options.find((o) => o.value === usual)!).label;

const DELAY_WORDS: Record<number, string> = { 3: "3 hours", 24: "1 day", 72: "3 days" };
/** "1 hour", "2 days", "30 hours". */
export const hoursWords = (hours: number) => { const [n, unit] = hours >= 24 && hours % 24 === 0 ? [hours / 24, "day"] : [hours, "hour"]; return `${n} ${unit}${n === 1 ? "" : "s"}`; };
/** The line under an email's name, with the owner's own timing where it has one. */
export function whenLine(id: string, saved: { delayHours?: number; delayDays?: number; afterDays?: number; waitHours?: number; offer?: CartOffer | null } = {}): string {
  if (isCartReminder(id)) {
    const offer = id === "abandoned_cart_step3" ? cartOffer(saved) : null;
    return `${hoursWords(cartWaitHours(id, saved))} after they leave${offer ? `, with ${offer.type === "freeship" ? "free shipping" : offerWords(offer, MONEY_SIGN)}` : ""}`;
  }
  if (id === "welcome_offer") return `${emailLine(id).when}, with ${welcomeWords(welcomeChoice(saved as WelcomeOfferSettings).offer, MONEY_SIGN)}`;
  if (id === "birthday_treat") return (saved as BirthdaySettings).send === "day" ? "On their birthday" : "The Monday of their birthday week";
  if (id === "first_hello") return `${pickLabel(HELLO_WAITS, saved.delayDays, 2)} after their first order`;
  if (id === "missed_you") return `Once, after ${pickLabel(MISSED_WAITS, saved.afterDays, 90)} without an order`;
  if (id === "still_thinking") return `${DELAY_WORDS[saved.delayHours || 24] || "1 day"} after they looked at something`;
  if (id === "review_request") { const days = Number(saved.delayDays) || 14; return `${days} ${days === 1 ? "day" : "days"} after it ships`; }
  return emailLine(id).when;
}

/** What the owner sees in place of `{{order_id}}` and the rest. */
const TOKEN_LABELS: Record<string, string> = {
  customer_name: "Customer name", order_id: "Order number", order_url: "Order link", items_list: "What's in the parcel", total_price: "Total",
  shipping_method: "Shipping method", delivery_estimate: "When it should arrive", tracking_carrier: "Carrier", tracking_number: "Tracking number",
  tracking_url: "Tracking link", cart_url: "Cart link", payment_method: "How they'll pay", expires_on: "Closing date", note: "Your note", email: "Their email",
  status: "Delivery status", request: "What they asked for", answer: "Your answer", book_titles: "What they bought", item_title: "Product name", item_price: "Price", launch_date: "When it goes on sale", price_off: "How much less", offer: "What they get",
  recipient_name: "Who it's for", sender_name: "Who sent it", amount: "Amount", code: "Gift card code", message: "Their message", expires: "When it expires",
  shop_url: "Shop link", shop_name: "Shop name",
};
export function tokenLabel(name: string, templateId?: string): string {
  if (name === "items_table" && templateId === "first_hello") return "What they bought, with its photo";
  if (name === "items_table" && templateId?.startsWith("launch_")) return "The product, with its photo";
  if (name === "items_table" && templateId === "missed_you") return "Your three newest products";
  if (name === "items_table" && templateId?.startsWith("abandoned_cart")) return "What they left";
  if (name === "code" && templateId !== "gift_card") return "Their code";
  if (name === "items_table") return templateId === "still_thinking" || templateId === "price_drop" ? "The product, with its photo and price" : "The order, with photos and prices";
  return TOKEN_LABELS[name] || name.replace(/_/g, " ");
}
/** Swaps the codes in a check's sentence for the words on the page. */
export const plainTokens = (text: string, templateId?: string) => text.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (all, name: string) => (name in TOKEN_LABELS || name === "items_table" ? `“${tokenLabel(name, templateId)}”` : all));

/** "Change the words" on another page: the email Settings › Emails opens with, and the page its Back button returns to. */
let nextEmail: { id: TemplateId; back: { label: string; hash: string } } | null = null;
export const openEmailNext = (id: TemplateId, back: { label: string; hash: string }) => { nextEmail = { id, back }; };
export function takeNextEmail() { const next = nextEmail; nextEmail = null; return next; }
