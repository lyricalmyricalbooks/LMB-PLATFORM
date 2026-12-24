// GENERATED from src/shared/campaignLinks.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Marketing › Campaign links: a short address of the shop's own (`/go/winter-market`) for a poster, a card in a parcel or
// a post, so the shop can see what each one brought in. The admin saves them in the shop's `campaignLinks/{slug}` (admin
// only: names and notes never reach a shopper); the front door answers the address and counts the visit
// (functions/campaignVisits.js). Orders join through the campaign name the visit carries (lib/visitSource.ts).
Object.defineProperty(exports, "__esModule", { value: true });
exports.CAMPAIGN_DAYS_KEPT = exports.CAMPAIGN_SLUG = exports.CAMPAIGN_NAME_MAX = exports.CAMPAIGN_MEDIUM = exports.CAMPAIGN_PLACES = void 0;
exports.campaignSlug = campaignSlug;
exports.campaignPath = campaignPath;
exports.campaignLink = campaignLink;
exports.campaignTarget = campaignTarget;
exports.CAMPAIGN_PLACES = ["poster", "parcel", "market", "window", "instagram", "email", "other"];
const OPENS = ["home", "product", "collection", "page", "own"];
/** How the visit says it came from one of these links, so an order is never matched to another campaign of the same name. */
exports.CAMPAIGN_MEDIUM = "link";
exports.CAMPAIGN_NAME_MAX = 60;
exports.CAMPAIGN_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;
/** Days of visits kept for each link. */
exports.CAMPAIGN_DAYS_KEPT = 120;
/** "Winter market poster" → "winter-market-poster"; a name with no letters or digits of the alphabet gives "link". */
function campaignSlug(name, taken = []) {
    const base = String(name || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-+|-+$/g, "") || "link";
    const used = new Set(taken);
    if (!used.has(base))
        return base;
    let n = 2;
    while (used.has(`${base}-${n}`))
        n += 1;
    return `${base}-${n}`;
}
/** An address inside the shop, as path and query; "" for anything that would leave it, or open the admin. */
function campaignPath(value) {
    const raw = typeof value === "string" ? value.trim() : "";
    if (!raw || raw.length > 400 || !raw.startsWith("/") || /^\/[/\\]/.test(raw) || /[\u0000-\u001f\\]/.test(raw))
        return "";
    try {
        const url = new URL(raw, "https://shop.invalid");
        if (url.origin !== "https://shop.invalid" || /^\/(?:admin|go)(?:\/|$)/i.test(url.pathname))
            return "";
        return url.pathname + url.search + url.hash;
    }
    catch {
        return "";
    }
}
const text = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const code = (v) => { const c = text(v, 32).toUpperCase(); return /^[A-Z0-9_-]{3,32}$/.test(c) ? c : ""; };
const count = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
/** A saved link as the page and the front door read it; null when its address isn't one. */
function campaignLink(slug, data) {
    if (!exports.CAMPAIGN_SLUG.test(slug) || !data || typeof data !== "object")
        return null;
    const days = {};
    for (const [day, n] of Object.entries(data.days && typeof data.days === "object" ? data.days : {})) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(day) && count(n))
            days[day] = count(n);
    }
    const place = exports.CAMPAIGN_PLACES.includes(data.place) ? data.place : "other";
    const path = campaignPath(data.path) || "/";
    return {
        slug, name: text(data.name, exports.CAMPAIGN_NAME_MAX) || slug, place, placeName: place === "other" ? text(data.placeName, 40) : "",
        opens: OPENS.includes(data.opens) && path !== "/" ? data.opens : "home", path, opensName: text(data.opensName, 120),
        discount: code(data.discount), createdAt: text(data.createdAt, 40), visits: count(data.visits), days,
    };
}
/** Where the short address sends a visitor: the page, saying which link it was, with its discount if it has one. */
function campaignTarget(link) {
    const url = new URL(campaignPath(link.path) || "/", "https://shop.invalid");
    url.searchParams.set("utm_source", link.place === "other" ? "campaign_link" : link.place);
    url.searchParams.set("utm_medium", exports.CAMPAIGN_MEDIUM);
    url.searchParams.set("utm_campaign", link.slug);
    if (link.discount)
        url.searchParams.set("discount", link.discount);
    return url.pathname + url.search + url.hash;
}
