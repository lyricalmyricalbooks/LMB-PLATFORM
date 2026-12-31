// GENERATED from src/shared/weightGrams.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Weight text → grams, for the shop and the Functions (src/shared/CLAUDE.md). Lives on its own so the bag
// (promotions.ts, box-set weights) can use it without pulling the shipping engine and its country list into the
// shop's first download. shippingEngine.ts re-exports it.
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseWeightGrams = parseWeightGrams;
// "0.5kg" | "300 g" | "1.2lb" | "8oz" | 300 -> grams (null when unparseable). Whole grams from 10 g up: 4.03 × 1000 is
// 4030.0000000000005 to a computer, which is over an "at most 4030 g" rule.
function parseWeightGrams(raw) {
    if (raw === null || raw === undefined || raw === "")
        return null;
    const m = String(raw).trim().toLowerCase().match(/^([\d.]+)\s*(kg|g|lbs?|oz)?$/);
    if (!m)
        return null;
    const v = parseFloat(m[1]);
    if (!Number.isFinite(v))
        return null;
    const unit = m[2] || "g";
    const grams = unit === "kg" ? v * 1000 : unit.startsWith("lb") ? v * 453.592 : unit === "oz" ? v * 28.3495 : v;
    return grams < 10 ? Math.round(grams * 100) / 100 : Math.round(grams);
}
