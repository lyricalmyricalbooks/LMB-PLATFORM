// GENERATED from src/shared/seoPlan.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seoKey = exports.has = exports.SEO_AT_ONCE = void 0;
exports.seoPlan = seoPlan;
exports.seoItem = seoItem;
// Which pages' Google words are worth writing, and what comes back from the AI as a change to say yes to. The same check as
// Marketing › Search (searchCheck.ts): a title or description is written only where the check found a problem, or where
// Google shows the page and hardly anyone opens it; good words are left alone. Shared: the Helper's chat
// (admin/helper/seo.ts) and its weekly look on the server (functions/searchLook.js). Pure.
const searchCheck_1 = require("./searchCheck");
const searchWords_1 = require("./searchWords");
const searchedPages_1 = require("./searchedPages");
const shopIdentity_1 = require("./shopIdentity");
/** How many pages one round writes for: few enough to read each line before saying yes. */
exports.SEO_AT_ONCE = 8;
/** Fewer words than this about a page and anything written would be made up. */
const ENOUGH_WORDS = 8;
const has = (item, ...ids) => !!item?.problems.some((p) => ids.includes(p.id));
exports.has = has;
const enough = (words) => words.split(/\s+/).filter(Boolean).length >= ENOUGH_WORDS;
const seoKey = (it) => `${it.kind}:${it.id}`;
exports.seoKey = seoKey;
const names = (list, key, max) => list.map((x) => (0, searchWords_1.searchText)(String(x?.[key] ?? ""))).filter(Boolean).slice(0, max).join(", ");
function seoPlan(shop, written = new Set(), now = new Date().toISOString(), atOnce = exports.SEO_AT_ONCE) {
    const siteName = (0, shopIdentity_1.shopNameFromSettings)(shop.settings);
    const servicesOnly = shop.settings?.shopKind === "services";
    const home = (0, searchCheck_1.homeWords)(shop.settings);
    const check = (0, searchCheck_1.searchCheck)(shop.books, shop.pages, { siteName, servicesOnly, home, places: shop.places, now });
    const missed = new Map((0, searchedPages_1.rarelyOpened)(shop.searched || [], shop, 50).flatMap((p) => {
        if (p.place?.kind === "product")
            return [[`product:${p.place.id}`, p.seen]];
        if (p.place?.kind === "home")
            return [["home:home", p.seen]];
        const slug = p.place?.kind === "page" ? p.place.slug : "", page = slug && shop.pages.find((x) => x?.slug === slug);
        return page ? [[`${page.kind === "post" ? "post" : "page"}:${page.id}`, p.seen]] : [];
    }));
    const sold = new Map();
    for (const order of shop.orders || []) {
        if (order.paymentStatus !== "paid" || order.isTest === true)
            continue;
        for (const line of order.items || [])
            sold.set(String(line.id), (sold.get(String(line.id)) || 0) + (Number(line.quantity) || 1));
    }
    const soldOf = (book) => sold.get(String(book?.id)) || 0;
    const items = new Map(check.items.map((i) => [(0, exports.seoKey)(i), i]));
    const live = (0, searchCheck_1.livePlaces)(shop.places || {}, now);
    const inShop = shop.books.filter((b) => b?.status === "published").sort((a, b) => soldOf(b) - soldOf(a));
    const city = (0, searchWords_1.searchText)(String(shop.settings?.location?.city || ""));
    const starting = (0, exports.has)(items.get("home:home"), "startingDescription");
    const all = [
        { kind: "home", id: "home", name: "Home page", now: home, text: [
                starting ? "" : home.description, city ? `The shop is in ${city}.` : "",
                servicesOnly ? "" : names(inShop, "title", 12) && `It sells: ${names(inShop, "title", 12)}.`,
                live.services.length ? `People can book: ${names(live.services, "name", 10)}.` : "",
            ].filter(Boolean).join("\n") },
        ...shop.books.map((book) => ({ kind: "product", id: String(book?.id), name: String(book?.title || ""), now: { title: String(book?.metaTitle || ""), description: String(book?.metaDescription || "") }, book })),
        ...live.collections.map((c) => {
            const inside = shop.inside ? shop.inside(c, inShop) : inShop.filter((b) => (c.productIds || []).includes(b.id));
            return { kind: "collection", id: String(c.id), name: String(c.name), now: { title: String(c.seoTitle || ""), description: String(c.seoDescription || "") }, text: [(0, searchWords_1.searchText)(String(c.description || "")), inside.length ? `${inside.length} products in it, such as: ${names(inside, "title", 10)}.` : ""].filter(Boolean).join("\n") };
        }),
        ...live.services.map((s) => ({ kind: "service", id: String(s.id), name: String(s.name), now: { title: String(s.searchTitle || ""), description: String(s.searchDescription || "") }, text: (0, searchWords_1.searchText)(String(s.description || "")) && [(0, searchWords_1.searchText)(String(s.description || "")), `It lasts ${s.minutes} minutes.`, s.atClient ? "It is done at the client's place." : s.location ? `Where: ${s.location}.` : city ? `The shop is in ${city}.` : ""].filter(Boolean).join("\n") })),
        ...shop.pages.map((p) => ({ kind: p?.kind === "post" ? "post" : "page", id: String(p?.id), name: String(p?.title || ""), now: { title: String(p?.seoTitle || ""), description: String(p?.metaDescription || "") }, text: (0, searchWords_1.pageBodyText)(String(p?.body || "")).slice(0, 4000) })),
    ];
    const thin = [];
    const picks = [];
    for (const place of all) {
        const key = (0, exports.seoKey)(place), item = items.get(key), seen = missed.get(key);
        if (!item && seen === undefined)
            continue;
        if ((0, exports.has)(item, "hidden"))
            continue;
        const pick = {
            ...place, ...(seen === undefined ? {} : { seen }),
            title: seen !== undefined || (0, exports.has)(item, "startingTitle", "longTitle", "sameTitle"),
            description: seen !== undefined || (0, exports.has)(item, "startingDescription", "noDescription", "longDescription", "shortDescription"),
        };
        if (!pick.title && !pick.description)
            continue;
        if (!enough(place.book ? (0, searchCheck_1.descriptionStart)(place.book) : place.text || "")) {
            if (item && (0, exports.has)(item, "noDescription", "startingDescription", "startingTitle"))
                thin.push(item);
            continue;
        }
        if (!written.has(key))
            picks.push(pick);
    }
    // The home page first, then the most missed on Google, then what sells: better words help most where people already look.
    picks.sort((a, b) => Number(b.kind === "home") - Number(a.kind === "home") || (b.seen || 0) - (a.seen || 0) || soldOf(b.book) - soldOf(a.book));
    return { check, picks: picks.slice(0, atOnce), more: Math.max(0, picks.length - atOnce), siteName, thin };
}
const STOCK_NOW = /\b(?:sold out|in stock|out of stock|low stock|(?:few|\d+) left|while (?:it|they|stocks?|supplies))\b/i;
const figures = (words) => (words.match(/\d+(?:[.,]\d+)?/g) || []);
/**
 * The AI's words as one item of the change to propose, or null when none can be used: too long, too short, the same as
 * now, or holding a number the page's own facts don't have (a size or price it made up). Words about today's stock don't
 * last either: Google shows them for weeks. A home page's title has to name the shop.
 */
function seoItem(pick, out, facts, siteName = "") {
    const known = new Set(figures(JSON.stringify(facts)));
    const good = (value, now, min, max) => {
        const words = String(value ?? "").trim();
        return words.length >= min && words.length <= max && words !== now.trim() && !STOCK_NOW.test(words) && figures(words).every((n) => known.has(n)) ? words : "";
    };
    const title = pick.title && good(out.title, pick.now.title, 3, searchCheck_1.TITLE_MAX);
    const named = pick.kind !== "home" || !siteName || (title && title.toLocaleLowerCase().includes(siteName.toLocaleLowerCase()));
    const description = pick.description && good(out.description, pick.now.description, 50, searchCheck_1.DESCRIPTION_MAX);
    const set = { ...(title && named ? { title } : {}), ...(description ? { description } : {}) };
    return Object.keys(set).length ? { kind: pick.kind, id: pick.id, ...set } : null;
}
