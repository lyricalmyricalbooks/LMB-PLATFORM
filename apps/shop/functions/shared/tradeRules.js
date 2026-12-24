// GENERATED from src/shared/tradeRules.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanPoNumber = exports.countsAsTradeOrder = exports.tradeShort = exports.tradeMinimum = exports.tradeLadder = exports.MAX_PO_LENGTH = exports.MAX_TRADE_MINIMUM = exports.MAX_TRADE_QTY = exports.MAX_TRADE_STEPS = exports.MAX_TRADE_PERCENT = void 0;
exports.cleanTradeRules = cleanTradeRules;
exports.tradeUnitPrice = tradeUnitPrice;
exports.tradePriceSteps = tradePriceSteps;
exports.piecesByProduct = piecesByProduct;
// Wholesale rules (Customers › Trade accounts): what a shop that resells your products pays, and the smallest order it
// may place. Shared by the admin, the trade order page, checkout and the server's price builder, so all four agree.
// Pure: no Firebase, no DOM, no network. Compiled to functions/shared/tradeRules.js via `pnpm run build:shared`.
//
// A product with its own trade price (books/{id}/private/admin wholesalePrice) always pays that, whatever the amount:
// the owner set it for a reason. Every other product pays the shop-wide saving, which grows with how many are bought.
const soldByAmount_1 = require("./soldByAmount");
exports.MAX_TRADE_PERCENT = 90;
exports.MAX_TRADE_STEPS = 2;
/** One line holds at most this many (the server's own cap), so a step above it could never be reached. */
exports.MAX_TRADE_QTY = 99;
exports.MAX_TRADE_MINIMUM = 100_000;
exports.MAX_PO_LENGTH = 40;
const whole = (v, most) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, most) : 0; };
const cents = (v) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n > 0 ? Math.min(n, exports.MAX_TRADE_MINIMUM) : 0; };
const round2 = (n) => Math.round(n * 100) / 100;
/** The saved rules, tidied. A step that doesn't save more than the one before it is dropped. */
function cleanTradeRules(raw) {
    const percentOff = whole(raw?.percentOff, exports.MAX_TRADE_PERCENT);
    const steps = [];
    const asked = (Array.isArray(raw?.steps) ? raw.steps : [])
        .map((s) => ({ minQty: whole(s?.minQty, exports.MAX_TRADE_QTY), percentOff: whole(s?.percentOff, exports.MAX_TRADE_PERCENT) }))
        .sort((a, b) => a.minQty - b.minQty);
    for (const step of asked) {
        const before = steps[steps.length - 1] || { minQty: 1, percentOff };
        if (step.minQty > before.minQty && step.percentOff > before.percentOff && steps.length < exports.MAX_TRADE_STEPS)
            steps.push(step);
    }
    return { percentOff, steps, minFirst: cents(raw?.minFirst), minNext: cents(raw?.minNext), asks: raw?.asks === true };
}
/** Every price a shop can get, the first piece first: [{ minQty: 1, percentOff: 40 }, { minQty: 12, … }]. */
const tradeLadder = (rules) => [...(rules.percentOff > 0 || rules.steps.length ? [{ minQty: 1, percentOff: rules.percentOff }] : []), ...rules.steps];
exports.tradeLadder = tradeLadder;
const percentAt = (rules, quantity) => rules.steps.reduce((percent, step) => (quantity >= step.minQty ? step.percentOff : percent), rules.percentOff);
/** The price before any sale: the size's own, else the product's. */
const regularPrice = (book, variant) => Number(variant ? variant.price : book?.retailPrice);
/**
 * What one costs a trade account, or null when that isn't lower than what anyone pays now. `quantity` counts every size of
 * the product in the order. A size pays the product's own trade share of its own price, as on the printed line sheet.
 */
function tradeUnitPrice({ book, variant, own = 0, basePrice, quantity }, rules) {
    const now = Number(basePrice), regular = regularPrice(book, variant);
    if (!Number.isFinite(now) || !(regular > 0))
        return null;
    const retail = Number(book?.retailPrice);
    let price;
    if (Number(own) > 0 && retail > 0)
        price = variant ? round2(now * (Number(own) / retail)) : Number(own);
    else {
        // Sold by the metre or the gram: the quantity counts small steps, so only the everyday saving applies.
        const percent = percentAt(rules, (0, soldByAmount_1.soldAmount)(book) ? 1 : quantity);
        if (!percent)
            return null;
        price = round2(regular * (1 - percent / 100));
    }
    return price > 0 && price < now ? price : null;
}
/** The prices to show beside a product: one entry per step that really costs less than the step before it. */
function tradePriceSteps(line, rules) {
    const out = [];
    for (const minQty of [1, ...rules.steps.map((s) => s.minQty)]) {
        const price = tradeUnitPrice({ ...line, quantity: minQty }, rules) ?? line.basePrice;
        if (!out.length || price < out[out.length - 1].price)
            out.push({ minQty, price });
    }
    return out;
}
/** The smallest order this shop may place now. */
const tradeMinimum = (rules, first) => (first ? rules.minFirst : rules.minNext);
exports.tradeMinimum = tradeMinimum;
/** How much more is needed to reach the smallest order; 0 when it is reached. */
const tradeShort = (goods, minimum) => Math.max(0, round2(minimum - goods));
exports.tradeShort = tradeShort;
/** An order that means this shop has bought before: paid or on terms, and not called off. */
const countsAsTradeOrder = (order) => Boolean(order) && order.isTest !== true && order.status !== "cancelled" && ["paid", "partially_refunded"].includes(String(order.paymentStatus || ""));
exports.countsAsTradeOrder = countsAsTradeOrder;
/** How many of each product are in the order, all sizes together. */
function piecesByProduct(items) {
    const out = new Map();
    for (const item of Array.isArray(items) ? items : []) {
        if (!item || typeof item.id !== "string" || item.promoGift === true)
            continue;
        out.set(item.id, (out.get(item.id) || 0) + Math.max(1, Math.min(exports.MAX_TRADE_QTY, Math.floor(Number(item.quantity) || 1))));
    }
    return out;
}
/** The number a shop gives its own order, on one line. */
const cleanPoNumber = (value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, exports.MAX_PO_LENGTH) : "");
exports.cleanPoNumber = cleanPoNumber;
