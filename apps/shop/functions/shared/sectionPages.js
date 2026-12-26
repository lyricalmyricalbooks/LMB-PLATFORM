// GENERATED from src/shared/sectionPages.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// The storefront's one-address pages (/book, /events, /classes …) that the server switches on with a flag in the public
// website settings. In one place for the front door (functions/frontDoor.js), the sitemap (scripts/sitemapData.mjs) and
// the page drawing (scripts/prerenderHtml.mjs), so a page that is on is drawn, listed and answered as the shop's own.
Object.defineProperty(exports, "__esModule", { value: true });
exports.isSectionPage = exports.LINK_PAGE = exports.JOURNAL_PAGE = exports.SECTION_PAGES = void 0;
exports.liveSectionPages = liveSectionPages;
exports.liveEventPages = liveEventPages;
exports.plainSectionQuery = plainSectionQuery;
/** The page's address → the settings/website flag the server keeps in step (functions/*.js `tellWebsite`). */
exports.SECTION_PAGES = {
    book: "bookingsLive", events: "eventsLive", classes: "classesLive", support: "givingLive", membership: "membershipsLive", rentals: "rentalsLive", sets: "setsLive",
};
/** The journal's own page: drawn while the shop has a published post. */
exports.JOURNAL_PAGE = "journal";
/** The link page for a shop's Instagram bio (shared/linkPage.ts `linkPageLive`). Drawn like the others so it opens at once,
 *  but never in the site map: it asks search engines to leave it out. */
exports.LINK_PAGE = "links";
/** True for a page the front door answers at one address: "book", "events", "journal"… */
const isSectionPage = (name) => name === exports.JOURNAL_PAGE || name === exports.LINK_PAGE || Object.prototype.hasOwnProperty.call(exports.SECTION_PAGES, name);
exports.isSectionPage = isSectionPage;
/** The section pages this shop has on right now. Events come down by themselves after the last one (`eventsLiveUntil`). */
function liveSectionPages(settings, nowMs) {
    return Object.keys(exports.SECTION_PAGES).filter((name) => {
        if (settings?.[exports.SECTION_PAGES[name]] !== true)
            return false;
        if (name !== "events")
            return true;
        const until = Date.parse(String(settings.eventsLiveUntil ?? ""));
        return !Number.isFinite(until) || until > nowMs;
    });
}
function liveEventPages(settings, nowMs) {
    if (settings?.eventsLive !== true || !Array.isArray(settings.eventPages))
        return [];
    return settings.eventPages.filter((e) => typeof e?.id === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(e.id) && Date.parse(e.until) > nowMs);
}
/** Query words an ad or a share link adds; they never change what a page shows. */
const TRACKING = /^(utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid|ttclid|ref|from|srsltid)$/;
/** True when the address asks for nothing of its own (a booking, an event, a gift), so the drawn page is the right one. */
function plainSectionQuery(query) {
    return [...new URLSearchParams(query).keys()].every((key) => TRACKING.test(key));
}
