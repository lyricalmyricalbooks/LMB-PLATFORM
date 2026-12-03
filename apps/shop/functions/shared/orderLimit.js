// GENERATED from src/shared/orderLimit.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Limit per order (products round two, step 14): the most of one product, or of one size or colour, a shopper can buy
// in a single order. `maxPerOrder` on the product counts every size together; `maxPerOrder` on a size counts that size.
// The server refuses an order over either (functions/index.js priceOrder); the bag and the product page stop at it.
Object.defineProperty(exports, "__esModule", { value: true });
exports.sizeLimitOf = exports.productLimitOf = void 0;
exports.limitValue = limitValue;
exports.orderLimitProblem = orderLimitProblem;
exports.limitRoom = limitRoom;
exports.lineLimitOf = lineLimitOf;
/** A whole number of 1 or more, else null (blank, 0 or nonsense means no limit). */
function limitValue(value) {
    if (value === null || value === undefined || value === "")
        return null;
    const n = Math.floor(Number(value));
    return Number.isFinite(n) && n >= 1 ? n : null;
}
/** The product's own limit (all sizes together). */
const productLimitOf = (book) => limitValue(book?.maxPerOrder);
exports.productLimitOf = productLimitOf;
/** One size's own limit. */
const sizeLimitOf = (variant) => limitValue(variant?.maxPerOrder);
exports.sizeLimitOf = sizeLimitOf;
/**
 * The first limit the lines go over, or null. `bookOf(id)` gives the catalog product; lines for the same product
 * (other extras, other sizes) add up.
 */
function orderLimitProblem(lines, bookOf) {
    const perProduct = new Map();
    const perSize = new Map();
    for (const line of lines) {
        const qty = Math.max(0, Math.floor(Number(line?.quantity) || 0));
        if (!line?.id || !qty)
            continue;
        perProduct.set(line.id, (perProduct.get(line.id) || 0) + qty);
        if (line.variantId) {
            const key = `${line.id}::${line.variantId}`;
            perSize.set(key, (perSize.get(key) || 0) + qty);
        }
    }
    for (const [key, qty] of perSize) {
        const [id, variantId] = key.split("::");
        const variant = (bookOf(id)?.variants || []).find((v) => v?.id === variantId);
        const limit = (0, exports.sizeLimitOf)(variant);
        if (limit !== null && qty > limit)
            return { id, variantId, limit };
    }
    for (const [id, qty] of perProduct) {
        const limit = (0, exports.productLimitOf)(bookOf(id));
        if (limit !== null && qty > limit)
            return { id, variantId: null, limit };
    }
    return null;
}
/**
 * How many more of this product (and size) fit under its limits, given copies already on other lines. Infinity when
 * nothing limits it. `others` are the bag's other lines (not the one being changed).
 */
function limitRoom(others, line) {
    let room = Infinity;
    const sameProduct = others.filter((o) => o?.id === line.id);
    if (line.productLimit)
        room = Math.min(room, line.productLimit - sameProduct.reduce((s, o) => s + (Number(o.quantity) || 0), 0));
    if (line.sizeLimit) {
        const sameSize = sameProduct.filter((o) => (o.variantId || null) === (line.variantId || null));
        room = Math.min(room, line.sizeLimit - sameSize.reduce((s, o) => s + (Number(o.quantity) || 0), 0));
    }
    return Math.max(0, room);
}
/** The limit that applies to one line on its own: the smaller of its size's and its product's. */
function lineLimitOf(book, variant) {
    const a = (0, exports.productLimitOf)(book);
    const b = (0, exports.sizeLimitOf)(variant);
    return a === null ? b : b === null ? a : Math.min(a, b);
}
