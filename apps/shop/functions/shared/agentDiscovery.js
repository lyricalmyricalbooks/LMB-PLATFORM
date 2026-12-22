// GENERATED from src/shared/agentDiscovery.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildAgentCatalogManifest = buildAgentCatalogManifest;
// The machine-readable summary of a shop for AI assistants and agents (/agent-commerce.json), written at publish time
// by scripts/generate-sitemap.mjs. Pure: no Firebase, no DOM, no network.
const shopSells_1 = require("./shopSells");
function buildAgentCatalogManifest(input) {
    const origin = String(input.siteUrl || "").replace(/\/+$/, "");
    const isBookshop = (0, shopSells_1.sellsBooks)(input.sellsBooks);
    const currency = String(input.currency || "CAD").toUpperCase();
    const products = (input.books || [])
        .filter((b) => b && (b.status === "published" || !b.status))
        .map((b) => {
        const stock = b.stock === undefined || b.stock === null ? null : Number(b.stock);
        const inStock = stock === null || stock > 0 || b.backorder === true;
        const slug = encodeURIComponent(String(b.slug || b.id || ""));
        return {
            id: String(b.id || ""),
            title: String(b.title || ""),
            ...(b.subtitle || b.authorName ? { creator: String(b.subtitle || b.authorName) } : {}),
            ...(isBookshop && (b.isbn13 || b.isbn) ? { isbn13: String(b.isbn13 || b.isbn) } : {}),
            price: Number(b.price || b.retailPrice || 0),
            currency,
            availability: b.preorder ? "preorder" : inStock ? "in_stock" : "out_of_stock",
            url: `${origin}/${input.productBase}/${slug}`,
        };
    });
    const countries = [...new Set((input.shippingCountries || []).map((c) => String(c).trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)))].sort();
    const days = Math.floor(Number(input.returnDays) || 0);
    return {
        schemaVersion: "1.0",
        shop: {
            name: String(input.shopName || "Independent Shop"),
            url: origin || "/",
            currency,
            category: isBookshop ? "books" : "goods",
            checkoutUrl: `${origin}/checkout`,
        },
        policies: {
            ...(countries.length ? { shippingCountries: countries } : {}),
            ...(days > 0 ? { returnDays: days } : {}),
        },
        products,
    };
}
