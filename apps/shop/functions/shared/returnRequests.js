// GENERATED from src/shared/returnRequests.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Returns a shopper may ask for (plan: "Take returns", 29 October 2026). Off unless the press turns it on in
// Settings › Shipping › Returns; then a paid order that has shipped may ask for a return for `windowDays` days after it
// was delivered (or shipped, or collected). Asking never moves money or stock: the request opens the returns desk on the
// order, and the press decides. One copy for the order page (OrderRequests.tsx) and the server
// (functions/customerRequests.js), which is the one that decides.
Object.defineProperty(exports, "__esModule", { value: true });
exports.RETURN_WINDOW_MAX = exports.RETURN_WINDOW_DEFAULT = void 0;
exports.returnSettings = returnSettings;
exports.returnsPromise = returnsPromise;
exports.returnSettingsProblem = returnSettingsProblem;
exports.returnDeadline = returnDeadline;
exports.returnRequestProblem = returnRequestProblem;
exports.requestedItems = requestedItems;
const marketplaceSale_1 = require("./marketplaceSale");
const returnReview_1 = require("./returnReview");
exports.RETURN_WINDOW_DEFAULT = 30;
exports.RETURN_WINDOW_MAX = 365;
const DAY = 86_400_000;
const SHIPPED = ["shipped", "out_for_delivery", "delivered", "completed", "picked_up", "collected"];
/** The saved setting (settings/website `returns`), with anything missing or broken read as "off" or the default. */
function returnSettings(raw) {
    const days = Number(raw?.windowDays);
    return {
        enabled: raw?.enabled === true,
        windowDays: Number.isInteger(days) && days >= 1 && days <= exports.RETURN_WINDOW_MAX ? days : exports.RETURN_WINDOW_DEFAULT,
        postage: raw?.postage === "shopper" || raw?.postage === "shop" ? raw.postage : "",
    };
}
/**
 * What the shop has promised about returns, for search engines, AI assistants and the product page (best possible search
 * plan, 22 December 2026). Settings › Shipping › Returns decides while it is on; a shop that never turned it on falls back
 * to the older Text & labels box (`seoReturnDays`, 0 = no returns). `days: null` = the owner has said nothing, so nobody
 * may be told anything.
 */
function returnsPromise(settings) {
    const own = returnSettings(settings?.returns);
    if (own.enabled)
        return { days: own.windowDays, postage: own.postage };
    const text = String(settings?.design?.copy?.seoReturnDays ?? settings?.design?.seoReturnDays ?? "").trim();
    const days = /^\d{1,3}$/.test(text) ? Number(text) : NaN;
    return { days: days >= 0 && days <= exports.RETURN_WINDOW_MAX ? days : null, postage: "" };
}
/** Why the setting can't be saved, in the press's words, or "" when it can. */
function returnSettingsProblem(raw) {
    if (typeof raw?.enabled !== "boolean")
        return "Choose whether you take returns.";
    const days = Number(raw?.windowDays);
    if (!Number.isInteger(days) || days < 1 || days > exports.RETURN_WINDOW_MAX)
        return `Enter how many days shoppers have to ask, from 1 to ${exports.RETURN_WINDOW_MAX}.`;
    return "";
}
/** When the return window starts: delivery, else collection, else shipping, else the order itself. */
function windowStart(order) {
    for (const at of [order?.deliveredAt, order?.collectedAt, order?.shippedAt, order?.createdAt]) {
        const ms = Date.parse(String(at ?? ""));
        if (Number.isFinite(ms))
            return ms;
    }
    return NaN;
}
/** The last moment a return can be asked for, as an ISO time, or null when there is no window. */
function returnDeadline(order, settings) {
    const start = windowStart(order);
    return Number.isFinite(start) ? new Date(start + settings.windowDays * DAY).toISOString() : null;
}
/** Why this order can't ask for a return now, or null when it can. */
function returnRequestProblem(order, settings, now = Date.now()) {
    if (!settings.enabled)
        return "returns_off";
    // A past order brought over from the old shop (plan 23.7) is history only: the old shop's terms covered it.
    // One sold on a marketplace is sent back through the marketplace, which holds the money.
    if (order?.source === "import" || (0, marketplaceSale_1.isMarketplaceOrder)(order))
        return "closed";
    const status = String(order?.status || "").toLowerCase();
    const payment = String(order?.paymentStatus || "").toLowerCase();
    if (status === "cancelled" || status === "refunded" || payment.startsWith("refund"))
        return "closed";
    if (payment !== "paid")
        return "not_paid";
    const fulfillment = String(order?.fulfillmentStatus || "").toLowerCase();
    if (!SHIPPED.includes(fulfillment) && !SHIPPED.includes(status))
        return "not_shipped";
    if (!(0, returnReview_1.returnLines)(order).length)
        return "nothing_to_return";
    if (order?.returnProgress)
        return "already_returned";
    const deadline = returnDeadline(order, settings);
    if (!deadline || now > Date.parse(deadline))
        return "window_closed";
    return null;
}
// The customer describes intent only. Inspection and restocking are separate staff decisions.
function requestedItems(order, raw) {
    if (!Array.isArray(raw) || !raw.length || raw.length > 100)
        return null;
    const available = new Map((0, returnReview_1.returnLines)(order).map(line => [line.index, Number(line.quantity)]));
    const items = [];
    for (const row of raw) {
        const count = available.get(row?.index);
        if (!Number.isSafeInteger(count) || !Number.isSafeInteger(row?.quantity) || row.quantity < 1 || row.quantity > count)
            return null;
        available.delete(row.index);
        items.push({ index: row.index, quantity: row.quantity });
    }
    return items;
}
