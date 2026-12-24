// GENERATED from src/shared/orderChanges.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACCOUNT_CHOICES = exports.ADDRESS_FIELDS = exports.WANT_WORDS = exports.REASON_WORDS = exports.RETURN_WANTS = exports.RETURN_REASONS = void 0;
exports.returnWish = returnWish;
exports.addressChangeProblem = addressChangeProblem;
exports.newAddress = newAddress;
exports.accountChoices = accountChoices;
// What a shopper may sort out on an order themselves (better customer accounts, stage 3): why something comes back and what
// they would like for it, and a new delivery address until the order is packed. One copy for the order page and the
// server (functions/orderRequests.js, functions/orderAddress.js), which is the one that decides.
const addressRules_1 = require("./addressRules");
const localFulfillment_1 = require("./localFulfillment");
const marketplaceSale_1 = require("./marketplaceSale");
/** Why something is coming back. "other" needs a few words. */
exports.RETURN_REASONS = ["damaged", "wrong_item", "not_expected", "wrong_size", "changed_mind", "other"];
/** What the shopper would like: only a wish, the shop still decides. */
exports.RETURN_WANTS = ["refund", "gift_card", "same_again"];
/** The reason and wish on a request, or an empty object when none were given (older pages send neither). */
function returnWish(raw) {
    return {
        ...(exports.RETURN_REASONS.includes(raw?.reason) ? { reason: raw.reason } : {}),
        ...(exports.RETURN_WANTS.includes(raw?.wants) ? { wants: raw.wants } : {}),
    };
}
/** The same two answers in the owner's words. */
exports.REASON_WORDS = {
    damaged: ["Arrived damaged", "Arrivé endommagé"],
    wrong_item: ["Not what they ordered", "Pas l’article commandé"],
    not_expected: ["Not what they expected", "Différent de ce qui était attendu"],
    wrong_size: ["Wrong size or fit", "Mauvaise taille ou coupe"],
    changed_mind: ["Changed their mind", "A changé d’avis"],
    other: ["Something else", "Autre raison"],
};
exports.WANT_WORDS = {
    refund: ["Money back", "Un remboursement"],
    gift_card: ["A gift card", "Une carte-cadeau"],
    same_again: ["The same item again", "Le même article"],
};
const SENT = ["shipped", "out_for_delivery", "delivered", "completed", "picked_up", "collected"];
const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
exports.ADDRESS_FIELDS = ["street", "unit", "city", "state", "zip", "country"];
/**
 * Why this order's delivery address can't be changed by the shopper now, or null. `operations` is the shop's private record
 * (packed, label being bought): the page can't see it, so only the server knows the order is already packed.
 */
function addressChangeProblem(order, { allowed = true, operations = null } = {}) {
    if (!order)
        return "not_found";
    if (!allowed)
        return "off";
    if (order.source === "import" || (0, marketplaceSale_1.isMarketplaceOrder)(order) || order.shipsWith)
        return "closed";
    const status = String(order.status || "").toLowerCase();
    const payment = String(order.paymentStatus || "").toLowerCase();
    const fulfillment = String(order.fulfillmentStatus || "").toLowerCase();
    if (status === "cancelled" || status === "refunded" || fulfillment === "cancelled" || payment.startsWith("refund"))
        return "closed";
    if (payment !== "paid" && payment !== "partially_refunded")
        return "not_paid";
    if ((order.fulfillmentSelection?.method || order.fulfillment?.method) === "pickup" || !order.customer?.address?.street
        || !(order.items || []).some((item) => item && item.giftCard !== true && (0, localFulfillment_1.isPhysicalItem)(item)))
        return "no_address";
    if (SENT.includes(fulfillment) || SENT.includes(status) || (Array.isArray(order.partShipments) && order.partShipments.length))
        return "already_shipped";
    if (order.labelUrl || order.trackingNumber || operations?.packed || operations?.labelPurchasePending)
        return "already_packed";
    return null;
}
/**
 * The new address, cleaned, or why it can't be used. Delivery and tax were charged for the province and country on the
 * order (and, for the shop's own delivery round, the postal code), so those stay as they are.
 */
function newAddress(order, raw) {
    const now = order?.customer?.address || {};
    const address = Object.fromEntries(exports.ADDRESS_FIELDS.map((key) => [key, String(raw?.[key] ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 200)]));
    const local = (order?.fulfillmentSelection?.method || order?.fulfillment?.method) === "local_delivery";
    const fixed = local ? ["state", "country", "zip"] : ["state", "country"];
    if (fixed.some((key) => !same(address[key], now[key])))
        return { problem: "other_region" };
    // Kept exactly as it was charged, whatever the capitals typed.
    for (const key of fixed)
        address[key] = String(now[key] || "");
    return (0, addressRules_1.addressMissing)(address).length ? { problem: "incomplete" } : { address };
}
/**
 * What a shop lets its customers do and see in their account (Settings › Customer accounts, saved at settings/website
 * `accountChoices`). Everything is on until the owner switches it off, except suggestions, which start off so the page stays about the customer's own things.
 */
exports.ACCOUNT_CHOICES = ["changeAddress", "addItems", "askCancel", "savedProducts", "giftCards", "askReview", "suggestions"];
function accountChoices(raw) {
    return Object.fromEntries(exports.ACCOUNT_CHOICES.map((key) => [key, key === "suggestions" ? raw?.[key] === true : raw?.[key] !== false]));
}
