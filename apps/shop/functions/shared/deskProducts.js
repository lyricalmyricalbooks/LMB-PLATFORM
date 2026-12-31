// GENERATED from src/shared/deskProducts.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deskKey = void 0;
exports.deskProducts = deskProducts;
exports.deskProductTax = deskProductTax;
// The products a shop can sell at the bookings desk (Check out), and their sales tax. One copy for the dialog
// (admin/BookingCheckoutDialog.tsx) and the server (functions/bookings.js `deskCheckout`), so the total on the screen is
// the total the server asks for. Pure.
const promotions_1 = require("./promotions");
const productOptions_1 = require("./productOptions");
const soldByAmount_1 = require("./soldByAmount");
const launchDay_1 = require("./launchDay");
const localFulfillment_1 = require("./localFulfillment");
const taxByKind_1 = require("./taxByKind");
const taxBooks_1 = require("./taxBooks");
const taxShipping_1 = require("./taxShipping");
const deskKey = (bookId, variantId) => `${bookId}|${variantId || ""}`;
exports.deskKey = deskKey;
const whole = (value) => Math.max(0, Math.floor(Number(value) || 0));
const minor = (price) => (price === "" || price == null || !Number.isFinite(Number(price)) ? 0 : Math.max(0, Math.round(Number(price) * 100)));
/** A download by its switch or its format, read as at checkout: the size's own format, a name that says one, then the product's. */
function isDownload(book, variant) {
    const named = /digital|ebook|e-book|epub|pdf|audiobook|paperback|hardcover|hardback|softcover/i.test(String(variant?.name || ""));
    const own = variant || book;
    return !(0, localFulfillment_1.isPhysicalItem)({ digital: own.digital === true || own.isDigital === true, format: variant?.format || (named ? variant.name : book.format) || "" });
}
/**
 * One row for each thing that can be handed over at the desk, A to Z: published products with a price, one row a size.
 * Not here: drafts and archived ones, examples, Coming soon, downloads and gift cards (they are emailed), box sets, and
 * what is cut to a length or weight. Prices follow a sale that is on, like the shop's own.
 */
function deskProducts(books, now = new Date()) {
    const rows = [];
    for (const book of books) {
        if (!book?.id || !book.title || (book.status && book.status !== "published") || book.isExample === true)
            continue;
        if ((0, launchDay_1.stillComingSoon)(book, now.getTime()) || Date.parse(String(book.scheduleDate || "")) > now.getTime())
            continue;
        if ((0, promotions_1.isGiftCardProduct)(book) || (0, promotions_1.bundleComponents)(book).length || (0, soldByAmount_1.soldAmount)(book))
            continue;
        const variants = Array.isArray(book.variants) ? book.variants.filter((v) => v?.id) : [];
        const counted = book.trackInventory === true && book.allowBackorder !== true;
        const add = (variant) => {
            if ((variant && !(0, productOptions_1.isMade)(variant)) || isDownload(book, variant))
                return;
            const priceMinor = minor(variant ? (0, promotions_1.variantSalePrice)(book, variant, now) ?? variant.price : (0, promotions_1.saleActive)(book, now) ? book.salePrice : book.retailPrice);
            if (!priceMinor)
                return;
            rows.push({
                key: (0, exports.deskKey)(book.id, variant?.id), bookId: book.id, variantId: variant?.id || null,
                title: String(book.title), variantName: String(variant?.name || ""), priceMinor,
                stock: counted ? whole(variant ? variant.stockLevel ?? variant.stock : book.stockLevel) : null,
                kind: (0, productOptions_1.productKind)(book), taxGroup: (0, taxByKind_1.productTaxGroup)(book), taxed: (0, taxByKind_1.chargesTax)(book),
            });
        };
        if (variants.length)
            variants.forEach(add);
        else
            add(null);
    }
    return rows.sort((a, b) => a.title.localeCompare(b.title));
}
/**
 * The sales tax on products sold at the desk, added on top of their prices and worked out after their part of the
 * discount, each at its kind's own rate as at checkout. `match` picks the rate for a place.
 */
function deskProductTax(lines, discountMinor, place, match) {
    const none = { taxMinor: 0, taxLines: [], taxWhy: [] };
    const full = lines.reduce((sum, l) => sum + l.product.priceMinor * l.quantity, 0);
    if (!place || !full)
        return none;
    const left = Math.max(0, full - discountMinor) / full;
    const taxed = lines.filter((l) => l.product.taxed).map((l) => ({ kind: l.product.kind, group: l.product.taxGroup, value: l.product.priceMinor * l.quantity * left }));
    const amount = taxed.reduce((sum, l) => sum + l.value, 0) / 100;
    if (!(amount > 0))
        return none;
    const parts = (0, taxByKind_1.taxPartsByKind)(taxed, amount, place.rates, (rates) => match(rates, place.country, place.state));
    const taxLines = (0, taxBooks_1.taxLinesFor)(parts);
    return { taxMinor: taxLines.reduce((sum, l) => sum + l.cents, 0), taxLines, taxWhy: (0, taxShipping_1.taxWhyLines)(parts, [], taxBooks_1.taxBookName) };
}
