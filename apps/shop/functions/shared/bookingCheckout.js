// GENERATED from src/shared/bookingCheckout.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Shared desk checkout maths for bookings + retail items (compiled to functions/shared/bookingCheckout.js).
// Pure: no Firebase, no DOM, no network.
Object.defineProperty(exports, "__esModule", { value: true });
exports.deskTaxAt = void 0;
exports.calculateDeskCheckout = calculateDeskCheckout;
exports.deskBookingPrice = deskBookingPrice;
exports.validateSplitTenders = validateSplitTenders;
const clampMinor = (n) => {
    if (typeof n !== "number" || !Number.isFinite(n))
        return 0;
    return Math.max(0, Math.round(n));
};
/**
 * Computes exact integer-cent totals for a desk checkout combining an appointment balance,
 * last-minute service extras, retail items, discount, retail tax, tip, and split tenders.
 */
function calculateDeskCheckout(input) {
    const serviceDueMinor = clampMinor(input.serviceDueMinor);
    const addedExtrasMinor = (input.addedExtras || []).reduce((sum, x) => sum + clampMinor(x.priceMinor), 0);
    const retailItems = input.retailItems || [];
    let retailSubtotalMinor = 0;
    let taxableRetailMinor = 0;
    for (const item of retailItems) {
        const qty = Math.max(0, Math.round(Number(item.quantity) || 0));
        const line = clampMinor(item.priceMinor) * qty;
        retailSubtotalMinor += line;
        if (item.taxable !== false)
            taxableRetailMinor += line;
    }
    const extrasTaxMinor = addedExtrasMinor > 0 ? clampMinor(input.extrasTaxMinor) : 0;
    const subtotal = serviceDueMinor + addedExtrasMinor + extrasTaxMinor + retailSubtotalMinor;
    const discountMinor = Math.min(subtotal, clampMinor(input.discountMinor));
    const retailDiscountMinor = subtotal > 0 ? Math.round((discountMinor * retailSubtotalMinor) / subtotal) : 0;
    const rate = typeof input.taxRatePercent === "number" && Number.isFinite(input.taxRatePercent) && input.taxRatePercent > 0 ? input.taxRatePercent : 0;
    const taxMinor = rate > 0 ? Math.round((taxableRetailMinor * rate) / 100) : 0;
    const tipMinor = clampMinor(input.tipMinor);
    const grandTotalMinor = Math.max(0, subtotal - discountMinor) + taxMinor + tipMinor;
    const paidMinor = (input.tenders || []).reduce((sum, t) => sum + clampMinor(t.amountMinor), 0);
    const remainingMinor = grandTotalMinor - paidMinor;
    return {
        serviceDueMinor,
        addedExtrasMinor,
        extrasTaxMinor,
        retailSubtotalMinor,
        taxMinor,
        discountMinor,
        serviceDiscountMinor: discountMinor - retailDiscountMinor,
        retailDiscountMinor,
        tipMinor,
        grandTotalMinor,
        paidMinor,
        remainingMinor,
        balanced: remainingMinor === 0 && grandTotalMinor >= 0,
    };
}
/** The sales tax on add-ons, from the shop's rate as tax on a million cents (the booking page works it out the same way). */
const deskTaxAt = (amountMinor, taxPpm) => Math.round((clampMinor(amountMinor) * clampMinor(taxPpm)) / 1_000_000);
exports.deskTaxAt = deskTaxAt;
/**
 * What the booking costs once checked out: its price with the desk's add-ons and their tax, less the discount's part.
 * A booking's price includes its tax, so the discount lowers both by the same share and the tax lines still add up.
 */
function deskBookingPrice(booking, calc, extrasTaxLines = []) {
    const full = clampMinor(booking.priceMinor) + calc.addedExtrasMinor + calc.extrasTaxMinor;
    const priceMinor = Math.max(0, full - calc.serviceDiscountMinor);
    const fullTax = clampMinor(booking.taxMinor) + calc.extrasTaxMinor;
    if (!fullTax || !full)
        return { priceMinor };
    const taxMinor = Math.round((fullTax * priceMinor) / full);
    const byName = new Map();
    for (const line of [...(booking.taxLines || []), ...extrasTaxLines]) {
        const name = String(line?.name || "Sales tax");
        byName.set(name, (byName.get(name) || 0) + clampMinor(line?.cents));
    }
    const listed = [...byName.values()].reduce((sum, cents) => sum + cents, 0);
    const taxLines = [...byName].map(([name, cents]) => ({ name, cents: listed ? Math.round((cents * taxMinor) / listed) : 0 }));
    const drift = taxMinor - taxLines.reduce((sum, line) => sum + line.cents, 0);
    if (drift && taxLines.length)
        taxLines.reduce((big, line) => (line.cents > big.cents ? line : big)).cents += drift;
    return { priceMinor, taxMinor, taxLines: taxLines.filter((line) => line.cents > 0) };
}
/** Validates that split tenders are valid integers summing exactly to `grandTotalMinor`. */
function validateSplitTenders(grandTotalMinor, tenders) {
    const target = clampMinor(grandTotalMinor);
    if (target === 0) {
        for (const t of tenders) {
            if (!Number.isInteger(t.amountMinor) || t.amountMinor < 0)
                return { ok: false, problem: "Enter valid payment amounts." };
            if (t.amountMinor > 0)
                return { ok: false, problem: "Nothing is due for this checkout." };
        }
        return { ok: true };
    }
    if (!tenders.length)
        return { ok: false, problem: "Choose how the client is paying." };
    let total = 0;
    for (const t of tenders) {
        if (t.method !== "cash" && t.method !== "card" && t.method !== "giftCard") {
            return { ok: false, problem: "Choose cash, card or gift card." };
        }
        if (!Number.isInteger(t.amountMinor) || t.amountMinor <= 0) {
            return { ok: false, problem: "Each payment part must be above zero." };
        }
        if (t.method === "giftCard" && !String(t.code || "").trim()) {
            return { ok: false, problem: "Type the code on the gift card." };
        }
        total += t.amountMinor;
    }
    if (total !== target) {
        return { ok: false, problem: "The payment parts must add up to the total due." };
    }
    return { ok: true };
}
