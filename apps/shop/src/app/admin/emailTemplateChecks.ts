/**
 * Settings › Notifications template rules (pure): which placeholders each email knows, the
 * sample values the live preview fills in, and the checks shown under the editor. The server
 * mirror of REQUIRED_PLACEHOLDERS is functions/emailOutbox.js (parity checked in emailTemplateChecks.test.ts).
 */

import { cartOffer, type CartReminderSettings } from "../../shared/cartReminders";
import { DEFAULT_SHOP_NAME } from "../features/site/shopIdentity";
import { BANK_TRANSFER_FULL, HOME_CARRIER, MONEY_SIGN, SAMPLE_CARRIER_SERVICE } from "./moneySign";

export type TemplateId =
  | "order_confirmation" | "order_pending_payment" | "shipping_confirmation" | "abandoned_cart" | "order_cancelled"
  | "order_refunded" | "customer_welcome" | "delivery_update" | "contact_reply" | "gift_card" | "review_request"
  | "return_answer"
  | "payment_link" | "payment_link_reminder" | "part_shipped" | "carrier_delivery_update" | "request_received" | "payment_failed"
  | "order_picked_up" | "still_thinking" | "price_drop" | "launch_joined" | "launch_early" | "launch_out" | "first_hello" | "missed_you" | "abandoned_cart_step2" | "abandoned_cart_step3" | "welcome_offer" | "birthday_treat";

export type TemplateFields = {
  subject: string; body: string; buttonText: string; signoff: string; enabled?: boolean;
  /** The owner's French words (code plan 25.9), sent to shoppers who ordered in French; an empty field uses the French default. */
  fr?: Partial<Record<"subject" | "body" | "buttonText" | "signoff", string>>;
};

export const PLACEHOLDERS: Record<TemplateId, string[]> = {
  order_confirmation: ["customer_name", "order_id", "order_url", "items_table", "total_price", "shipping_method", "delivery_estimate", "shop_name"],
  order_pending_payment: ["customer_name", "order_id", "total_price", "payment_method", "items_table", "shop_name"],
  shipping_confirmation: ["customer_name", "order_id", "tracking_carrier", "tracking_number", "tracking_url", "shop_name"],
  part_shipped: ["customer_name", "order_id", "tracking_carrier", "tracking_number", "tracking_url", "items_list", "shop_name"],
  abandoned_cart: ["customer_name", "cart_url", "items_table", "shop_name"],
  abandoned_cart_step2: ["customer_name", "items_table", "shop_name"],
  abandoned_cart_step3: ["customer_name", "offer", "code", "items_table", "shop_name"],
  welcome_offer: ["offer", "code", "expires", "shop_name"],
  birthday_treat: ["customer_name", "offer", "code", "expires", "shop_name"],
  order_cancelled: ["customer_name", "order_id", "shop_name"],
  payment_link: ["customer_name", "order_id", "total_price", "expires_on", "note", "shop_name"],
  payment_link_reminder: ["customer_name", "order_id", "total_price", "expires_on", "shop_name"],
  order_refunded: ["customer_name", "order_id", "total_price", "shop_name"],
  customer_welcome: ["customer_name", "email", "shop_name"],
  delivery_update: ["customer_name", "order_id", "status", "tracking_carrier", "tracking_number", "tracking_url", "shop_name"],
  carrier_delivery_update: ["customer_name", "order_id", "status", "tracking_carrier", "tracking_number", "tracking_url", "shop_name"],
  request_received: ["customer_name", "order_id", "request", "shop_name"],
  return_answer: ["customer_name", "order_id", "answer", "shop_name"],
  payment_failed: ["customer_name", "order_id", "total_price", "shop_name"],
  order_picked_up: ["customer_name", "order_id", "shop_name"],
  contact_reply: ["customer_name", "email", "shop_name"],
  review_request: ["customer_name", "order_id", "book_titles", "items_table", "shop_name"],
  still_thinking: ["item_title", "item_price", "items_table", "shop_name"],
  price_drop: ["item_title", "item_price", "price_off", "items_table", "shop_name"],
  launch_joined: ["item_title", "launch_date", "items_table", "shop_name"],
  launch_early: ["customer_name", "item_title", "launch_date", "items_table", "shop_name"],
  launch_out: ["item_title", "items_table", "shop_name"],
  first_hello: ["customer_name", "item_title", "items_table", "shop_name"],
  missed_you: ["customer_name", "items_table", "shop_name"],
  gift_card: ["recipient_name", "sender_name", "amount", "code", "message", "expires", "shop_url", "shop_name"],
};

/** A line the server adds back when an edit drops it — without it the email is useless. */
export const REQUIRED_PLACEHOLDERS: Partial<Record<TemplateId, Record<string, string>>> = {
  gift_card: { code: "Your gift card code: {{code}}" },
  abandoned_cart_step3: { code: "Your code: {{code}}" },
  welcome_offer: { code: "Your code: {{code}}" },
  birthday_treat: { code: "Your code: {{code}}" },
};
/** The same lines in a French email (functions/emailOutbox.js REQUIRED_PLACEHOLDERS_FR). */
export const REQUIRED_PLACEHOLDERS_FR: Partial<Record<TemplateId, Record<string, string>>> = {
  gift_card: { code: "Votre code de carte-cadeau : {{code}}" },
  abandoned_cart_step3: { code: "Votre code : {{code}}" },
  welcome_offer: { code: "Votre code : {{code}}" },
  birthday_treat: { code: "Votre code : {{code}}" },
};
export type EmailLanguage = "en" | "fr";
const requiredLines = (templateId: TemplateId, language: EmailLanguage) =>
  (language === "fr" ? REQUIRED_PLACEHOLDERS_FR : REQUIRED_PLACEHOLDERS)[templateId] || {};

const SAMPLE: Record<string, string> = {
  items_list: "1 × Canvas tote bag",
  launch_date: "soon",
  request: "return",
  answer: "That's fine. Pack it well, print the label and drop it at any post office by the end of next week.",
  item_title: "Canvas tote bag", item_price: `${MONEY_SIGN}35.00`, price_off: `${MONEY_SIGN}9`,
  book_titles: "Canvas tote bag", customer_name: "Maya Chen", order_id: "A1042", tracking_carrier: HOME_CARRIER, tracking_number: "123456789012",
  total_price: `${MONEY_SIGN}45.00`, payment_method: BANK_TRANSFER_FULL, email: "maya@example.com", status: "out for delivery",
  tracking_url: "#", cart_url: "#", order_url: "#", shipping_method: SAMPLE_CARRIER_SERVICE,
  delivery_estimate: "2-4 business days after shipping", recipient_name: "Sam", sender_name: "Maya", amount: `${MONEY_SIGN}50.00`,
  code: "ABCD-EFGH-JKMN-PQRS", offer: "10% off", expires: "It never expires.", expires_on: "November 5, 2026", shop_url: "#", items_table: "", shop_name: DEFAULT_SHOP_NAME,
};

const TOKEN = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;

/** The body as the server sends it: required lines added back. */
export function withRequiredPlaceholders(templateId: TemplateId, body: string, language: EmailLanguage = "en"): string {
  let text = String(body ?? "");
  for (const [token, line] of Object.entries(requiredLines(templateId, language))) {
    if (!new RegExp(`\\{\\{\\s*${token}\\s*\\}\\}`).test(text)) text = `${text.trimEnd()}\n\n${line}`;
  }
  return text;
}

/** Fills sample values; placeholders this email doesn't know read as blank (as the server sends them). */
export function fillSample(templateId: TemplateId, text: string, values: Record<string, string> = {}): string {
  const known = new Set(PLACEHOLDERS[templateId] || []);
  return String(text ?? "").replace(TOKEN, (_, name: string) => {
    if (!known.has(name)) return "";
    if (values[name]) return values[name];
    if (name === "message") return templateId === "gift_card" ? "Happy birthday! Enjoy something new to read." : "";
    return SAMPLE[name] ?? "";
  });
}

export type TemplateProblem = { tone: "warning" | "danger"; text: string };

/** What the editor warns about under a template. */
export function templateProblems(templateId: TemplateId, fields: TemplateFields, language: EmailLanguage = "en"): TemplateProblem[] {
  const out: TemplateProblem[] = [];
  const known = new Set(PLACEHOLDERS[templateId] || []);
  const unknown = new Set<string>();
  for (const value of [fields.subject, fields.body, fields.buttonText, fields.signoff]) {
    for (const match of String(value ?? "").matchAll(TOKEN)) if (!known.has(match[1])) unknown.add(match[1]);
  }
  if (unknown.size) {
    out.push({ tone: "warning", text: `${[...unknown].map(n => `{{${n}}}`).join(", ")} ${unknown.size === 1 ? "isn't a detail" : "aren't details"} this email can fill in, so ${unknown.size === 1 ? "it's" : "they're"} left blank. Take ${unknown.size === 1 ? "it" : "them"} out and use the Add buttons instead.` });
  }
  const outsideBody = [fields.subject, fields.buttonText, fields.signoff].some(v => /\{\{\s*items_table\s*\}\}/.test(String(v ?? "")));
  if (outsideBody) out.push({ tone: "warning", text: `{{items_table}} is ${templateId === "still_thinking" || templateId === "price_drop" ? "the picture and price" : templateId.startsWith("abandoned_cart") ? "what they left" : templateId === "first_hello" || templateId === "launch_joined" || templateId === "launch_out" ? "the picture" : templateId === "missed_you" ? "the newest products" : "the order table"}, so it only works in the body copy. Anywhere else it will be left blank.` });
  if (!String(fields.subject ?? "").trim()) out.push({ tone: "danger", text: "The subject is empty, so the usual one goes out." });
  if (!String(fields.body ?? "").trim()) out.push({ tone: "danger", text: "The message is empty, so the usual words go out." });
  // A cart reminder with no offer has no code to miss.
  const needsCode = templateId !== "abandoned_cart_step3" || !!cartOffer(fields as CartReminderSettings);
  for (const [token, line] of needsCode ? Object.entries(requiredLines(templateId, language)) : []) {
    if (!new RegExp(`\\{\\{\\s*${token}\\s*\\}\\}`).test(fields.body || "")) {
      out.push({ tone: "warning", text: `{{${token}}} is missing from the body. The line "${line}" will be added at the end so customers still get it.` });
    }
  }
  return out;
}

/** Every template with a problem, for the tab badges and the SaveBar message. */
export function problemTemplates(templates: Record<string, TemplateFields | undefined>): Record<string, TemplateProblem[]> {
  const out: Record<string, TemplateProblem[]> = {};
  for (const [id, fields] of Object.entries(templates)) {
    if (!fields) continue;
    const problems = templateProblems(id as TemplateId, fields);
    if (problems.length) out[id] = problems;
  }
  return out;
}
