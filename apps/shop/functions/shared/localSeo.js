// GENERATED from src/shared/localSeo.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Google Local Product Inventory Feed, for the Phase 30 "in stock near me" card. Not published yet.
// Pure: no Firebase, no DOM, no network.
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildLocalInventoryFeedXml = buildLocalInventoryFeedXml;
function escapeXml(value) {
    return String(value ?? "").replace(/[<>&"']/g, (ch) => {
        if (ch === "<")
            return "&lt;";
        if (ch === ">")
            return "&gt;";
        if (ch === "&")
            return "&amp;";
        if (ch === '"')
            return "&quot;";
        return "&apos;";
    });
}
/**
 * Generates Google Merchant Center Local Product Inventory Feed XML (`local-inventory-feed.xml`)
 * so nearby shoppers searching "in stock near me" see live shelf stock & pickup availability.
 */
function buildLocalInventoryFeedXml(input) {
    const storeCode = String(input.storeCode || "").trim();
    const base = String(input.siteUrl || "").replace(/\/+$/, "");
    const currency = String(input.currency || "CAD").toUpperCase();
    const pickupMethod = input.pickupEnabled ? "buy" : "not supported";
    const pickupSla = input.pickupEnabled ? "same_day" : "";
    const items = (input.books || [])
        .filter((b) => b && (!b.status || b.status === "published") && !b.isDigital)
        .map((book) => {
        const qty = Math.max(0, Math.floor(Number(book.stock) || 0));
        const avail = qty <= 0 ? "out_of_stock" : qty <= 3 ? "limited_availability" : "in_stock";
        const priceVal = Number(book.isOnSale && Number(book.salePrice) > 0 ? book.salePrice : (book.price ?? book.retailPrice ?? 0));
        const price = `${Math.max(0, priceVal).toFixed(2)} ${currency}`;
        return [
            "    <item>",
            `      <g:store_code>${escapeXml(storeCode)}</g:store_code>`,
            `      <g:id>${escapeXml(book.id)}</g:id>`,
            `      <g:quantity>${qty}</g:quantity>`,
            `      <g:availability>${avail}</g:availability>`,
            `      <g:price>${escapeXml(price)}</g:price>`,
            `      <g:pickup_method>${escapeXml(pickupMethod)}</g:pickup_method>`,
            ...(pickupSla ? [`      <g:pickup_sla>${escapeXml(pickupSla)}</g:pickup_sla>`] : []),
            "    </item>",
        ].join("\n");
    });
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
        "  <channel>",
        `    <title>${escapeXml(storeCode || "Local Inventory")}</title>`,
        `    <link>${escapeXml(base || "/")}</link>`,
        ...items,
        "  </channel>",
        "</rss>",
    ].join("\n");
}
