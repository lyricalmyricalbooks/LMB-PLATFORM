// GENERATED from src/shared/repeatDeliveries.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Repeat deliveries (24 December 2026): what a product offers, what a repeat costs and which day the next one goes.
// One copy for the pages and the server (functions/repeatDeliveries.js holds the records and takes the payments).
//
// How often is a short code: a number and "w" (weeks) or "m" (months), such as "2w" or "1m". Days are shop calendar days
// (YYYY-MM-DD), never moments, so a delivery stays on its day whatever the clocks do.
Object.defineProperty(exports, "__esModule", { value: true });
exports.isDay = exports.repeatOfferFor = exports.isRepeatEvery = exports.MAX_REPEAT_QUANTITY = exports.MAX_REPEAT_PERCENT = exports.MAX_REPEAT_CHOICES = exports.COMMON_REPEATS = void 0;
exports.cleanRepeatOffer = cleanRepeatOffer;
exports.repeatOfferOf = repeatOfferOf;
exports.repeatUnitPrice = repeatUnitPrice;
exports.repeatWords = repeatWords;
exports.repeatShort = repeatShort;
exports.plusDays = plusDays;
exports.nextRepeatDay = nextRepeatDay;
exports.catchUpDay = catchUpDay;
exports.monthlyMinor = monthlyMinor;
const launchDay_1 = require("./launchDay");
const preorder_1 = require("./preorder");
const promotions_1 = require("./promotions");
/** The choices the product page shows as tiles; "Something else" adds any other. */
exports.COMMON_REPEATS = ["2w", "1m", "2m", "3m"];
exports.MAX_REPEAT_CHOICES = 6;
exports.MAX_REPEAT_PERCENT = 50;
exports.MAX_REPEAT_QUANTITY = 20;
const parts = (every) => {
    const m = /^([1-9]\d?)([wm])$/.exec(typeof every === "string" ? every : "");
    if (!m)
        return null;
    const n = Number(m[1]);
    return n <= (m[2] === "w" ? 26 : 12) ? { n, unit: m[2] } : null;
};
const isRepeatEvery = (every) => parts(every) !== null;
exports.isRepeatEvery = isRepeatEvery;
/** A rough length in days, to put choices in order. */
const roughDays = (every) => { const p = parts(every); return p ? p.n * (p.unit === "w" ? 7 : 30.4) : 0; };
/** What a product offers, cleaned. Off when no valid choice is left. */
function cleanRepeatOffer(raw) {
    const src = (raw && typeof raw === "object" ? raw : {});
    const every = [...new Set((Array.isArray(src.every) ? src.every : []).filter(exports.isRepeatEvery))]
        .sort((a, b) => roughDays(a) - roughDays(b)).slice(0, exports.MAX_REPEAT_CHOICES);
    const percent = Number(src.percentOff);
    return {
        enabled: src.enabled === true && every.length > 0,
        every,
        percentOff: Number.isFinite(percent) ? Math.max(0, Math.min(exports.MAX_REPEAT_PERCENT, Math.round(percent))) : 0,
    };
}
/**
 * The offer a shopper can take on this product, or null. Only things that are sent, at the shop's own price and out now:
 * never a gift card, a download, a price the shopper chooses, or something that isn't out yet.
 */
function repeatOfferOf(product, digital = false) {
    const offer = cleanRepeatOffer(product?.repeat);
    if (!offer.enabled || digital)
        return null;
    if ((0, promotions_1.isGiftCardProduct)(product) || product.payWhatYouWant === true || (0, preorder_1.preorderActive)(product) || (0, launchDay_1.stillComingSoon)(product))
        return null;
    return offer;
}
/** The offer for the size being bought: a download is judged on the size's own flag, or the product's when it has none. */
const repeatOfferFor = (product, variant) => {
    const from = variant || product;
    return repeatOfferOf(product, from?.digital === true || from?.isDigital === true);
};
exports.repeatOfferFor = repeatOfferFor;
/** The price of one on a repeat: the saving off, in whole cents. */
function repeatUnitPrice(price, percentOff) {
    if (!Number.isFinite(price) || price < 0)
        return NaN;
    const cents = Math.round(price * 100);
    const off = Number.isFinite(percentOff) ? Math.max(0, Math.min(exports.MAX_REPEAT_PERCENT, percentOff)) : 0;
    return Math.round((cents * (100 - off)) / 100) / 100;
}
/** "Every 2 weeks", "Every month"; in French "Toutes les 2 semaines", "Chaque mois". */
function repeatWords(every, french = false) {
    const p = parts(every);
    if (!p)
        return "";
    if (french) {
        if (p.n === 1)
            return p.unit === "w" ? "Chaque semaine" : "Chaque mois";
        return p.unit === "w" ? `Toutes les ${p.n} semaines` : `Tous les ${p.n} mois`;
    }
    const word = p.unit === "w" ? "week" : "month";
    return p.n === 1 ? `Every ${word}` : `Every ${p.n} ${word}s`;
}
/** The short form on a tile: "2 weeks", "Month". */
function repeatShort(every, french = false) {
    const p = parts(every);
    if (!p)
        return "";
    if (french)
        return p.unit === "w" ? (p.n === 1 ? "Semaine" : `${p.n} semaines`) : p.n === 1 ? "Mois" : `${p.n} mois`;
    const word = p.unit === "w" ? "week" : "month";
    return p.n === 1 ? word[0].toUpperCase() + word.slice(1) : `${p.n} ${word}s`;
}
const pad = (n) => String(n).padStart(2, "0");
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (day) => typeof day === "string" && DAY.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;
exports.isDay = isDay;
function plusDays(day, n) {
    return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
}
/**
 * The delivery day after `day`. Months keep the day of the month it started on (`anchor`, 1 to 31): one that started on
 * the 31st goes on the 30th in June and back on the 31st in July.
 */
function nextRepeatDay(day, every, anchor = Number(day.slice(8, 10))) {
    const p = parts(every);
    if (!p)
        return day;
    if (p.unit === "w")
        return plusDays(day, p.n * 7);
    const index = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + p.n;
    const year = Math.floor(index / 12), month = index % 12;
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return `${year}-${pad(month + 1)}-${pad(Math.min(Math.max(1, anchor), last))}`;
}
/** The first delivery day on or after `from`, keeping the rhythm from `day` (after a pause or a long problem). */
function catchUpDay(day, every, anchor, from) {
    let next = day;
    for (let i = 0; i < 600 && next < from; i += 1)
        next = nextRepeatDay(next, every, anchor);
    return next < from ? from : next;
}
/** What a repeat brings in each month, in minor units (a two-week one counts a little over twice). */
function monthlyMinor(amountMinor, every) {
    const p = parts(every);
    if (!p || !Number.isFinite(amountMinor))
        return 0;
    return Math.round(p.unit === "m" ? amountMinor / p.n : (amountMinor * 52) / 12 / p.n);
}
