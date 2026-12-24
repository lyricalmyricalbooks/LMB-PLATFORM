// GENERATED from src/shared/cartReminders.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Reminders about a cart left at checkout (Marketing › Bring people back › Left in the cart): up to three emails, saved in
// settings/notifications beside every other email. The first is on unless switched off, as it always was; the other two are
// off until the owner turns them on. The last one can carry an offer: a code for that one person that works once.
Object.defineProperty(exports, "__esModule", { value: true });
exports.subjectWithoutOffer = exports.bodyWithoutOffer = exports.CART_REMINDER_WORDS_FR = exports.CART_REMINDER_WORDS = exports.USUAL_CART_OFFER = exports.isCartReminder = exports.CART_GAP_HOURS = exports.CART_CODE_DAYS = exports.LONGEST_CART_WAIT = exports.CART_REMINDERS = void 0;
exports.cartReminderOn = cartReminderOn;
exports.cartWaitHours = cartWaitHours;
exports.cartOffer = cartOffer;
exports.offerWords = offerWords;
exports.cartLinesTable = cartLinesTable;
exports.CART_REMINDERS = [
    { step: 1, id: "abandoned_cart", hours: 1 },
    { step: 2, id: "abandoned_cart_step2", hours: 24 },
    { step: 3, id: "abandoned_cart_step3", hours: 72 },
];
/** A cart is forgotten after 7 days, so the longest wait leaves a day for the email to go. */
exports.LONGEST_CART_WAIT = 144;
/** A reminder's code works on the day it is sent and this many days after. */
exports.CART_CODE_DAYS = 3;
/** Two reminders about one cart are never closer together than this. */
exports.CART_GAP_HOURS = 18;
const isCartReminder = (id) => exports.CART_REMINDERS.some((r) => r.id === id);
exports.isCartReminder = isCartReminder;
function cartReminderOn(id, saved) {
    return id === "abandoned_cart" ? saved?.enabled !== false : saved?.enabled === true;
}
/** How long after they leave it goes, in whole hours. */
function cartWaitHours(id, saved) {
    const usual = exports.CART_REMINDERS.find((r) => r.id === id)?.hours ?? 1;
    const hours = Number(saved?.waitHours);
    return Number.isInteger(hours) && hours >= 1 && hours <= exports.LONGEST_CART_WAIT ? hours : usual;
}
/** What the last reminder offers until the owner picks: they see it on the page before they switch it on. */
exports.USUAL_CART_OFFER = { type: "percentage", value: 10 };
/** The offer the last reminder carries, or null for none (saved as null). A value that makes no sense is no offer. */
function cartOffer(saved) {
    const offer = saved?.offer === undefined ? exports.USUAL_CART_OFFER : saved.offer;
    if (!offer)
        return null;
    if (offer.type === "freeship")
        return { type: "freeship", value: 0 };
    const value = Math.round(Number(offer.value) * 100) / 100;
    if (!Number.isFinite(value) || value <= 0)
        return null;
    if (offer.type === "percentage")
        return value <= 100 ? { type: "percentage", value } : null;
    return offer.type === "fixed" ? { type: "fixed", value } : null;
}
/** "10% off", "$5 off", "Free shipping". `sign` is the shop's own currency sign. */
function offerWords(offer, sign = "$", french = false) {
    if (offer.type === "freeship")
        return french ? "Livraison gratuite" : "Free shipping";
    const value = String(offer.value);
    if (offer.type === "percentage")
        return french ? `${value.replace(".", ",")} % de rabais` : `${value}% off`;
    const money = Number.isInteger(offer.value) ? value : offer.value.toFixed(2);
    return french ? `${money.replace(".", ",")} $ de rabais` : `${sign}${money} off`;
}
/** The words each reminder starts with. The first one's are with the shop's other emails, unchanged. */
exports.CART_REMINDER_WORDS = {
    abandoned_cart_step2: {
        subject: "Still thinking it over?",
        body: "Write back if you have a question. A real person answers.\n\n{{items_table}}",
        buttonText: "Go to your cart",
        signoff: "The {{shop_name}} team",
    },
    abandoned_cart_step3: {
        subject: "{{offer}}, if you still want it",
        body: "This is our last note about it.\n\nYour code works once, for three days.\n{{code}}\n\n{{items_table}}",
        buttonText: "Finish my order",
        signoff: "The {{shop_name}} team",
    },
};
exports.CART_REMINDER_WORDS_FR = {
    abandoned_cart_step2: {
        subject: "Vous y pensez encore?",
        body: "Une question? Répondez à ce courriel. Une vraie personne vous répondra.\n\n{{items_table}}",
        buttonText: "Voir mon panier",
        signoff: "L'équipe {{shop_name}}",
    },
    abandoned_cart_step3: {
        subject: "{{offer}}, si ça vous tente encore",
        body: "C'est notre dernier message à ce sujet.\n\nVotre code fonctionne une seule fois, pendant trois jours.\n{{code}}\n\n{{items_table}}",
        buttonText: "Terminer ma commande",
        signoff: "L'équipe {{shop_name}}",
    },
};
const ABOUT_OFFER = /\{\{\s*(?:code|offer)\s*\}\}/;
/** A last reminder with no offer: the paragraphs about it go, and so does a subject that names it. */
const bodyWithoutOffer = (body) => String(body || "").split(/\n{2,}/).filter((part) => !ABOUT_OFFER.test(part)).join("\n\n");
exports.bodyWithoutOffer = bodyWithoutOffer;
const subjectWithoutOffer = (subject, french = false) => (ABOUT_OFFER.test(subject) ? (french ? "Votre panier est encore là" : "Your cart is still here") : subject);
exports.subjectWithoutOffer = subjectWithoutOffer;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/** The list in the first reminder. Every value arrives as the text to show. */
function cartLinesTable(lines, total, totalLabel = "Total") {
    return `<div style="margin: 20px 0; border-top: 1px solid #eee; padding-top: 15px;"><table style="width: 100%; border-collapse: collapse; font-size: 13px;">${lines.map((line) => `<tr style="border-bottom: 1px solid #eee;"><td style="padding: 8px 0;">${esc(line.title)} (x${line.qty})</td><td style="padding: 8px 0; text-align: right; font-family: monospace;">${line.amount}</td></tr>`).join("")}<tr style="font-weight: bold;"><td style="padding: 12px 0;">${totalLabel}</td><td style="padding: 12px 0; text-align: right; font-family: monospace;">${total}</td></tr></table></div>`;
}
