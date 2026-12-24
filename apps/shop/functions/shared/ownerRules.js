// GENERATED from src/shared/ownerRules.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.countsForRules = exports.RULE_LIMITS = exports.NO_RULES = exports.RULE_IDS = void 0;
exports.cleanOwnerRules = cleanOwnerRules;
exports.goesAbroad = goesAbroad;
exports.ruleMatches = ruleMatches;
exports.ranOut = ranOut;
exports.soldOutStep = soldOutStep;
// Settings › Rules: "when this happens, do that", each off until the owner switches it on (`ruleBook/main`). No AI and
// nothing sent to a customer: a rule marks, reminds, holds or emails the owner. The server acts on them
// (functions/ruleDesk.js); the page counts with the same matching, so what it says would have happened is what will.
const addressRules_1 = require("./addressRules");
const localFulfillment_1 = require("./localFulfillment");
const preorder_1 = require("./preorder");
const promotions_1 = require("./promotions");
exports.RULE_IDS = ["big", "first", "regular", "soldOut", "late", "abroad"];
exports.NO_RULES = {
    big: { on: false, amount: 200, mark: "Big order", email: true },
    first: { on: false, todo: "Add a card" },
    regular: { on: false, times: 3, group: "Regulars" },
    soldOut: { on: false }, late: { on: false, days: 3 }, abroad: { on: false },
};
exports.RULE_LIMITS = { mark: 24, todo: 60, group: 40, amount: 1_000_000, times: 50, days: 14 };
const words = (value, max, fallback) => (typeof value === "string" ? value : "").replace(/\s+/g, " ").trim().slice(0, max) || fallback;
const whole = (value, least, most, fallback) => {
    const n = Math.floor(Number(value));
    return Number.isFinite(n) && n >= least && n <= most ? n : fallback;
};
/** What was saved, made safe to act on. Anything missing or odd falls back to the ready-made rule, switched off. */
function cleanOwnerRules(raw) {
    const on = (id) => raw?.[id]?.on === true;
    const amount = Math.round(Number(raw?.big?.amount) * 100) / 100;
    return {
        big: { on: on("big"), amount: amount > 0 && amount <= exports.RULE_LIMITS.amount ? amount : exports.NO_RULES.big.amount, mark: words(raw?.big?.mark, exports.RULE_LIMITS.mark, exports.NO_RULES.big.mark), email: raw?.big?.email !== false },
        first: { on: on("first"), todo: words(raw?.first?.todo, exports.RULE_LIMITS.todo, exports.NO_RULES.first.todo) },
        regular: { on: on("regular"), times: whole(raw?.regular?.times, 2, exports.RULE_LIMITS.times, exports.NO_RULES.regular.times), group: words(raw?.regular?.group, exports.RULE_LIMITS.group, exports.NO_RULES.regular.group) },
        soldOut: { on: on("soldOut") },
        late: { on: on("late"), days: whole(raw?.late?.days, 1, exports.RULE_LIMITS.days, exports.NO_RULES.late.days) },
        abroad: { on: on("abroad") },
    };
}
/** A real order that was paid: no tests, and nothing brought over from an old shop. */
const countsForRules = (order) => !!order && order.isTest !== true && !order.sandboxPayment && order.source !== "import"
    && ["paid", "refunded", "refund_pending", "partially_refunded"].includes(order.paymentStatus);
exports.countsForRules = countsForRules;
/** The parcel leaves the shop's own country. */
function goesAbroad(order, home) {
    if ((order?.fulfillmentSelection?.method || order?.fulfillment?.method || "shipping") !== "shipping" || !(order?.items || []).some(localFulfillment_1.isPhysicalItem))
        return false;
    const to = (0, addressRules_1.countryCodeOf)(order.customer?.address?.country), from = (0, addressRules_1.countryCodeOf)(home);
    return !!to && !!from && to !== from;
}
/** Whether one order rule matches a paid order. `earlier` is how many real orders this customer paid for before it. */
function ruleMatches(id, order, rules, { earlier, home }) {
    if (!(0, exports.countsForRules)(order))
        return false;
    if (id === "big")
        return Number(order.total) > rules.big.amount;
    if (id === "abroad")
        return goesAbroad(order, home);
    if (!order.customer?.email)
        return false;
    return id === "first" ? earlier === 0 : earlier === rules.regular.times - 1;
}
const shelf = (item) => Math.max(0, Math.floor(Number(item?.stockLevel !== undefined ? item.stockLevel : item?.stock) || 0));
const madeOfFiles = (book) => book?.isDigital === true || book?.digital === true;
/** Nobody can buy any of it because it ran out. Pre-orders, files, gift cards, sets and anything not counted never are. */
function ranOut(book, now = new Date()) {
    if (!book || book.trackInventory !== true || book.allowBackorder === true || book.comingSoon === true || madeOfFiles(book))
        return false;
    if ((0, promotions_1.isBundle)(book) || (0, promotions_1.isGiftCardProduct)(book) || (0, preorder_1.preorderActive)(book, now))
        return false;
    const editions = Array.isArray(book.variants) ? book.variants.filter((v) => v && v.id) : [];
    if (editions.some((v) => madeOfFiles(v) || /digital|e-?book|epub|pdf/i.test(`${v.format || ""} ${v.name || ""}`)))
        return false;
    return editions.length ? editions.every((v) => shelf(v) <= 0) : shelf(book) <= 0;
}
/** What a product's change asks for while the "sells out" rule is (or was) on: hide it, bring it back, or forget it was hidden. */
function soldOutStep(before, after, on, now = new Date()) {
    if (!after || after.isTest === true)
        return null;
    const published = (after.status || "published") === "published";
    if (after.hiddenSoldOut) {
        // The owner put it back or archived it by hand: their choice stands.
        if (published || after.status === "archived")
            return "forget";
        return ranOut(after, now) ? null : "show";
    }
    return on && published && ranOut(after, now) && !!before && !ranOut(before, now) ? "hide" : null;
}
