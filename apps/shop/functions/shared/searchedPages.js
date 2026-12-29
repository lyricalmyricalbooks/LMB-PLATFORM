// GENERATED from src/shared/searchedPages.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchedRange = searchedRange;
exports.searchedPlace = searchedPlace;
exports.rarelyOpened = rarelyOpened;
exports.openedLess = openedLess;
exports.nearlyThere = nearlyThere;
// Google Search Console's rows (functions/searchConsole.js op "report") as the shop's own pages: the ones seen often that
// hardly anyone opens, the ones opened much less than before, and the searches that nearly reach the first page. Shared:
// Marketing › Search, the Helper and its weekly look on the server read the same rules. Pure.
const findProduct_1 = require("./findProduct");
/** Google finishes counting a day two to three days later, so a period stops there: both halves are then full days. */
const LAG_DAYS = 3;
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
function searchedRange(days, now = Date.now()) {
    const at = (back) => dayKey(now - back * 86_400_000);
    return { startDate: at(LAG_DAYS + days - 1), endDate: at(LAG_DAYS), prevStartDate: at(LAG_DAYS + days * 2 - 1), prevEndDate: at(LAG_DAYS + days) };
}
const LISTS = { events: "Events", classes: "Classes", support: "Support", membership: "Membership", rentals: "Rentals", journal: "Blog", artists: "People" };
const fromSlug = (slug) => { const words = slug.replace(/[-_]+/g, " ").trim(); return words.charAt(0).toUpperCase() + words.slice(1); };
/** A page's address on Google → its name in the shop. Null for a page that isn't in the shop any more. */
function searchedPlace(url, shop) {
    let parts, event;
    try {
        const at = new URL(url);
        event = at.searchParams.get("event");
        parts = at.pathname.split("/").filter(Boolean).map((p) => decodeURIComponent(p));
    }
    catch {
        return null;
    }
    const [kind, slug] = parts;
    if (!kind)
        return { key: "/", title: "Home page", place: { kind: "home" } };
    const key = `/${parts.join("/")}`;
    if ((kind === "books" || kind === "products") && slug) {
        const product = (0, findProduct_1.findProduct)(shop.books, slug);
        return product ? { key: `product:${product.id}`, title: String(product.title || slug), place: { kind: "product", id: String(product.id) } } : null;
    }
    if ((kind === "page" || kind === "journal") && slug) {
        const page = shop.pages.find((p) => p?.slug === slug);
        return page ? { key: `page:${slug}`, title: String(page.title || slug), place: { kind: "page", slug } } : null;
    }
    // One event lives at /events?event=<id> (sectionPages.ts).
    if (kind === "events" && !slug && event)
        return { key: `/events/${event}`, title: LISTS.events, place: null };
    if (kind === "book")
        return { key, title: slug ? fromSlug(slug) : "Book a time", place: { kind: "services" } };
    return { key, title: slug ? fromSlug(slug) : LISTS[kind] || fromSlug(kind), place: null };
}
const MIN_SEEN = 30; // fewer than this says nothing yet
const MAX_OPENED = 0.02; // opened less than twice in a hundred
const MAX_PLACE = 20; // further down than the second page, the place is the reason, not the words
/** The pages seen often and rarely opened, most missed first. One shop page can have several addresses on Google. */
function rarelyOpened(rows, shop, max = 5) {
    const byPage = new Map();
    for (const row of rows) {
        const found = searchedPlace(row.key, shop);
        if (!found?.place)
            continue;
        const page = byPage.get(found.key) || { ...found, seen: 0, opened: 0, places: 0 };
        page.seen += row.impressions;
        page.opened += row.clicks;
        page.places += row.position * row.impressions;
        byPage.set(found.key, page);
    }
    return [...byPage.values()]
        .filter((p) => p.seen >= MIN_SEEN && p.opened / p.seen < MAX_OPENED && p.places / p.seen <= MAX_PLACE)
        .sort((a, b) => b.seen - a.seen).slice(0, max)
        .map(({ places: _, ...page }) => page);
}
const MIN_LOST = 10; // fewer opens lost than this is a quiet week, not a fall
const MAX_KEPT = 0.6;
/** The pages opened far less than in the same number of days before, most missed first. */
function openedLess(rows, before, shop, max = 3) {
    const add = (list) => {
        const byPage = new Map();
        for (const row of list) {
            const found = searchedPlace(row.key, shop);
            if (!found?.place)
                continue;
            const page = byPage.get(found.key) || { ...found, seen: 0, opened: 0 };
            page.seen += row.impressions;
            page.opened += row.clicks;
            byPage.set(found.key, page);
        }
        return byPage;
    };
    const now = add(rows);
    return [...add(before).values()].map((was) => ({ ...(now.get(was.key) || { ...was, seen: 0, opened: 0 }), before: was.opened }))
        .filter((p) => p.before - p.opened >= MIN_LOST && p.opened <= p.before * MAX_KEPT)
        .sort((a, b) => (b.before - b.opened) - (a.before - a.opened)).slice(0, max);
}
/** Searches where the shop comes just after the results most people look at (5th to 20th), most searched first. */
function nearlyThere(rows, max = 3) {
    return rows.filter((r) => r.key.trim() && r.impressions >= MIN_SEEN && r.position >= 4.5 && r.position <= 20.5).sort((a, b) => b.impressions - a.impressions).slice(0, max);
}
