// GENERATED from src/shared/taxShipping.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Tax on the shipping charge, and the "Why this tax?" lines (Sales tax + Tax centre plan, step 2, 5 December 2026).
// A shop that answered the Sales tax questions (settings.taxes.setup, salesTaxSetup.ts) charges tax on shipping where the
// place's rule says so: in Canada shipping is taxed like the items it carries (a parcel of printed books pays 5%, a mixed
// parcel each item's rate in proportion, groceries none); in the US only in the states that tax delivery charges
// (US_SHIPPING_TAXED), at the order's item rates. A shop that hasn't answered keeps shipping untaxed, as before. Pure,
// shared by checkout and the server, so the tax shown is the tax charged.
Object.defineProperty(exports, "__esModule", { value: true });
exports.shippingTaxed = shippingTaxed;
exports.shippingTaxParts = shippingTaxParts;
exports.taxWhyLines = taxWhyLines;
exports.taxWhyWords = taxWhyWords;
const salesTaxSetup_1 = require("./salesTaxSetup");
const postalRegion_1 = require("./postalRegion");
const taxByKind_1 = require("./taxByKind");
const norm = (v) => String(v ?? "").trim().toLowerCase();
const isCanada = (c) => ["ca", "canada"].includes(norm(c));
const isUs = (c) => ["us", "usa", "united states", "united states of america"].includes(norm(c));
function stateCode(state) {
    const text = String(state ?? "").trim();
    if (/^[A-Za-z]{2}$/.test(text))
        return text.toUpperCase();
    return ((0, postalRegion_1.regionsFor)("United States") || []).find(([, name]) => norm(name) === norm(text))?.[0] || "";
}
/** True when the shipping charge to this place is taxed under the shop's answers. */
function shippingTaxed(setup, country, state) {
    if (!setup?.registered)
        return false;
    if (isCanada(country))
        return setup.country === "CA";
    if (isUs(country))
        return setup.country === "US" && salesTaxSetup_1.US_SHIPPING_TAXED.has(stateCode(state));
    return false;
}
/**
 * The tax parts on `shipping` (same unit as the parts' bases): each item part's rate on its share of the shipping,
 * shared by the taxed money each part was worked out on. Nothing when the place doesn't tax shipping or nothing was taxed.
 */
function shippingTaxParts(itemParts, shipping, setup, country, state) {
    if (!(shipping > 0) || !shippingTaxed(setup, country, state))
        return [];
    const priced = itemParts.filter((p) => p.rate && (p.base || 0) > 0);
    const total = priced.reduce((sum, p) => sum + (p.base || 0), 0);
    if (!total)
        return [];
    return priced.map((p) => {
        const base = shipping * ((p.base || 0) / total);
        return { rate: p.rate, base, amount: base * (Number(p.rate?.rate || 0) / 100) };
    });
}
const GROUP_WORDS = Object.fromEntries(Object.entries(taxByKind_1.TAX_GROUPS).map(([id, words]) => [`group:${id}`, words]));
/** The "Why this tax?" lines for an order's parts (`shippingParts` marked as covering shipping). `nameOf` is taxBookName. */
function taxWhyLines(itemParts, shippingParts, nameOf) {
    const out = new Map();
    const add = (p, covers) => {
        if (!p.rate)
            return;
        const rate = Number(p.rate.rate || 0);
        const place = String(p.rate.place || p.rate.region || p.rate.country || "").trim();
        const key = `${nameOf(p.rate)}|${rate}|${place}|${covers}`;
        const seen = out.get(key) || { name: nameOf(p.rate), rate, place, covers, cents: 0 };
        seen.cents += Math.round((p.amount || 0) * 100);
        out.set(key, seen);
    };
    for (const p of itemParts)
        add(p, p.rate?.kinds?.length ? (GROUP_WORDS[p.rate.kinds[0]] || p.rate.kinds[0]) : "Items");
    for (const p of shippingParts)
        add(p, "Shipping");
    return [...out.values()];
}
/** "13% HST ON on items, for an order going to Ontario." */
function taxWhyWords(line) {
    return `${line.rate}% ${line.name} on ${line.covers.toLowerCase()}${line.place ? `, for an order going to ${line.place}` : ""}.`;
}
