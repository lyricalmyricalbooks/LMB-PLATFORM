// GENERATED from src/shared/searchCheck.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STARTING_HOME_WORDS = exports.PROBLEM_WORDS = exports.DESCRIPTION_SHORT = exports.DESCRIPTION_MAX = exports.TITLE_MAX = void 0;
exports.homeWords = homeWords;
exports.livePlaces = livePlaces;
exports.searchCheck = searchCheck;
exports.fillWrites = fillWrites;
exports.fillSummary = fillSummary;
exports.needsWords = needsWords;
exports.descriptionStart = descriptionStart;
// Marketing › Search › Search check (search helpers plan, 3 December 2026, https://claude.ai/artifact/EmHKpqiQ7PQEGa4PBdY1BP):
// every page Google may list (live products, published pages and blog posts) checked for what Google shows: a title
// that fits, a description, described photos, a photo at all, and pages the owner hid from search. "Fill in the missing
// text" writes what can be written from the shop's own words, with the same rules the editors already use (autoBookSeo,
// missingSeo, startingAlt). No AI, so it costs the shop nothing. Pure and shared: Marketing › Search and the shop's helper
// on the server (functions/shared/searchCheck.js) read the same rules.
const descriptionText_1 = require("./descriptionText");
const liveBook_1 = require("./liveBook");
const productOptions_1 = require("./productOptions");
const promotions_1 = require("./promotions");
const shopIdentity_1 = require("./shopIdentity");
const searchWords_1 = require("./searchWords");
/** Google shows about 60 characters of a title and 160 of a description. */
exports.TITLE_MAX = 60;
exports.DESCRIPTION_MAX = 160;
/** The owner's own description under this length leaves most of Google's two lines empty: a note, never replaced. */
exports.DESCRIPTION_SHORT = 70;
/** Shorter than this, a description written for the owner says too little to pin (a product with only its name). */
const FILL_MIN = 50;
const STALE_MS = 90 * 86_400_000;
const PROBLEM_ORDER = ["startingTitle", "startingDescription", "noDescription", "noPhoto", "photoAlt", "sameTitle", "longTitle", "longDescription", "shortDescription", "hidden", "stale"];
/** The words the Search check shows for each problem, one shop's page at a time. */
exports.PROBLEM_WORDS = {
    startingTitle: { one: "Google shows the title your shop started with", many: () => "your home page still has its starting title" },
    startingDescription: { one: "Google shows the description your shop started with", many: () => "your home page still has its starting description" },
    noDescription: { one: "No Google description", many: (n) => `${n} ${n === 1 ? "page has" : "pages have"} no Google description` },
    noPhoto: { one: "No photo", many: (n) => `${n} ${n === 1 ? "page has" : "pages have"} no photo` },
    photoAlt: { one: "Photos with no description", many: (n) => `${n} ${n === 1 ? "photo has" : "photos have"} no description` },
    sameTitle: { one: "Same title as another page", many: (n) => `${n} pages share a title with another` },
    longTitle: { one: "Title may be cut off in Google", many: (n) => `${n} ${n === 1 ? "title is" : "titles are"} longer than Google shows` },
    longDescription: { one: "Description may be cut off in Google", many: (n) => `${n} ${n === 1 ? "description is" : "descriptions are"} longer than Google shows` },
    shortDescription: { one: "Google description is short", many: (n) => `${n} Google ${n === 1 ? "description says" : "descriptions say"} very little` },
    hidden: { one: "Hidden from search engines", many: (n) => `${n} ${n === 1 ? "page is" : "pages are"} hidden from search engines` },
    stale: { one: "Not updated in 90 days", many: (n) => `${n} ${n === 1 ? "page hasn't" : "pages haven't"} been updated in 90 days` },
};
const titleKey = (title) => (0, searchWords_1.searchText)(title).toLocaleLowerCase();
/**
 * The words a new shop's home page starts with (Text & labels › Site & sharing, Settings › General › About your shop), for
 * every kind of shop and in both languages. `searchCheck.test.ts` checks this list
 * against the real starting words, so a new starting sentence can't be missed.
 */
exports.STARTING_HOME_WORDS = [
    "{name} — Independent Publishing House", "{name} — Independent shop", "{name} — Book online", "{name} — Maison d'édition indépendante",
    "{name} is an independent press publishing well-made books.", "{name} is an independent shop of carefully made things.",
    "{name}: see our services and book a time online.", "{name} est une maison d'édition indépendante qui publie des livres faits avec soin.",
    "An independent press publishing well-made books.", "An independent publishing house of photography and art books, photobooks and artists' books.",
];
const STARTING_TAILS = exports.STARTING_HOME_WORDS.map((words) => titleKey(words.replace("{name}", "")));
function homeWords(settings) {
    const design = settings?.design || {};
    const saved = (key) => String(design.copy?.[key] ?? design[key] ?? "");
    return { name: (0, shopIdentity_1.shopNameFromSettings)(settings), title: saved("siteDefaultTitle"), description: String(settings?.info?.description || "") || saved("siteDefaultDescription") };
}
/** Still the starting words: blank, or a starting sentence with or without the shop's name filled in. */
function isStarting(text, name) {
    const key = titleKey(text);
    if (!key)
        return true;
    const own = titleKey(name);
    return STARTING_TAILS.some((tail) => key === tail || key === titleKey(`{name}${tail}`) || key === titleKey(`{name} ${tail}`) || (own !== "" && (key === `${own} ${tail}` || key === `${own}${tail}`)));
}
function checkHome(home) {
    const problems = [];
    const add = (id, level) => problems.push({ id, level, text: exports.PROBLEM_WORDS[id].one });
    const shown = (text) => (0, searchWords_1.searchText)(text.replace(/\{name\}/g, home.name));
    if (isStarting(home.title, home.name))
        add("startingTitle", "fix");
    else if (shown(home.title).length > exports.TITLE_MAX)
        add("longTitle", "fix");
    if (isStarting(home.description, home.name))
        add("startingDescription", "fix");
    else if (shown(home.description).length > exports.DESCRIPTION_MAX)
        add("longDescription", "fix");
    else if (shown(home.description).length < exports.DESCRIPTION_SHORT)
        add("shortDescription", "note");
    return { kind: "home", id: "home", title: "Home page", slug: "", problems, fill: null };
}
/** A live product's photos with no real description, and what each would be described as. */
function photoFills(book) {
    const photos = Array.isArray(book?.photos) ? book.photos : [];
    let described = 0;
    const next = photos.map((photo) => {
        if (!photo?.url || (0, searchWords_1.describedAlt)(photo.altText))
            return photo;
        const alt = (0, searchWords_1.startingAlt)(book.title, (0, productOptions_1.photoChoice)(photo));
        if (!alt)
            return photo;
        described++;
        return { ...photo, altText: alt };
    });
    return described ? { photos: next, described } : null;
}
function checkProduct(book, siteName) {
    const meta = (0, searchWords_1.bookMetadata)(book);
    const problems = [];
    const photos = (Array.isArray(book.photos) ? book.photos : []).filter((p) => p?.url);
    const patch = {};
    const words = [];
    if ((0, searchWords_1.missingSearchWords)(book)) {
        problems.push({ id: "noDescription", level: "fix", text: exports.PROBLEM_WORDS.noDescription.one });
        const auto = (0, searchWords_1.autoBookSeo)(book, siteName).metaDescription;
        if (auto.length >= FILL_MIN) {
            patch.metaDescription = auto;
            words.push("Google description");
        }
    }
    else if ((0, searchWords_1.searchText)(book.metaDescription).length > exports.DESCRIPTION_MAX) {
        problems.push({ id: "longDescription", level: "fix", text: exports.PROBLEM_WORDS.longDescription.one });
    }
    else if ((0, searchWords_1.searchText)(book.metaDescription) && (0, searchWords_1.searchText)(book.metaDescription).length < exports.DESCRIPTION_SHORT) {
        problems.push({ id: "shortDescription", level: "note", text: exports.PROBLEM_WORDS.shortDescription.one });
    }
    if (!photos.length && !book.photoUrl)
        problems.push({ id: "noPhoto", level: "fix", text: exports.PROBLEM_WORDS.noPhoto.one });
    const undescribed = photos.filter((p) => !(0, searchWords_1.describedAlt)(p.altText)).length;
    if (undescribed) {
        problems.push({ id: "photoAlt", level: "fix", text: undescribed === 1 ? "1 photo with no description" : `${undescribed} photos with no description` });
        const filled = photoFills(book);
        if (filled) {
            patch.photos = filled.photos;
            words.push(filled.described === 1 ? "1 photo description" : `${filled.described} photo descriptions`);
        }
    }
    if (meta.title.length > exports.TITLE_MAX)
        problems.push({ id: "longTitle", level: "fix", text: exports.PROBLEM_WORDS.longTitle.one });
    if (book.seoNoindex === true)
        problems.push({ id: "hidden", level: "note", text: exports.PROBLEM_WORDS.hidden.one });
    return { kind: "product", id: String(book.id), title: (0, searchWords_1.searchText)(book.title) || "Untitled", slug: String(book.slug || ""), problems, fill: words.length ? { patch, words } : null };
}
function checkPage(page, now) {
    const problems = [];
    // Pages only (a dated blog post or a product doesn't go stale), and only when the page records when it changed.
    if (page.kind !== "post" && Date.parse(now) - Date.parse(String(page.updatedAt || "")) >= STALE_MS)
        problems.push({ id: "stale", level: "note", text: exports.PROBLEM_WORDS.stale.one });
    const own = (0, searchWords_1.searchText)(page.seoTitle) || (0, searchWords_1.searchText)(page.title);
    const description = (0, searchWords_1.searchText)(page.metaDescription);
    const patch = (0, searchWords_1.missingSeo)(page);
    const words = [];
    if (!description) {
        const bodyWords = (0, searchWords_1.searchText)((0, searchWords_1.pageBodyText)(String(page.body || "")));
        problems.push({ id: "noDescription", level: "fix", text: exports.PROBLEM_WORDS.noDescription.one });
        if (patch.metaDescription && bodyWords.length >= FILL_MIN)
            words.push("Google description");
        else
            delete patch.metaDescription;
    }
    else {
        delete patch.metaDescription;
        if (description.length > exports.DESCRIPTION_MAX)
            problems.push({ id: "longDescription", level: "fix", text: exports.PROBLEM_WORDS.longDescription.one });
        else if (description.length < exports.DESCRIPTION_SHORT)
            problems.push({ id: "shortDescription", level: "note", text: exports.PROBLEM_WORDS.shortDescription.one });
    }
    // A blank search title already shows the page's own title, so it's only written when the page's title fits.
    if (patch.seoTitle && (0, searchWords_1.searchText)(page.title).length <= exports.TITLE_MAX && words.length)
        words.unshift("Google title");
    else
        delete patch.seoTitle;
    if (own.length > exports.TITLE_MAX)
        problems.push({ id: "longTitle", level: "fix", text: exports.PROBLEM_WORDS.longTitle.one });
    return { kind: page.kind === "post" ? "post" : "page", id: String(page.id), title: (0, searchWords_1.searchText)(page.title) || "Untitled", slug: String(page.slug || ""), problems, fill: words.length ? { patch, words } : null };
}
/** A collection, service or event: Google shows its own search words, else its name and what the page says about it. */
function checkOther(o) {
    const problems = [];
    const add = (id, level) => problems.push({ id, level, text: exports.PROBLEM_WORDS[id].one });
    const own = (0, searchWords_1.searchText)(String(o.ownDescription ?? "")), about = (0, searchWords_1.searchText)((0, descriptionText_1.descriptionPlainText)(String(o.about ?? "")));
    if (!own && !about)
        add("noDescription", "fix");
    // The page's own words are cut to fit; only words written for Google can run over.
    else if (own.length > exports.DESCRIPTION_MAX)
        add("longDescription", "fix");
    // A service's own page adds its length, place and price, so a short one still fills Google's lines.
    else if ((own || about).length < exports.DESCRIPTION_SHORT && (own || o.kind !== "service"))
        add("shortDescription", "note");
    if (o.needsPhoto)
        add("noPhoto", "fix");
    const title = (0, searchWords_1.searchText)(String(o.title ?? ""));
    if (((0, searchWords_1.searchText)(String(o.ownTitle ?? "")) || title).length > exports.TITLE_MAX)
        add("longTitle", "fix");
    return { kind: o.kind, id: String(o.id), title: title || "Untitled", slug: String(o.slug || ""), problems, fill: null };
}
/** The collections, services and events anyone can open now. */
function livePlaces(places, now) {
    return {
        collections: (places.collections || []).filter((c) => c?.id && (0, searchWords_1.searchText)(c.name) && c.hidden !== true),
        services: (places.services || []).filter((s) => s?.id && (0, searchWords_1.searchText)(s.name) && s.active !== false),
        events: (places.events || []).filter((e) => e?.id && (0, searchWords_1.searchText)(e.title) && e.status === "live" && String(e.end || e.start) > now),
    };
}
/**
 * The Search check for a shop. `servicesOnly`: a Services shop lists no products on Google (the sitemap leaves them
 * out), so only its pages are checked. `home`: the home page's own words (`homeWords(settings)`), checked first.
 */
function searchCheck(books, pages, options = {}) {
    const now = options.now || new Date().toISOString();
    const products = options.servicesOnly ? [] : (books || []).filter((b) => b && !(0, promotions_1.isGiftCardProduct)(b) && (0, liveBook_1.isLiveBook)(b, now));
    const livePages = (pages || []).filter((p) => p && p.status === "published" && p.slug && (!p.publishedOn || String(p.publishedOn) <= now.slice(0, 10)));
    const live = livePlaces(options.places || {}, now);
    const ownTitles = new Map([...live.collections.map((c) => [`collection-${c.id}`, c.seoTitle]), ...live.services.map((s) => [`service-${s.id}`, s.searchTitle]), ...livePages.map((p) => [`${p.kind === "post" ? "post" : "page"}-${p.id}`, p.seoTitle])]);
    const items = [...(options.home ? [checkHome(options.home)] : []), ...products.map((b) => checkProduct(b, options.siteName || "")), ...livePages.map((page) => checkPage(page, now)),
        ...live.collections.map((c) => checkOther({ kind: "collection", id: c.id, title: c.name, slug: c.slug, ownTitle: c.seoTitle, ownDescription: c.seoDescription, about: c.description })),
        ...live.services.map((s) => checkOther({ kind: "service", id: s.id, title: s.name, ownTitle: s.searchTitle, ownDescription: s.searchDescription, about: s.description })),
        ...live.events.map((e) => checkOther({ kind: "event", id: e.id, title: e.title, about: e.description, needsPhoto: !e.photo })),
    ];
    // Two pages Google can list with the same title: each gets a note (a hidden product doesn't compete).
    const byTitle = new Map();
    for (const item of items) {
        if (item.problems.some((p) => p.id === "hidden"))
            continue;
        if (item.kind === "home")
            continue;
        const book = item.kind === "product" ? products.find((b) => String(b.id) === item.id) : null;
        // The same event on two dates keeps its name on purpose.
        if (item.kind === "event")
            continue;
        const key = titleKey(book ? (0, searchWords_1.bookMetadata)(book).title : (0, searchWords_1.searchText)(String(ownTitles.get(`${item.kind}-${item.id}`) ?? "")) || item.title);
        if (!key)
            continue;
        byTitle.set(key, [...(byTitle.get(key) || []), item]);
    }
    for (const group of byTitle.values()) {
        if (group.length > 1)
            for (const item of group)
                item.problems.push({ id: "sameTitle", level: "fix", text: exports.PROBLEM_WORDS.sameTitle.one });
    }
    for (const item of items)
        item.problems.sort((a, b) => PROBLEM_ORDER.indexOf(a.id) - PROBLEM_ORDER.indexOf(b.id));
    const counts = Object.fromEntries(PROBLEM_ORDER.map((id) => [id, 0]));
    for (const item of items) {
        for (const problem of item.problems) {
            if (problem.id !== "photoAlt")
                counts[problem.id]++;
        }
    }
    counts.photoAlt = products.reduce((n, b) => n + (Array.isArray(b.photos) ? b.photos : []).filter((p) => p?.url && !(0, searchWords_1.describedAlt)(p.altText)).length, 0);
    const needsFix = (item) => item.problems.some((p) => p.level === "fix");
    const shown = items.filter((item) => item.problems.length)
        .sort((a, b) => Number(b.kind === "home" && needsFix(b)) - Number(a.kind === "home" && needsFix(a)) || Number(needsFix(b)) - Number(needsFix(a)) || Number(!!b.fill) - Number(!!a.fill) || a.title.localeCompare(b.title));
    return {
        checked: items.length,
        ready: items.filter((item) => !needsFix(item)).length,
        items: shown,
        counts,
        fillable: items.filter((item) => item.fill).length,
    };
}
function fillWrites(check, books, pages) {
    return check.items.filter((item) => item.fill).map((item) => {
        const source = item.kind === "product" ? books.find((b) => String(b.id) === item.id) : pages.find((p) => String(p.id) === item.id);
        const patch = item.fill.patch;
        const before = Object.fromEntries(Object.keys(patch).map((key) => [key, source?.[key] ?? (key === "photos" ? [] : "")]));
        return { kind: item.kind, id: item.id, title: item.title, patch, before };
    });
}
/** "4 Google descriptions and 11 photo descriptions" for the confirm and done messages. */
function fillSummary(writes) {
    let descriptions = 0, titles = 0, photos = 0;
    for (const write of writes) {
        if ("metaDescription" in write.patch)
            descriptions++;
        if ("seoTitle" in write.patch)
            titles++;
        if (Array.isArray(write.patch.photos)) {
            const before = Array.isArray(write.before.photos) ? write.before.photos : [];
            photos += write.patch.photos.filter((p, i) => p?.altText && p.altText !== before[i]?.altText).length;
        }
    }
    const parts = [
        descriptions ? `${descriptions} Google ${descriptions === 1 ? "description" : "descriptions"}` : "",
        titles ? `${titles} Google ${titles === 1 ? "title" : "titles"}` : "",
        photos ? `${photos} photo ${photos === 1 ? "description" : "descriptions"}` : "",
    ].filter(Boolean);
    return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}
/** Plain words for the description of a product with nothing to fill it from. */
function needsWords(item) {
    return item.problems.some((p) => p.id === "noDescription") && !(item.fill?.patch && "metaDescription" in item.fill.patch);
}
/** The text a product's description could start from, for the tip beside it ("" when there's none). */
function descriptionStart(book) {
    return (0, searchWords_1.searchText)((0, descriptionText_1.descriptionPlainText)(book?.description));
}
