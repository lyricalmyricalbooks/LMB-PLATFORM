// GENERATED from src/shared/localSeo.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Local SEO & Google Local Product Inventory Feed helpers, shared between storefront, build, and Cloud Functions.
// Pure: no Firebase, no DOM, no network.
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildLocalInventoryFeedXml = buildLocalInventoryFeedXml;
exports.auditNapConsistency = auditNapConsistency;
exports.buildLocalReviewPrompt = buildLocalReviewPrompt;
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
const norm = (v) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const normPhone = (v) => String(v ?? "").replace(/[^0-9+]/g, "");
/** Audits Name, Address, Phone, and City consistency across Footer, Schema JSON-LD, and Merchant Profile. */
function auditNapConsistency(input) {
    const issues = [];
    const check = (field, normalizer) => {
        const vals = [
            { src: "Footer", val: normalizer(input.footer?.[field]) },
            { src: "Search markup", val: normalizer(input.schema?.[field]) },
            { src: "Shop settings", val: normalizer(input.profile?.[field]) },
        ].filter((x) => x.val !== "");
        if (vals.length < 2)
            return;
        const unique = new Set(vals.map((v) => v.val));
        if (unique.size > 1) {
            issues.push({
                field,
                detail: `${field} differs across ${vals.map((v) => v.src).join(", ")}. Match them identically for Local Search.`,
            });
        }
    };
    check("name", norm);
    check("address", norm);
    check("phone", normPhone);
    check("city", norm);
    return { consistent: issues.length === 0, issues };
}
/** Builds a Google Business Profile review invite URL & plain-English prompt when `googlePlaceId` is valid. */
function buildLocalReviewPrompt(input) {
    const placeId = String(input.googlePlaceId || "").trim();
    if (!/^[A-Za-z0-9_-]{10,120}$/.test(placeId))
        return null;
    const shop = String(input.shopName || "our shop").trim();
    const who = String(input.customerName || "").trim();
    const item = String(input.itemTitle || "").trim();
    const greeting = who ? `Hi ${who}, thanks` : "Thanks";
    const about = item ? ` for picking up ${item} at ${shop}` : ` for visiting ${shop}`;
    const url = `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;
    return {
        url,
        message: `${greeting}${about}! If you have 30 seconds, a quick Google review helps neighbors find us: ${url}`,
    };
}
