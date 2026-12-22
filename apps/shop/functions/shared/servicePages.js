// GENERATED from src/shared/servicePages.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Each service has a page of its own: /book/<slug> (search round 2, 22 December 2026). The server keeps the list in the
// public website settings (`settings/website.servicePages`, functions/bookings.js `tellWebsite`), so the front door, the
// sitemap and the page drawing know which exist, and the booking page works the same addresses out from it.
Object.defineProperty(exports, "__esModule", { value: true });
exports.servicePath = exports.serviceSlug = void 0;
exports.savedServicePages = savedServicePages;
exports.servicePages = servicePages;
exports.liveServicePages = liveServicePages;
exports.findServicePage = findServicePage;
const MAX_SLUG = 60;
const MAX_WAS = 10;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** "Coupe d'été" → "coupe-d-ete". A name with no Latin letters or digits is "service". */
const serviceSlug = (name) => String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").slice(0, MAX_SLUG).replace(/^-+|-+$/g, "") || "service";
exports.serviceSlug = serviceSlug;
/** The saved list, only its well-formed entries. */
function savedServicePages(raw) {
    return (Array.isArray(raw) ? raw : []).flatMap((p) => (p && typeof p.id === "string" && p.id && typeof p.slug === "string" && SLUG.test(p.slug)
        ? [{ id: p.id, slug: p.slug, ...(Array.isArray(p.was) && p.was.length ? { was: p.was.filter((w) => typeof w === "string" && SLUG.test(w)) } : {}), ...(p.off === true ? { off: true } : {}) }]
        : []));
}
/**
 * Every service's address, from its name. One keeps the address it has until it is renamed, and then the old one is
 * remembered; two of the same name are told apart by a number. A service switched off is listed only if it had an
 * address before (its name was public then), and one that was deleted drops out.
 */
function servicePages(services, saved) {
    const before = new Map(savedServicePages(saved).map((p) => [p.id, p]));
    const listed = services.filter((s) => s.active !== false || before.has(s.id));
    const keeps = (id, base) => {
        const had = before.get(id)?.slug;
        return had && (had === base || (had.startsWith(`${base}-`) && /^\d+$/.test(had.slice(base.length + 1)))) ? had : "";
    };
    const bases = listed.map((s) => (0, exports.serviceSlug)(s.name));
    const taken = new Set(listed.map((s, i) => keeps(s.id, bases[i])).filter(Boolean));
    const next = listed.map((s, i) => {
        let slug = keeps(s.id, bases[i]);
        for (let n = 1; !slug; n++) {
            const tryOne = n === 1 ? bases[i] : `${bases[i]}-${n}`;
            if (!taken.has(tryOne))
                slug = tryOne;
        }
        taken.add(slug);
        return { service: s, slug };
    });
    // An old address leads to one service: an address in use now wins, then the service that had it first in the list.
    const old = new Set();
    return next.map(({ service, slug }) => {
        const had = before.get(service.id);
        const was = [...(had && had.slug !== slug ? [had.slug] : []), ...(had?.was || [])].filter((w) => !taken.has(w) && !old.has(w) && !!old.add(w)).slice(0, MAX_WAS);
        return { id: service.id, slug, ...(was.length ? { was } : {}), ...(service.active === false ? { off: true } : {}) };
    });
}
/** The addresses open to anyone right now: none while bookings are off. */
function liveServicePages(settings) {
    return settings?.bookingsLive === true ? savedServicePages(settings.servicePages).filter((p) => !p.off) : [];
}
/** The page an address opens: its service, or the service that used to have it (`moved`: go to its `slug`). */
function findServicePage(pages, slug) {
    const want = String(slug ?? "").toLowerCase();
    const page = pages.find((p) => !p.off && p.slug === want);
    if (page)
        return { page, moved: page.slug !== slug };
    const old = pages.find((p) => !p.off && p.was?.includes(want));
    return old ? { page: old, moved: true } : null;
}
const servicePath = (slug) => `/book/${slug}`;
exports.servicePath = servicePath;
