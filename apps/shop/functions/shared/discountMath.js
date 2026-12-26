// GENERATED from src/shared/discountMath.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Discount arithmetic, one copy for the shop and the server (src/shared/CLAUDE.md). The server's figure
// (functions/shared/discountMath.js, used by every checkout path: Stripe, PayPal, manual, free) is the one
// charged; the shop runs the same code for display. Items are catalog-priced lines; gift-card lines and a
// free-gift line are never discounted. Thrown messages are the server's English text; checkout shows its
// own Text & labels copy chosen from `DiscountProblem.code`.
Object.defineProperty(exports, "__esModule", { value: true });
exports.discountableItems = exports.DiscountProblem = void 0;
exports.bogoPercent = bogoPercent;
exports.emailDomainAllowed = emailDomainAllowed;
exports.moneyFmt = moneyFmt;
exports.meetsMinimumSpend = meetsMinimumSpend;
exports.computeDiscountAmount = computeDiscountAmount;
exports.capDiscountAmount = capDiscountAmount;
exports.computeRawDiscountAmount = computeRawDiscountAmount;
exports.discountAmountFor = discountAmountFor;
exports.pickAutomaticDiscount = pickAutomaticDiscount;
exports.computeVolumeTierDiscount = computeVolumeTierDiscount;
exports.discountClass = discountClass;
exports.canCombineDiscounts = canCombineDiscounts;
exports.evaluateStackedDiscounts = evaluateStackedDiscounts;
// The stored discount shape lives in ./discountRecord (with the schema the Discounts screen checks saves against).
const discountCovers_1 = require("./discountCovers");
const pickSet_1 = require("./pickSet");
/** Percent off the "get" items of a buy-X-get-Y offer: missing means fully free, others clamp to 0-100. */
function bogoPercent(value) {
    if (value === undefined || value === null || value === '')
        return 100;
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 100;
}
/**
 * Why a discount doesn't apply. `message` is the server's English wording (kept for parity);
 * shopper-facing text should be chosen from `code` (+ `values`) via Text & labels.
 */
class DiscountProblem extends Error {
    code;
    values;
    constructor(code, message, values = {}) {
        super(message);
        this.name = "DiscountProblem";
        this.code = code;
        this.values = values;
    }
}
exports.DiscountProblem = DiscountProblem;
/**
 * Discounts › a code › Allowed email domains (comma separated, "" = everyone). Each entry may be typed ".edu",
 * "school.ca" or "@school.ca": all mean that domain and its sub-domains. Checkout's early check and the server's
 * (functions/index.js validateDiscountCustomer) both use this, so a shopper is never refused a code the server accepts.
 */
function emailDomainAllowed(email, domainsText) {
    const domains = String(domainsText || "").split(",").map((v) => v.trim().toLowerCase().replace(/^[@.]+/, "")).filter(Boolean);
    if (!domains.length)
        return true;
    const customerDomain = String(email || "").trim().toLowerCase().split("@")[1] || "";
    return !!customerDomain && domains.some((domain) => customerDomain === domain || customerDomain.endsWith(`.${domain}`));
}
function moneyFmt(n) {
    return `$${Number(n || 0).toFixed(2)}`;
}
/** Gift cards are bought at face value and the free-gift line is paid for by its own discount. */
const discountableItems = (items) => (items || []).filter((item) => item && item.giftCard !== true && item.promoGift !== true);
exports.discountableItems = discountableItems;
/**
 * The money of the lines kept by `keep`, added smallest first. Adding in a fixed order makes the total the same however
 * the bag is ordered: decimal prices added in a different order can differ in the last digit, which can tip a
 * half-cent discount the other way (the property test "the order of the bag doesn't change the discount").
 */
function linesTotal(items, keep = () => true) {
    return items.filter(keep).map((i) => i.price * i.quantity).sort((a, b) => a - b).reduce((s, n) => s + n, 0);
}
/** Compare the final spend in cents, keeping fractional unit prices until the subtotal. */
function meetsMinimumSpend(subtotal, minimum) {
    return Math.round(subtotal * 100) >= Math.round(minimum * 100);
}
/** Never more than the books cost and never negative; then the optional cap. */
function computeDiscountAmount(discount, items, booksById) {
    const subtotal = linesTotal(items);
    const raw = Number(computeRawDiscountAmount(discount, items, booksById)) || 0;
    return capDiscountAmount(discount, Math.max(0, Math.min(raw, subtotal)));
}
/** Optional "Maximum discount" ceiling (CA$); never raises an amount. */
function capDiscountAmount(discount, amount) {
    const cap = Number(discount && discount.maxDiscountAmount);
    return cap > 0 && amount > cap ? cap : amount;
}
const covered = (discount, booksById, item) => (0, discountCovers_1.discountCovers)(discount, item.id, booksById[item.id]);
function computeRawDiscountAmount(discount, items, booksById, ctx = {}) {
    const subtotal = linesTotal(items);
    if (discount.minOrderAmount && !meetsMinimumSpend(subtotal, Number(discount.minOrderAmount))) {
        throw new DiscountProblem("min_order", `This code requires a minimum order of ${moneyFmt(discount.minOrderAmount)}.`, { amount: Number(discount.minOrderAmount) });
    }
    const totalQty = items.reduce((s, i) => s + i.quantity, 0);
    if (discount.minQuantity && totalQty < Number(discount.minQuantity)) {
        throw new DiscountProblem("min_quantity", `This code requires a minimum of ${discount.minQuantity} items.`, { count: Number(discount.minQuantity) });
    }
    // 1. BOGO
    if (discount.type === "bogo") {
        const buyQty = Number(discount.buyQuantity) || 1;
        const getQty = Number(discount.getQuantity) || 1;
        const getVal = bogoPercent(discount.getDiscountValue);
        let qualItems;
        if (discount.appliesTo === "categories") {
            qualItems = items.filter((i) => covered(discount, booksById, i));
            if (qualItems.length === 0)
                throw new DiscountProblem("bogo_categories", "This BOGO code only applies to specific categories not in your cart.");
        }
        else if (discount.appliesTo === "products" || (0, discountCovers_1.coversByTag)(discount)) {
            qualItems = items.filter((i) => covered(discount, booksById, i));
            if (qualItems.length === 0)
                throw new DiscountProblem("bogo_products", "This BOGO code only applies to specific products not in your cart.");
        }
        else {
            qualItems = items;
        }
        const unitPrices = [];
        qualItems.forEach((i) => { for (let k = 0; k < i.quantity; k++)
            unitPrices.push(i.price); });
        const totalQualUnits = unitPrices.length;
        const requiredUnits = buyQty + getQty;
        if (totalQualUnits < requiredUnits)
            throw new DiscountProblem("bogo_min_items", `This code requires buying at least ${requiredUnits} qualifying items.`, { count: requiredUnits });
        unitPrices.sort((a, b) => b - a);
        const sets = Math.floor(totalQualUnits / requiredUnits);
        const discountQty = sets * getQty;
        let discountAmount = 0;
        unitPrices.slice(-discountQty).forEach((price) => { discountAmount += price * (getVal / 100); });
        return discountAmount;
    }
    // 1b. A set at one price ("Any three for $60", shared/pickSet.ts).
    if (discount.type === "set") {
        const pick = (0, pickSet_1.pickSets)(discount, (0, pickSet_1.setUnits)(discount, items, (id) => booksById[id]));
        if (pick.missing)
            throw new DiscountProblem("set_missing", `Add ${pick.missing} more from this offer to get its price.`, { count: pick.missing });
        return pick.savingCents / 100;
    }
    // 2. Tiered
    if (discount.type === "tiered") {
        const tiers = discount.tiers || [];
        if (!Array.isArray(tiers) || tiers.length === 0)
            return 0;
        let qualSubtotal = subtotal;
        if (discount.appliesTo === "categories") {
            qualSubtotal = linesTotal(items, (i) => covered(discount, booksById, i));
            if (qualSubtotal === 0)
                throw new DiscountProblem("tiered_categories", "This tiered code only applies to specific categories not in your cart.");
        }
        else if (discount.appliesTo === "products" || (0, discountCovers_1.coversByTag)(discount)) {
            qualSubtotal = linesTotal(items, (i) => covered(discount, booksById, i));
            if (qualSubtotal === 0)
                throw new DiscountProblem("tiered_products", "This tiered code only applies to specific products not in your cart.");
        }
        const sortedTiers = [...tiers].sort((a, b) => Number(b.minSpend) - Number(a.minSpend));
        const matchingTier = sortedTiers.find((t) => meetsMinimumSpend(qualSubtotal, Number(t.minSpend)));
        if (!matchingTier) {
            const lowestMinSpend = Math.min(...tiers.map((t) => Number(t.minSpend)));
            throw new DiscountProblem("tiered_min_spend", `This code requires a minimum spend of ${moneyFmt(lowestMinSpend)} on qualifying items.`, { amount: lowestMinSpend });
        }
        const val = Number(matchingTier.value);
        if (matchingTier.type === "percentage")
            return qualSubtotal * (Math.min(100, Math.max(0, val)) / 100);
        if (matchingTier.type === "fixed")
            return Math.min(val, qualSubtotal);
        return 0;
    }
    // 3. Percentage & fixed (and the targeting checks every other type shares)
    let qualifying = subtotal;
    if (discount.appliesTo === "categories") {
        qualifying = linesTotal(items, (i) => covered(discount, booksById, i));
        if (qualifying === 0)
            throw new DiscountProblem("categories", "This code only applies to specific categories not in your cart.");
    }
    else if (discount.appliesTo === "products" || (0, discountCovers_1.coversByTag)(discount)) {
        qualifying = linesTotal(items, (i) => covered(discount, booksById, i));
        if (qualifying === 0)
            throw new DiscountProblem("products", "This code only applies to specific products not in your cart.");
    }
    // 4. Free gift: the gift's own catalog price (the caller adds the gift line).
    if (discount.type === "gift") {
        const price = Number(ctx.giftPrice);
        if (!Number.isFinite(price) || price < 0)
            throw new DiscountProblem("gift_unavailable", "The free gift is not available right now.");
        return price;
    }
    if (discount.type === "percentage")
        return qualifying * (Math.min(100, Math.max(0, Number(discount.value))) / 100);
    if (discount.type === "fixed")
        return Math.min(Number(discount.value), qualifying);
    return 0;
}
/** A free gift's discount is exactly the gift line's price, never capped. */
function discountAmountFor(discount, items, booksById, ctx = {}) {
    if (discount && discount.type === "gift") {
        computeRawDiscountAmount(discount, items, booksById, ctx); // conditions + availability
        return Math.max(0, Number(ctx.giftPrice) || 0);
    }
    return computeDiscountAmount(discount, items, booksById);
}
/**
 * Automatic discounts (no code): one per order. Biggest saving wins; free shipping only when no
 * money-off offer applies; ties go to the oldest id. `giftPriceOf` returns NaN when a gift can't be given.
 */
function pickAutomaticDiscount(discounts, items, booksById, giftPriceOf = () => NaN) {
    const sorted = [...(discounts || [])].filter(Boolean).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    let best = null;
    for (const discount of sorted) {
        if (discount.type === "freeship")
            continue;
        let amount = 0;
        try {
            amount = discountAmountFor(discount, items, booksById, { giftPrice: discount.type === "gift" ? giftPriceOf(discount) : undefined });
        }
        catch {
            continue;
        }
        const cents = Math.round(amount * 100);
        if (cents > 0 && (!best || cents > Math.round(best.amount * 100)))
            best = { discount, amount: cents / 100, freeShipping: false };
    }
    if (best)
        return best;
    for (const discount of sorted) {
        if (discount.type !== "freeship")
            continue;
        try {
            computeRawDiscountAmount(discount, items, booksById);
            return { discount, amount: 0, freeShipping: true };
        }
        catch {
            // Conditions not met.
        }
    }
    return null;
}
/**
 * Quantity-based volume tier discount across matching items: picks the highest tier
 * where total qualifying units >= minQty. Never negative and never exceeds qualifying subtotal.
 */
function computeVolumeTierDiscount(volumeTiers, items, keep = () => true) {
    if (!Array.isArray(volumeTiers) || !volumeTiers.length)
        return 0;
    const matched = (items || []).filter(keep);
    if (!matched.length)
        return 0;
    const totalQty = matched.reduce((sum, item) => sum + Math.max(0, Math.floor(Number(item.quantity) || 0)), 0);
    const qualSubtotal = linesTotal(matched);
    if (totalQty <= 0 || qualSubtotal <= 0)
        return 0;
    const sorted = [...volumeTiers]
        .filter((t) => Number(t?.minQty) >= 1 && Number.isFinite(Number(t?.value)) && Number(t.value) >= 0)
        .sort((a, b) => Number(b.minQty) - Number(a.minQty));
    const tier = sorted.find((t) => totalQty >= Number(t.minQty));
    if (!tier)
        return 0;
    let raw = 0;
    if (tier.type === "percentage") {
        raw = qualSubtotal * (Math.min(100, Math.max(0, Number(tier.value))) / 100);
    }
    else if (tier.type === "fixedUnit") {
        raw = Number(tier.value) * totalQty;
    }
    return Math.max(0, Math.min(Math.round(raw * 100) / 100, qualSubtotal));
}
/** Classifies a discount for bidirectional stacking rules. */
function discountClass(discount) {
    if (!discount)
        return "order";
    if (discount.type === "freeship")
        return "shipping";
    if (discount.type === "bogo" ||
        discount.type === "set" ||
        discount.appliesTo === "products" ||
        discount.appliesTo === "categories" ||
        (Array.isArray(discount.volumeTiers) && discount.volumeTiers.length > 0)) {
        return "product";
    }
    return "order";
}
function allowsClass(combines, target) {
    if (!combines || typeof combines !== "object")
        return false;
    if (target === "product")
        return combines.productDiscounts === true;
    if (target === "order")
        return combines.orderDiscounts === true;
    return combines.shippingDiscounts === true;
}
/** Bidirectional stacking compatibility: both discounts must opt in to combining with each other's class. */
function canCombineDiscounts(a, b) {
    if (!a || !b || (a.id && b.id && a.id === b.id))
        return false;
    return allowsClass(a.combinesWith, discountClass(b)) && allowsClass(b.combinesWith, discountClass(a));
}
/**
 * Evaluates a set of eligible discounts with bidirectional stacking:
 * applies product/volume discounts first, then order discounts on the remaining subtotal,
 * plus shipping discounts when compatible with every chosen discount. Order-independent.
 */
function evaluateStackedDiscounts(discounts, items, booksById, ctx = {}) {
    const subtotal = linesTotal(items);
    if (subtotal <= 0 || !Array.isArray(discounts) || !discounts.length) {
        return { applied: [], totalDiscount: 0, freeShipping: false };
    }
    const sorted = [...discounts].filter(Boolean).sort((a, b) => String(a.id || "").localeCompare(String(b.id || "")));
    const computeAmount = (d, currentItems) => {
        if (d.type === "freeship") {
            try {
                computeRawDiscountAmount(d, currentItems, booksById);
                return { amount: 0, freeShipping: true };
            }
            catch {
                return null;
            }
        }
        if (Array.isArray(d.volumeTiers) && d.volumeTiers.length > 0) {
            const keep = d.appliesTo === "categories" || d.appliesTo === "products" || (0, discountCovers_1.coversByTag)(d)
                ? (i) => covered(d, booksById, i)
                : () => true;
            const vol = computeVolumeTierDiscount(d.volumeTiers, currentItems, keep);
            if (vol > 0)
                return { amount: capDiscountAmount(d, vol), freeShipping: false };
        }
        try {
            const gp = d.type === "gift" && ctx.giftPriceOf ? ctx.giftPriceOf(d) : undefined;
            const amt = discountAmountFor(d, currentItems, booksById, { giftPrice: gp });
            return amt > 0 ? { amount: Math.round(amt * 100) / 100, freeShipping: false } : null;
        }
        catch {
            return null;
        }
    };
    const candidates = sorted
        .map((d) => {
        const res = computeAmount(d, items);
        return res ? { discount: d, kind: discountClass(d), ...res } : null;
    })
        .filter((x) => x !== null);
    if (!candidates.length)
        return { applied: [], totalDiscount: 0, freeShipping: false };
    // Build deterministic compatible sets: pick best single or stacked combination.
    const orderPriority = { product: 0, order: 1, shipping: 2 };
    let best = { applied: [], totalDiscount: 0, freeShipping: false };
    for (const seed of candidates) {
        const picked = [seed];
        for (const next of candidates) {
            if (picked.some((p) => p.discount === next.discount))
                continue;
            if (picked.every((p) => canCombineDiscounts(p.discount, next.discount))) {
                picked.push(next);
            }
        }
        picked.sort((a, b) => orderPriority[a.kind] - orderPriority[b.kind]);
        let remaining = subtotal;
        const applied = [];
        let freeShipping = false;
        for (const entry of picked) {
            if (entry.kind === "shipping") {
                freeShipping = true;
                applied.push({ ...entry, amount: 0 });
                continue;
            }
            if (remaining <= 0)
                continue;
            let amt = entry.amount;
            if (entry.kind === "order" && entry.discount.type === "percentage") {
                amt = Math.min(remaining, Math.round(remaining * (Math.min(100, Math.max(0, Number(entry.discount.value))) / 100) * 100) / 100);
                amt = capDiscountAmount(entry.discount, amt);
            }
            else {
                amt = Math.min(remaining, amt);
            }
            amt = Math.max(0, Math.round(amt * 100) / 100);
            if (amt > 0) {
                remaining = Math.max(0, Math.round((remaining - amt) * 100) / 100);
                applied.push({ ...entry, amount: amt });
            }
        }
        const totalDiscount = Math.min(subtotal, Math.round(applied.reduce((s, a) => s + a.amount, 0) * 100) / 100);
        if (totalDiscount > best.totalDiscount ||
            (totalDiscount === best.totalDiscount && freeShipping && !best.freeShipping)) {
            best = { applied, totalDiscount, freeShipping };
        }
    }
    return best;
}
