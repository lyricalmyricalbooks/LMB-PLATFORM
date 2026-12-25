// GENERATED from src/shared/countryPrices.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reachesYou = exports.conversionPercent = exports.unitPrice = exports.workedPrice = exports.ownKey = exports.MAX_OWN_PRICES = exports.MAX_PERCENT = exports.MIN_PERCENT = exports.PRICE_ENDINGS = exports.COUNTRY_CURRENCIES = void 0;
exports.cleanCountryPrice = cleanCountryPrice;
exports.countryPriceFor = countryPriceFor;
exports.endPrice = endPrice;
exports.priceBookFor = priceBookFor;
// Prices by country (an extra feature, Settings › General › Extra features). Everything in the shop is priced and kept in
// the shop's own currency; a shopper browsing in another one sees and pays it converted at the day's rate. With this on,
// the owner decides more for each currency: a percentage up or down, how prices end, and their own price on a product.
//
// One rule for the shop and the server (`priceOrder`): `priceBookFor` gives the product a shop-currency price that
// converts to exactly the price the owner chose. So bags, discounts, tax, emails and the books all carry on in the shop's
// own currency, and what is recorded for a sale is what it was really worth. Pure: no Firebase, no page.
const extraFeatures_1 = require("./extraFeatures");
const promotions_1 = require("./promotions");
const shopCurrency_1 = require("./shopCurrency");
const soldByAmount_1 = require("./soldByAmount");
exports.COUNTRY_CURRENCIES = ["USD", "EUR", "GBP", "AUD", "CAD"];
/** How a worked-out price ends. Always up, never down, so a price is never less than the owner's percentage asked for. */
exports.PRICE_ENDINGS = ["whole", "99", "90", "none"];
exports.MIN_PERCENT = -50;
exports.MAX_PERCENT = 100;
/** The most prices of their own one country can hold: they travel with the shop's public settings. */
exports.MAX_OWN_PRICES = 500;
/** The key of a product's own price, or one size's. */
const ownKey = (bookId, variantId) => (variantId ? `${bookId}:${variantId}` : bookId);
exports.ownKey = ownKey;
function cleanCountryPrice(raw) {
    const percent = Math.round(Number(raw?.percent));
    const own = {};
    for (const [key, value] of Object.entries(raw?.own || {}).slice(0, exports.MAX_OWN_PRICES)) {
        const n = Math.round(Number(value) * 100) / 100;
        if (key && Number.isFinite(n) && n > 0 && n < 1_000_000)
            own[key] = n;
    }
    return {
        on: raw?.on === true,
        percent: Number.isFinite(percent) ? Math.max(exports.MIN_PERCENT, Math.min(exports.MAX_PERCENT, percent)) : 0,
        ending: exports.PRICE_ENDINGS.includes(raw?.ending) ? raw.ending : "none",
        own,
    };
}
/** The rule for shoppers in this currency, or null when they pay the shop's own prices at the day's rate. */
function countryPriceFor(settings, currency, home) {
    const code = String(currency || "").toUpperCase();
    if (!(0, extraFeatures_1.extraOn)(settings, "countries") || code === (0, shopCurrency_1.shopCurrencyOf)(home) || !exports.COUNTRY_CURRENCIES.includes(code))
        return null;
    const raw = settings.countryPrices?.[code];
    return raw?.on === true ? cleanCountryPrice(raw) : null;
}
/** An amount brought up to the ending the owner chose. Under 1 it stays as worked out: a 30p sticker isn't sold for a pound. */
function endPrice(amount, ending) {
    const cents = Math.round(amount * 100);
    if (ending === "none" || cents < 100)
        return cents / 100;
    const last = ending === "whole" ? 0 : Number(ending);
    const up = Math.ceil((cents - last) / 100) * 100 + last;
    return up / 100;
}
/** What a home price becomes in this currency, before any price of its own. */
const workedPrice = (homePrice, rate, rule) => (homePrice > 0 ? endPrice(homePrice * rate * (1 + rule.percent / 100), rule.ending) : 0);
exports.workedPrice = workedPrice;
/** Four decimals: enough for the price to convert back to the exact cent, whichever way the rate goes. */
const backHome = (local, rate) => Math.round((local / rate) * 10_000) / 10_000;
/** A shop-currency price for one: to the cent, or finer for a product priced for another country (see backHome). */
const unitPrice = (amount, book) => (book?.pricedFor ? Math.round(amount * 10_000) / 10_000 : Math.round(amount * 100) / 100);
exports.unitPrice = unitPrice;
const typed = (value) => value !== undefined && value !== null && value !== "" && Number.isFinite(Number(value));
function pair(regular, sale, rate, rule, own) {
    const local = own ?? (0, exports.workedPrice)(regular, rate, rule);
    const price = regular > 0 ? backHome(local, rate) : regular;
    if (!typed(sale) || !(Number(sale) > 0) || !(regular > 0))
        return { price, sale };
    // A sale takes the same share off here as it does at home. An ending that would swallow it is left out.
    const cut = local * (Number(sale) / regular);
    const ended = endPrice(cut, rule.ending);
    return { price, sale: backHome(ended < local || Number(sale) >= regular ? ended : Math.round(cut * 100) / 100, rate) };
}
/**
 * The product as shoppers in this currency buy it. The same object comes back when nothing changes for them: the shop's
 * own currency, a country that is off, a gift card (always its face value) or a price the buyer chooses.
 */
function priceBookFor(book, bookId, settings, currency, rate, home) {
    const b = book;
    const rule = b && countryPriceFor(settings, currency, home);
    if (!rule || !(rate > 0) || (0, promotions_1.isGiftCardProduct)(b) || b.payWhatYouWant === true)
        return book;
    const pricedFor = { currency: String(currency).toUpperCase(), rate };
    // Sold by the metre or the gram: the price is one small step's, so it only takes the percentage.
    if ((0, soldByAmount_1.soldAmount)(b)) {
        const up = (n) => (typed(n) ? Math.round(Number(n) * (100 + rule.percent) * 100) / 10_000 : n);
        return { ...b, retailPrice: up(b.retailPrice), ...(b.salePrice === undefined ? {} : { salePrice: up(b.salePrice) }), pricedFor };
    }
    const regular = Number(b.retailPrice);
    const main = Number.isFinite(regular) ? pair(regular, b.salePrice, rate, rule, rule.own[(0, exports.ownKey)(bookId)]) : null;
    const share = main && regular > 0 ? main.price / regular : 1;
    return {
        ...b,
        ...(main ? { retailPrice: main.price, ...(b.salePrice === undefined ? {} : { salePrice: main.sale }) } : {}),
        // The "was" price of a sale is read from these, so they move with the price.
        ...(Array.isArray(b.priceHistory) && share !== 1 ? { priceHistory: b.priceHistory.map((h) => (typeof h?.price === "number" ? { ...h, price: backHome(h.price * share * rate, rate) } : h)) } : {}),
        ...(Array.isArray(b.variants) ? {
            variants: b.variants.map((v) => {
                if (!v || !typed(v.price))
                    return v;
                const p = pair(Number(v.price), v.salePrice, rate, rule, rule.own[(0, exports.ownKey)(bookId, v.id)]);
                return { ...v, price: p.price, ...(v.salePrice === undefined ? {} : { salePrice: p.sale }) };
            }),
        } : {}),
        pricedFor,
    };
}
/** What Stripe takes to change money into the shop's currency, on top of its card fee (stripe.com, checked 24 December 2026). */
const conversionPercent = (home) => ((0, shopCurrency_1.shopCurrencyOf)(home) === "USD" ? 1 : 2);
exports.conversionPercent = conversionPercent;
/** What a sale in another currency brings in once it is changed, before the usual card fee. */
const reachesYou = (local, rate, home) => Math.round((local / rate) * (100 - (0, exports.conversionPercent)(home))) / 100;
exports.reachesYou = reachesYou;
