// GENERATED from src/shared/b2bPriceLists.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// B2B / Wholesale Price Lists & MOQ rules, shared between storefront and Cloud Functions.
// Pure: no Firebase, no DOM, no network.
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveB2bUnitPrice = resolveB2bUnitPrice;
exports.checkB2bOrderMoq = checkB2bOrderMoq;
const round2 = (n) => Math.max(0, Math.round(n * 100) / 100);
/**
 * Resolves the wholesale unit price for a book & quantity under a B2B price list.
 * Never returns a negative price or a price higher than `retailPrice`.
 */
function resolveB2bUnitPrice(input) {
    const retail = Math.max(0, round2(Number(input.retailPrice) || 0));
    const qty = Math.max(1, Math.floor(Number(input.quantity) || 1));
    const list = input.priceList;
    const override = list?.productOverrides?.[input.bookId];
    // 1. Check quantity volume breaks (product override breaks take precedence over list-level breaks)
    const breaks = (override?.breaks?.length ? override.breaks : list?.breaks) || [];
    const matchingBreak = [...breaks]
        .filter((b) => Number(b?.minQty) >= 1)
        .sort((a, b) => Number(b.minQty) - Number(a.minQty))
        .find((b) => qty >= Number(b.minQty));
    if (matchingBreak) {
        if (Number.isFinite(Number(matchingBreak.fixedUnitPrice)) && Number(matchingBreak.fixedUnitPrice) >= 0) {
            const unitPrice = Math.min(retail, round2(Number(matchingBreak.fixedUnitPrice)));
            const percentOff = retail > 0 ? round2(((retail - unitPrice) / retail) * 100) : 0;
            return { unitPrice, percentOff, tierApplied: Number(matchingBreak.minQty) };
        }
        if (Number.isFinite(Number(matchingBreak.percentOff))) {
            const pct = Math.min(100, Math.max(0, Number(matchingBreak.percentOff)));
            return { unitPrice: round2(retail * (1 - pct / 100)), percentOff: pct, tierApplied: Number(matchingBreak.minQty) };
        }
    }
    // 2. Check flat product override
    if (override) {
        if (Number.isFinite(Number(override.fixedUnitPrice)) && Number(override.fixedUnitPrice) >= 0) {
            const unitPrice = Math.min(retail, round2(Number(override.fixedUnitPrice)));
            const percentOff = retail > 0 ? round2(((retail - unitPrice) / retail) * 100) : 0;
            return { unitPrice, percentOff, tierApplied: null };
        }
        if (Number.isFinite(Number(override.percentOff))) {
            const pct = Math.min(100, Math.max(0, Number(override.percentOff)));
            return { unitPrice: round2(retail * (1 - pct / 100)), percentOff: pct, tierApplied: null };
        }
    }
    // 3. Fallback to list default or account default wholesale percent
    const rawPct = list?.defaultPercentOff ?? input.defaultWholesalePercent ?? 0;
    const pct = Math.min(100, Math.max(0, Number(rawPct) || 0));
    return { unitPrice: round2(retail * (1 - pct / 100)), percentOff: pct, tierApplied: null };
}
/** Checks minimum order quantity (units) and minimum order amount for B2B checkout gating. */
function checkB2bOrderMoq(items, priceList) {
    const moqUnits = Math.max(0, Math.floor(Number(priceList?.moqUnits) || 0));
    const moqAmount = Math.max(0, round2(Number(priceList?.moqAmount) || 0));
    const totalUnits = (items || []).reduce((sum, i) => sum + Math.max(0, Math.floor(Number(i?.quantity) || 0)), 0);
    const totalAmount = round2((items || []).reduce((sum, i) => sum + Math.max(0, Number(i?.price) || 0) * Math.max(0, Math.floor(Number(i?.quantity) || 0)), 0));
    const missingUnits = Math.max(0, moqUnits - totalUnits);
    const missingAmount = round2(Math.max(0, moqAmount - totalAmount));
    return {
        ok: missingUnits === 0 && missingAmount === 0,
        missingUnits,
        missingAmount,
    };
}
