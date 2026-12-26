// GENERATED from src/shared/linkPage.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.linkAddressFor = exports.isOlderCardId = exports.isLinkCardId = exports.LINK_RESULT_DAYS = exports.LINK_PLACES = exports.linkPageLive = exports.newLinkCard = exports.linkedEventId = exports.cardDays = exports.NEXT_DATES = exports.FIRST_SERVICES = exports.NEWEST_PRODUCTS = exports.LINK_WORDS = exports.MAX_CARD_ITEMS = exports.EASY_LINK_CARDS = exports.MAX_LINK_CARDS = exports.LINK_LAYOUTS = exports.LINK_CARD_KINDS = void 0;
exports.linkCardTo = linkCardTo;
exports.readLinkInput = readLinkInput;
exports.linkCard = linkCard;
exports.cleanLinkPage = cleanLinkPage;
exports.starterLinkPage = starterLinkPage;
exports.linkPageFrom = linkPageFrom;
exports.linkPageShown = linkPageShown;
exports.linkPageUntil = linkPageUntil;
exports.linkPlace = linkPlace;
exports.linkTap = linkTap;
exports.putOnTop = putOnTop;
// The link page (/links): one page for the shop's Instagram or TikTok bio (plan of 25 December 2026). The owner builds it at
// Marketing › Links; it is kept in settings/website `linkPage`, written only by adminApi.saveLinkPage. A card holds the
// owner's words and picks, never a price, a time or a stock count: the page reads those from the shop each time it opens.
// Shops that used the older bookings-only page keep it until they save here (`linkPageFrom`, from bookingSettings `links`).
const campaignLinks_1 = require("./campaignLinks");
exports.LINK_CARD_KINDS = ["top", "products", "services", "events", "classes", "signup", "link", "gifts", "social", "hours", "text"];
exports.LINK_LAYOUTS = ["list", "tiles", "photo"];
exports.MAX_LINK_CARDS = 24;
/** Taps thin out after this many, so the editor says so once. */
exports.EASY_LINK_CARDS = 7;
exports.MAX_CARD_ITEMS = 12;
exports.LINK_WORDS = { intro: 200, title: 60, note: 200, button: 24, address: 200 };
/** How many show when the owner picked none. */
exports.NEWEST_PRODUCTS = 4;
exports.FIRST_SERVICES = 6;
exports.NEXT_DATES = 4;
const line = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const lines = (v, max) => (typeof v === "string" ? v.replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "");
/** A card's address made safe: a page inside the shop, a secure website, an email or a phone number; "" for anything else. */
function linkCardTo(value) {
    const raw = typeof value === "string" ? value.trim() : "";
    if (!raw || raw.length > 400)
        return "";
    if (raw.startsWith("/"))
        return (0, campaignLinks_1.campaignPath)(raw);
    if (/^mailto:[^\s@?]+@[^\s@?]+\.[^\s@?]+$/i.test(raw) || /^tel:\+?[\d\s().-]{5,24}$/i.test(raw))
        return raw;
    try {
        const url = new URL(raw);
        // No user name or password in front of the address: that is how a scam link looks like somebody else's.
        return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password ? url.href : "";
    }
    catch {
        return "";
    }
}
/** What the owner typed or pasted, as an address `linkCardTo` accepts: "marlowe.com" gets its https, the shop's own address loses its front. */
function readLinkInput(typed, siteUrl) {
    const raw = typed.trim();
    if (!raw)
        return "";
    const site = siteUrl.replace(/\/+$/, "");
    if (site && (raw === site || raw.startsWith(`${site}/`)))
        return linkCardTo(raw.slice(site.length) || "/");
    if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(raw))
        return linkCardTo(`mailto:${raw}`);
    if (/^\+?[\d\s().-]{7,24}$/.test(raw))
        return linkCardTo(`tel:${raw}`);
    if (/^http:\/\//i.test(raw))
        return linkCardTo(raw.replace(/^http:/i, "https:"));
    return linkCardTo(/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("/") ? raw : `https://${raw}`);
}
const photo = (v) => { const url = line(v, 2000); return /^(https:\/\/|\/(?!\/))/.test(url) ? url : ""; };
const day = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : "");
/** Whether a card's days have come, are now, or are over. `today` is the shop's own day; both days count. */
const cardDays = (card, today) => card.until && today > card.until ? "over" : card.from && today < card.from ? "soon" : "now";
exports.cardDays = cardDays;
/** The event a card opens ("/events?event=…"), or "". */
const linkedEventId = (to) => {
    const [path, query = ""] = to.split("#")[0].split("?");
    return path === "/events" ? new URLSearchParams(query).get("event") || "" : "";
};
exports.linkedEventId = linkedEventId;
/** One saved card, cleaned; null when it isn't one. */
function linkCard(raw, index = 0) {
    if (!raw || typeof raw !== "object" || !exports.LINK_CARD_KINDS.includes(raw.kind))
        return null;
    const id = typeof raw.id === "string" && /^[\w-]{1,40}$/.test(raw.id) ? raw.id : `card-${index + 1}`;
    return {
        id, kind: raw.kind, title: line(raw.title, exports.LINK_WORDS.title), note: lines(raw.note, exports.LINK_WORDS.note), photo: photo(raw.photo), to: linkCardTo(raw.to),
        button: line(raw.button, exports.LINK_WORDS.button), address: line(raw.address, exports.LINK_WORDS.address),
        items: [...new Set((Array.isArray(raw.items) ? raw.items : []).filter((i) => typeof i === "string" && !!i && i.length <= 120))].slice(0, exports.MAX_CARD_ITEMS),
        from: day(raw.from), until: day(raw.until),
        off: raw.off === true,
    };
}
/** The saved page, cleaned: what the admin saves and the website draws. */
function cleanLinkPage(raw) {
    const r = raw && typeof raw === "object" ? raw : {};
    const cards = [], seen = new Set();
    for (const [i, one] of (Array.isArray(r.cards) ? r.cards : []).entries()) {
        const card = linkCard(one, i);
        if (!card || cards.length >= exports.MAX_LINK_CARDS)
            continue;
        while (seen.has(card.id))
            card.id = `${card.id.slice(0, 36)}-${cards.length + 1}`;
        seen.add(card.id);
        cards.push(card);
    }
    return { on: r.on === true, intro: line(r.intro, exports.LINK_WORDS.intro), photo: photo(r.photo), layout: exports.LINK_LAYOUTS.includes(r.layout) ? r.layout : "list", cards };
}
/** A new, empty card. */
const newLinkCard = (kind, taken = [], more = {}) => {
    const used = new Set(taken);
    let n = 1;
    while (used.has(`${kind}-${n}`))
        n += 1;
    return { id: `${kind}-${n}`, kind, title: "", note: "", photo: "", to: "", button: "", address: "", items: [], from: "", until: "", off: false, ...more };
};
exports.newLinkCard = newLinkCard;
/** The page a shop starts with: its own products and services, ready to turn on. */
function starterLinkPage({ products, services, events, classes, signup, top = "", intro = "" }) {
    const kinds = [...(top ? ["top"] : []), ...(services ? ["services"] : []), ...(classes ? ["classes"] : []), ...(events ? ["events"] : []), ...(products ? ["products"] : []), "gifts", "link", ...(signup ? ["signup"] : []), "social", ...(services ? ["hours"] : [])];
    return { on: false, intro: line(intro, exports.LINK_WORDS.intro), photo: "", layout: "list", cards: kinds.map((kind) => (0, exports.newLinkCard)(kind, [], kind === "link" ? { to: "/" } : kind === "top" ? { to: top } : {})) };
}
/** The older bookings page, card for card: it was on for every shop that takes bookings, so it stays on. */
function linkPageFrom(old) {
    const o = old || {};
    const gifts = [...(o.showGiftCards === false ? [] : ["gifts"]), ...(o.showMemberships === false ? [] : ["memberships"])];
    return cleanLinkPage({
        on: true, intro: o.bio, layout: "list",
        cards: [
            (0, exports.newLinkCard)("services", [], { items: o.featuredServiceIds || [] }),
            ...(o.showShop === false ? [] : [(0, exports.newLinkCard)("link", [], { to: "/" })]),
            ...(gifts.length ? [(0, exports.newLinkCard)("gifts", [], { items: gifts.length === 2 ? [] : gifts })] : []),
            ...(o.customLinks || []).map((l, i) => (0, exports.newLinkCard)("link", [], { id: `own-${i + 1}`, title: l.label, to: l.url })),
            ...(o.showHours === false ? [] : [(0, exports.newLinkCard)("hours")]),
        ],
    });
}
/**
 * What /links does: the owner's page once saved; before that the older bookings page for a shop that takes bookings
 * (`old` = its settings, undefined while they load); otherwise null, and the visitor goes to the shop's front page.
 */
function linkPageShown(settings, old) {
    if (settings?.linkPage && typeof settings.linkPage === "object") {
        const page = cleanLinkPage(settings.linkPage);
        return page.on ? page : null;
    }
    if (settings?.bookingsLive !== true)
        return null;
    return old === undefined ? "loading" : linkPageFrom(old);
}
/** Whether /links shows a page at all, before anything is asked of the server. */
const linkPageLive = (settings) => linkPageShown(settings, undefined) !== null;
exports.linkPageLive = linkPageLive;
/** The last day this page still reads the same, when a card's own days or a dated line end it ("" = nothing ends it). A copy
 *  drawn ahead carries it (`data-links-until`), and the front door stops handing the copy out once that day is over. */
function linkPageUntil(cards, today, dated = []) {
    const before = (at) => new Date(Date.parse(at) - 86400000).toISOString().slice(0, 10);
    const ends = cards.filter((card) => !card.off).flatMap((card) => ((0, exports.cardDays)(card, today) === "soon" ? [before(card.from)] : (0, exports.cardDays)(card, today) === "now" && card.until ? [card.until] : []));
    return [...ends, ...dated.filter((at) => at >= today)].sort()[0] || "";
}
// ── What it brought in (functions/linkPageStats.js counts, admin/linkPageResults.ts adds the orders) ─────────────────
/** Where somebody opened the page from. Anything else is "other"; no answer is "direct" (many apps don't say). */
exports.LINK_PLACES = { instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", youtube: "YouTube", pinterest: "Pinterest", threads: "Threads", x: "X", google: "Google", qr: "QR code", email: "Email", other: "Somewhere else", direct: "Couldn't tell" };
const PLACE_WORDS = [
    ["threads", /threads/], ["instagram", /instagram|^ig$/], ["tiktok", /tiktok/], ["facebook", /facebook|^fb$|messenger/], ["youtube", /youtube|youtu\.be/], ["pinterest", /pinterest|pin\.it/],
    ["x", /^x$|twitter|^x\.com$|^t\.co$/], ["google", /google/], ["qr", /^qr$/], ["email", /mail|newsletter/],
];
/** A tag, a referring site or a saved source, as one of the places above. */
function linkPlace(said) {
    const word = typeof said === "string" ? said.trim().toLowerCase().slice(0, 200) : "";
    if (!word || word === "direct" || word === "link_page")
        return "direct";
    return PLACE_WORDS.find(([, is]) => is.test(word))?.[0] || "other";
}
/** The page's results cover this many days, today included. */
exports.LINK_RESULT_DAYS = 28;
const isLinkCardId = (id) => typeof id === "string" && /^[\w-]{1,40}$/.test(id);
exports.isLinkCardId = isLinkCardId;
/** The older bookings page has no saved cards; these are the names its cards go by. */
const isOlderCardId = (id) => /^(services|link|gifts|hours|own)-\d{1,2}$/.test(id);
exports.isOlderCardId = isOlderCardId;
/** What a tap leaves on a booking or a ticket order (kept in memory by the page, never on the shopper's device). */
function linkTap(raw) {
    return raw && typeof raw === "object" && (0, exports.isLinkCardId)(raw.card) ? { card: raw.card, place: Object.hasOwn(exports.LINK_PLACES, raw.place) ? raw.place : "direct" } : null;
}
/** The page's address for one place, so a visit from there says so even when the app doesn't. */
const linkAddressFor = (siteUrl, place) => `${siteUrl.replace(/\/+$/, "")}/links${place && place !== "direct" && place !== "other" ? `?from=${place}` : ""}`;
exports.linkAddressFor = linkAddressFor;
/** A product (or any page of the shop) made the big card at the top. The one that was there stays, as a link just below;
 *  a link that already opened the same thing makes room. Null when the page is full. */
function putOnTop(page, to, now = {}) {
    // A product may have been saved under either of the shop's two product addresses.
    const key = (at) => at.replace(/^\/(?:products|books)\//, "/products/").replace(/\/+$/, "");
    const same = (a, b) => key(a) === key(b);
    const old = page.cards.find((c) => c.kind === "top");
    const rest = page.cards.filter((c) => c !== old && !(c.kind === "link" && same(c.to, to)));
    const top = old && same(old.to, to) ? { ...old, off: false, from: "", until: "" } : (0, exports.newLinkCard)("top", page.cards.map((c) => c.id), { to, photo: now.photo || "" });
    const below = old && old.to && !same(old.to, to) && !old.off && !rest.some((c) => c.kind === "link" && same(c.to, old.to)) ? [(0, exports.newLinkCard)("link", page.cards.map((c) => c.id), { to: old.to, title: old.title, note: old.note, photo: old.photo, from: old.from, until: old.until })] : [];
    const cards = [top, ...below, ...rest];
    return cards.length > exports.MAX_LINK_CARDS ? null : { ...page, cards };
}
