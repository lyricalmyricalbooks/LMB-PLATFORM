// A customer email as the admin draws it: every email's default words, and the preview built from the saved words, the
// shop's look and a sample (Settings › Emails and Marketing › Bring people back). Mirrors compileEmailTemplate in
// functions/index.js.
import { useRef, useState } from "react";
import { placeItemsTable, risoButton, risoCode, risoLayout } from "./emailTheme";
import { orderPreviewVars, previewItemsTable, previewProductCard, previewProductRow, sampleDrop, type PreviewProduct } from "./emailPreviewData";
import type { PriceDropRules } from "./PriceDropSettings";
import { MONEY_SIGN } from "./moneySign";
import type { StillThinkingTimes } from "./StillThinkingSettings";
import { fillSample, PLACEHOLDERS, withRequiredPlaceholders, type EmailLanguage, type TemplateFields } from "./emailTemplateChecks";
import { FRENCH_DEFAULTS } from "./emailFrenchDefaults";
import { bodyWithoutOffer, CART_REMINDER_WORDS, cartLinesTable, cartOffer, offerWords, subjectWithoutOffer, type CartReminderSettings } from "../../shared/cartReminders";
import { bodyWithoutLastDay, lastDayWords, WELCOME_OFFER_WORDS, welcomeChoice, welcomeWords, type WelcomeOfferSettings } from "../../shared/welcomeOffer";
import { BIRTHDAY_WORDS, birthdayChoice, birthdayValues, type BirthdaySettings } from "../../shared/birthdayTreat";
import { DEFAULT_SHOP_NAME } from "../features/site/shopIdentity";

export type NotificationSettings = {
  brand: {
    logoUrl: string;
    brandColor: string;
    emailTheme?: "light" | "dark" | "market" | "index";
    resendApiKey?: string;
    resendApiKeyStored?: boolean;
  };
  order_confirmation: TemplateFields;
  order_pending_payment: TemplateFields;
  shipping_confirmation: TemplateFields;
  /** Part of an order sent in its own parcel (code plan 24.5). */
  part_shipped: TemplateFields;
  /** The three reminders about a cart left at checkout (shared/cartReminders.ts); the second and last are off until switched on. */
  abandoned_cart: TemplateFields & CartReminderSettings;
  abandoned_cart_step2: TemplateFields & CartReminderSettings;
  abandoned_cart_step3: TemplateFields & CartReminderSettings;
  /** Newsletter › Welcome offer (functions/welcomeOfferJobs.js), off unless switched on. */
  welcome_offer: TemplateFields & WelcomeOfferSettings;
  birthday_treat: TemplateFields & BirthdaySettings;
  order_cancelled: TemplateFields;
  order_refunded: TemplateFields;
  customer_welcome: TemplateFields;
  delivery_update: TemplateFields;
  /** A shipped parcel is out for delivery or delivered (code plan 25.5); off until switched on. */
  carrier_delivery_update: TemplateFields;
  /** The shopper asked to cancel or return an order (code plan 25.7). */
  request_received: TemplateFields;
  return_answer: TemplateFields;
  /** A delayed bank payment failed after checkout (code plan 25.8). */
  payment_failed: TemplateFields;
  /** A pickup order the owner marked collected (code plan 25.6). */
  order_picked_up: TemplateFields;
  /** Two days before an unpaid payment link closes (code plan 21.5). */
  payment_link: TemplateFields;
  payment_link_reminder: TemplateFields;
  contact_reply: TemplateFields;
  gift_card: TemplateFields;
  /** Off unless switched on (server checks enabled === true); sent delayDays after shipping. */
  review_request: TemplateFields & { delayDays?: number };
  /** Off unless switched on; one email about the last product a subscriber looked at (functions/stillThinking.js). */
  still_thinking: TemplateFields & StillThinkingTimes;
  /** Off unless switched on; the owner lowers a price and tells the people who saved it (functions/priceDrop.js). */
  price_drop: TemplateFields & PriceDropRules;
  /** Products › Launches (functions/launches.js), both on. */
  launch_joined: TemplateFields;
  launch_early: TemplateFields;
  launch_out: TemplateFields;
  /** Marketing › Bring people back (functions/bringBack.js), both off unless switched on. */
  first_hello: TemplateFields & { delayDays?: number };
  missed_you: TemplateFields & { afterDays?: number };
  /** Older saved switch for the shop's new-order email; read only as shopAlerts.newOrder's fallback. */
  new_order_admin?: { enabled?: boolean };
  /** Emails to the shop itself; on unless switched off. */
  shopAlerts: { newOrder: boolean; shipped: boolean; dailyOrderDigest?: boolean; lowStock?: boolean; salesTaxPermit?: boolean; taxDates?: boolean; weeklySummary?: boolean; monthlySearch?: boolean; fairDaySummary?: boolean; socialPostFailed?: boolean };
};

export type TemplateKey = Exclude<keyof NotificationSettings, "brand" | "new_order_admin" | "shopAlerts">;

export const DEFAULT_SETTINGS: NotificationSettings = {
  brand: {
    logoUrl: "",
    brandColor: "#a9e8c6",
    emailTheme: "light",
    resendApiKey: ""
  },
  order_confirmation: {
    subject: "Order confirmed: {{order_id}}",
    body: "Hi {{customer_name}},\n\nThank you for your purchase! We've received your order and are preparing it for shipment. We will send you another email when it has shipped.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  order_pending_payment: {
    subject: "Order received — payment needed: {{order_id}}",
    body: "Hi {{customer_name}},\n\nThank you for your order! It is reserved for you, but it is not paid yet. Please pay {{total_price}} by {{payment_method}} using the instructions below. We'll confirm by email as soon as your payment arrives and then prepare your order.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  shipping_confirmation: {
    subject: "Your order is on the way!",
    body: "Hi {{customer_name}},\n\nGood news! Your order {{order_id}} has shipped with {{tracking_carrier}} and is on its way.\n\nTracking number: {{tracking_number}}\n\nUse the button below to follow your parcel on the carrier's website.",
    buttonText: "Track your shipment",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  // Mirrors functions/index.js DEFAULT_NOTIFICATIONS.part_shipped.
  part_shipped: {
    subject: "Part of your order {{order_id}} is on the way",
    body: "Hi {{customer_name}},\n\nPart of your order {{order_id}} has shipped with {{tracking_carrier}}:\n\n{{items_list}}\n\nTracking number: {{tracking_number}}\n\nThe rest of your order will follow in another parcel, and we'll email you when it ships.",
    buttonText: "Track this parcel",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  abandoned_cart: {
    subject: "Did you forget something?",
    body: "Hi {{customer_name}},\n\nWe noticed you left some items in your cart. We've saved them for you, so you can easily complete your purchase whenever you're ready!",
    buttonText: "Resume purchase",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  abandoned_cart_step2: { ...CART_REMINDER_WORDS.abandoned_cart_step2, enabled: false },
  abandoned_cart_step3: { ...CART_REMINDER_WORDS.abandoned_cart_step3, enabled: false },
  welcome_offer: { ...WELCOME_OFFER_WORDS, enabled: false },
  birthday_treat: { ...BIRTHDAY_WORDS, enabled: false },
  order_cancelled: {
    subject: "Order cancelled: {{order_id}}",
    body: "Hi {{customer_name}},\n\nYour order has been cancelled and you will not be charged. If you have any questions, please contact us.",
    buttonText: "",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  order_refunded: {
    subject: "Order refunded: {{order_id}}",
    body: "Hi {{customer_name}},\n\nWe have successfully refunded {{total_price}} for order {{order_id}}. The funds should return to your original payment method in 5-10 business days.",
    buttonText: "",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  customer_welcome: {
    subject: "Welcome to {{shop_name}}!",
    body: "Hi {{customer_name}},\n\nThank you for creating an account with {{shop_name}}! You can now log in to view your orders, save shipping addresses, and download digital library books.",
    buttonText: "Go to your account",
    signoff: "Warmly,\nThe {{shop_name}} team",
    enabled: true
  },
  contact_reply: {
    subject: "We got your message",
    body: "Hi {{customer_name}},\n\nThanks for getting in touch with {{shop_name}}! We've received your message and will reply as soon as we can.",
    buttonText: "",
    signoff: "Warmly,\nThe {{shop_name}} team",
    enabled: true
  },
  gift_card: {
    subject: "You've received a {{amount}} gift card",
    body: "Hi {{recipient_name}},\n\n{{sender_name}} sent you a {{amount}} gift card for {{shop_name}}.\n\n{{message}}\n\nYour gift card code: {{code}}\n\nEnter this code at checkout to use it. Any balance left over stays on the card for next time. {{expires}}",
    buttonText: "Shop now",
    signoff: "Happy reading,\nThe {{shop_name}} team",
    enabled: true
  },
  // Mirrors functions/index.js DEFAULT_NOTIFICATIONS.payment_link (Orders › order to pay › Send by email).
  payment_link: {
    subject: "Your order {{order_id}} from {{shop_name}} is ready to pay",
    body: "Hi {{customer_name}},\n\nYour order from {{shop_name}} is ready. The total is {{total_price}}, and you can pay by card until {{expires_on}}.\n\n{{note}}",
    buttonText: "Pay now",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  // Mirrors functions/index.js DEFAULT_NOTIFICATIONS.payment_link_reminder.
  payment_link_reminder: {
    subject: "Reminder: your order {{order_id}} is ready to pay",
    body: "Hi {{customer_name}},\n\nJust a reminder that your order from {{shop_name}} is waiting for payment. The total is {{total_price}}, and the payment link stays open until {{expires_on}}.",
    buttonText: "Pay now",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  delivery_update: {
    subject: "Delivery Update: Your order is {{status}}",
    body: "Hi {{customer_name}},\n\nYour package tracking status has been updated: {{status}}.\n\nCarrier: {{tracking_carrier}}\nTracking: {{tracking_number}}",
    buttonText: "Track shipment",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  // Mirrors functions/index.js DEFAULT_NOTIFICATIONS.carrier_delivery_update, request_received and payment_failed.
  carrier_delivery_update: {
    subject: "Your order {{order_id}} is {{status}}",
    body: "Hi {{customer_name}},\n\nYour order {{order_id}} is {{status}}.\n\nCarrier: {{tracking_carrier}}\nTracking number: {{tracking_number}}",
    buttonText: "Track your parcel",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: false
  },
  request_received: {
    subject: "We got your request for order {{order_id}}",
    body: "Hi {{customer_name}},\n\nThanks for letting us know. We received your request to {{request}} order {{order_id}}, and we'll reply by email soon with the next steps.",
    buttonText: "View your order",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  return_answer: {
    subject: "About your return, order {{order_id}}",
    body: "Hi {{customer_name}},\n\nWe've looked at your request to return something from order {{order_id}}.\n\n{{answer}}",
    buttonText: "View your order",
    signoff: "Best,\nThe {{shop_name}} team",
    enabled: true
  },
  payment_failed: {
    subject: "Your payment for order {{order_id}} didn't go through",
    body: "Hi {{customer_name}},\n\nYour bank let us know that the {{total_price}} payment for order {{order_id}} didn't go through, so the order isn't paid yet.\n\nIf you'd still like it, reply to this email and we'll help you pay another way.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  // Mirrors functions/index.js DEFAULT_NOTIFICATIONS.order_picked_up.
  order_picked_up: {
    subject: "Thanks for picking up order {{order_id}}",
    body: "Hi {{customer_name}},\n\nYou've picked up order {{order_id}}. Thank you for shopping with {{shop_name}}! Keep this email as your receipt.",
    buttonText: "View your order",
    signoff: "Thanks,\nThe {{shop_name}} team",
    enabled: true
  },
  // Mirrors functions/reviewRequests.js REVIEW_REQUEST_TEMPLATE.
  review_request: {
    subject: "How are you finding your book?",
    body: "Hi {{customer_name}},\n\nWe hope your books from order {{order_id}} arrived safely. If you have a moment, we'd love to hear what you think — a short review helps other readers find their next book. Each title below opens its page, where the review form is.",
    buttonText: "Write a review",
    signoff: "Thanks for reading,\nThe {{shop_name}} team",
    enabled: false,
    delayDays: 14
  },
  // Mirrors functions/stillThinking.js STILL_THINKING_TEMPLATE.
  still_thinking: {
    subject: "Still on your mind?",
    body: "You had a look at {{item_title}}. Here it is, whenever you're ready.\n\n{{items_table}}",
    buttonText: "Look again",
    signoff: "The {{shop_name}} team",
    enabled: false,
    delayHours: 24,
    everyDays: 7
  },
  // Mirrors functions/priceDrop.js PRICE_DROP_TEMPLATE.
  price_drop: {
    subject: "The one you saved is {{price_off}} less",
    body: "You saved {{item_title}}. It's now {{item_price}}.\n\n{{items_table}}",
    buttonText: "Get it now",
    signoff: "The {{shop_name}} team",
    enabled: false,
    dropPercent: 10,
    everyDays: 30
  },
  // These three mirror functions/launches.js and earlyAccess.js.
  launch_joined: {
    subject: "You're on the list",
    body: "{{item_title}} will be on sale {{launch_date}}. We'll write to you then.\n\n{{items_table}}",
    buttonText: "Have another look",
    signoff: "The {{shop_name}} team",
    enabled: true
  },
  launch_early: {
    subject: "You're in early",
    body: "Hi {{customer_name}},\n\n{{item_title}} is yours to buy now. It opens to everyone {{launch_date}}.\n\n{{items_table}}",
    buttonText: "Buy it now",
    signoff: "The {{shop_name}} team",
    enabled: true
  },
  launch_out: {
    subject: "On sale now: {{item_title}}",
    body: "You asked us to tell you, so here it is.\n\n{{items_table}}",
    buttonText: "Get yours",
    signoff: "The {{shop_name}} team",
    enabled: true
  },
  // These two mirror functions/bringBack.js.
  first_hello: {
    subject: "Thank you for your first order, {{customer_name}}",
    body: "It means a lot to have you with us. Here's what you chose, if you'd like another look at it.\n\n{{items_table}}",
    buttonText: "Take another look",
    signoff: "The {{shop_name}} team",
    enabled: false,
    delayDays: 2
  },
  missed_you: {
    subject: "It's been a while, {{customer_name}}",
    body: "We'd love to see you again. Here's what's newest in the shop.\n\n{{items_table}}",
    buttonText: "See what's new",
    signoff: "The {{shop_name}} team",
    enabled: false,
    afterDays: 90
  },
  shopAlerts: { newOrder: true, shipped: true, dailyOrderDigest: true, lowStock: true, salesTaxPermit: true, taxDates: true, weeklySummary: true, monthlySearch: true, fairDaySummary: true, socialPostFailed: true }
};

export const TEMPLATE_IDS = Object.keys(DEFAULT_SETTINGS).filter((k) => k !== "brand" && k !== "new_order_admin" && k !== "shopAlerts") as TemplateKey[];
export const WORD_FIELDS = ["subject", "body", "buttonText", "signoff"] as const;
/** Emails with no order behind them: they follow the shop's own language, not the shopper's (functions/emailFrench.js). */
export const NO_ORDER_EMAILS = new Set<string>(["customer_welcome", "contact_reply", "abandoned_cart", "abandoned_cart_step2", "abandoned_cart_step3", "still_thinking", "price_drop", "launch_joined", "launch_early", "launch_out", "first_hello", "missed_you", "welcome_offer", "birthday_treat"]);
/** Emails that stay off until the owner switches them on (the server checks `enabled === true`). */
export const OFF_UNTIL_ON = new Set<string>(["review_request", "abandoned_cart_step2", "abandoned_cart_step3", "still_thinking", "price_drop", "first_hello", "missed_you", "welcome_offer", "birthday_treat"]);
/** Emails that greet by first name. */
export const FIRST_NAME_EMAILS = new Set<string>(["price_drop", "launch_early", "first_hello", "missed_you", "birthday_treat", "abandoned_cart", "abandoned_cart_step2", "abandoned_cart_step3"]);
/** Emails that bring people back: they wait until the shop has a postal address to show. */
export const NEEDS_ADDRESS: TemplateKey[] = ["still_thinking", "price_drop", "first_hello", "missed_you", "abandoned_cart_step2", "abandoned_cart_step3", "welcome_offer", "birthday_treat"];
/** Emails about products rather than an order, so the preview shows the shop's own. */
export const PRODUCT_EMAILS = new Set<string>([...NEEDS_ADDRESS.filter((id) => id !== "welcome_offer" && id !== "birthday_treat"), "abandoned_cart", "launch_joined", "launch_early", "launch_out"]);
/** Emails about a launch: the product's photo and name, no price. */
export const LAUNCH_EMAILS = new Set<string>(["launch_joined", "launch_early", "launch_out"]);
/** The greeting name in a sample. */
export const sampleName = (templateId: string): Record<string, string> => (FIRST_NAME_EMAILS.has(templateId) ? { customer_name: "Ann" } : {});
export type WordField = typeof WORD_FIELDS[number];
/** Status and request words as a French email fills them (functions/emailFrench.js VALUES_FR). */
export const FRENCH_SAMPLES = { status: "en cours de livraison", request: "retourner" };

/** The words shown and sent for `templateId` in `language`: the English template, or its French words over the French defaults. */
export function wordsFor(templateId: TemplateKey, data: NotificationSettings, language: EmailLanguage, defaults = DEFAULT_SETTINGS): TemplateFields {
  const template = data[templateId] || defaults[templateId];
  const french = FRENCH_DEFAULTS[templateId];
  if (language !== "fr" || !french) return template;
  const saved = template.fr || {};
  const pick = (k: WordField) => (typeof saved[k] === "string" ? saved[k]! : french[k]);
  return { subject: pick("subject"), body: pick("body"), buttonText: pick("buttonText"), signoff: pick("signoff"), enabled: template.enabled, ...("offer" in template ? { offer: template.offer } : {}), ...("days" in template ? { days: template.days } : {}) };
}

/** Stands in for the shop's own product until one is read, or in an empty shop. */
export const SAMPLE_PRODUCT: PreviewProduct = { title: "Canvas tote bag", price: fillSample("still_thinking", "{{item_price}}", {}), photo: "" };

/** The products in an email that brings people back: the newest three side by side, or the one they looked at or bought. */
function productsTable(templateId: TemplateKey, products: PreviewProduct[], theme?: string) {
  if (templateId === "abandoned_cart") return cartLinesTable([{ title: products[0].title, qty: 1, amount: products[0].price }], products[0].price);
  if (templateId === "missed_you") return previewProductRow(products.slice(0, 3), theme);
  if (templateId === "price_drop") return previewProductCard({ was: sampleDrop(products[0]).was, ...products[0] }, theme);
  return previewProductCard(templateId === "first_hello" || LAUNCH_EMAILS.has(templateId) ? { ...products[0], price: "" } : products[0], theme);
}

/** The welcome email's code, offer and last day, as if somebody joined today. */
function welcomeSample(saved: WelcomeOfferSettings | undefined, french: boolean): Record<string, string> {
  const { offer, days } = welcomeChoice(saved);
  const last = days ? new Date(Date.now() + days * 86400000).toLocaleDateString("en-CA") : null;
  return { code: "HELLO-7Q3FXB", offer: welcomeWords(offer, MONEY_SIGN, french), expires: lastDayWords(last, french) };
}

/** The birthday email's code, what it is worth and its last day, as the sample shows them. */
function birthdaySample(saved: BirthdaySettings | undefined, french: boolean): Record<string, string> {
  const choice = birthdayChoice(saved);
  return birthdayValues(choice, "BDAY-7Q3FXB", new Date(Date.now() + choice.days * 86400000).toLocaleDateString("en-CA"), MONEY_SIGN, french);
}

export function compilePreviewHtml(templateId: TemplateKey, data: NotificationSettings, order: any = null, shopName = DEFAULT_SHOP_NAME, defaults = DEFAULT_SETTINGS, language: EmailLanguage = "en", products: PreviewProduct[] = [SAMPLE_PRODUCT], more: Record<string, string> = {}) {
  const brand: Partial<NotificationSettings["brand"]> = data.brand || {};
  const product = products[0] || SAMPLE_PRODUCT;
  const brandColor = brand.brandColor || "#a9e8c6";
  const french = language === "fr" && !!FRENCH_DEFAULTS[templateId];
  const template = wordsFor(templateId, data, language, defaults);
  // Same rules as the server: empty fields fall back to the default, required lines come back,
  // unknown placeholders read as blank.
  const fallback = french ? FRENCH_DEFAULTS[templateId] : defaults[templateId];
  // The last cart reminder with no offer says nothing about one.
  const offer = templateId === "abandoned_cart_step3" ? cartOffer(data.abandoned_cart_step3) : null;
  const plain = templateId === "abandoned_cart_step3" && !offer;
  const required = withRequiredPlaceholders(templateId, template.body || fallback.body, french ? "fr" : "en");
  const welcome = templateId === "welcome_offer" ? welcomeSample(data.welcome_offer, french) : templateId === "birthday_treat" ? birthdaySample(data.birthday_treat, french) : null;
  const body = plain ? bodyWithoutOffer(required) : welcome && !welcome.expires ? bodyWithoutLastDay(required) : required;
  const heading = template.subject || fallback.subject;
  const values = { shop_name: shopName, item_title: product.title, item_price: product.price, price_off: sampleDrop(product).off, ...sampleName(templateId), ...(offer ? { offer: offerWords(offer, MONEY_SIGN, french), code: "BACK-4TQ9" } : {}), ...(welcome || {}), ...orderPreviewVars(order), ...(french ? FRENCH_SAMPLES : {}), ...more };
  const buttonText = fillSample(templateId, template.buttonText || "", values);
  const signoff = fillSample(templateId, template.signoff || fallback.signoff, values);
  const inBody = { ...values, ...((PLACEHOLDERS[templateId as keyof typeof PLACEHOLDERS] || []).includes("code") ? { code: risoCode(fillSample(templateId, "{{code}}", values)) } : {}) };
  // {{items_table}} survives filling so it lands where the owner put it, as the server does.
  const hasTable = (PLACEHOLDERS[templateId as keyof typeof PLACEHOLDERS] || []).includes("items_table");
  const placed = placeItemsTable(fillSample(templateId, body, hasTable ? { ...inBody, items_table: "{{items_table}}" } : inBody).replace(/\n/g, "<br/>"), hasTable ? (PRODUCT_EMAILS.has(templateId) ? productsTable(templateId, products, brand.emailTheme) : previewItemsTable(order, french ? "fr" : "en")) : "");
  const finalBody = placed.body;

  const ctaButtonHtml = buttonText ? risoButton("#", buttonText, brandColor, brand.emailTheme) : "";

  const itemsTableHtml = placed.after;

  const signoffHtml = signoff.replace(/\n/g, "<br/>");

  return risoLayout(`
    <p style="margin-top:0;">${finalBody}</p>
    ${ctaButtonHtml}
    ${itemsTableHtml}
    <p style="margin-top:30px;font-weight:600;">${signoffHtml}</p>
  `, { logoUrl: brand.logoUrl || "", accent: brandColor, theme: brand.emailTheme, shopName, subject: fillSample(templateId, plain ? subjectWithoutOffer(heading, french) : heading, values) });
}

/** The email itself, as tall as it needs to be. No scripts run in it. */
export function PreviewFrame({ html, title }: { html: string; title: string }) {
  const [height, setHeight] = useState(520);
  const frame = useRef<HTMLIFrameElement>(null);
  const measure = () => { const h = frame.current?.contentDocument?.documentElement?.scrollHeight; if (h) setHeight(Math.max(320, h)); };
  return <iframe ref={frame} srcDoc={html} sandbox="allow-same-origin" title={title} style={{ height }} onLoad={measure} />;
}
