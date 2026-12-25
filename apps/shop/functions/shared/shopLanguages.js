// GENERATED from src/shared/shopLanguages.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_WORDS_LENGTH = exports.MAX_WEBSITE_WORDS = exports.primaryLanguage = exports.isShopLanguage = exports.LANGUAGE_LOCALES = exports.LANGUAGE_NAMES = exports.SHOP_LANGUAGES = void 0;
exports.otherLanguages = otherLanguages;
exports.cleanWebsiteWords = cleanWebsiteWords;
exports.wordsMark = wordsMark;
exports.withWebsiteWords = withWebsiteWords;
exports.inLanguage = inLanguage;
// More languages (an extra feature, Settings › General › Extra features). A shop is written in one language, English or
// French (`design.language`). With this on, shoppers can also read it in others: the built-in words of every button,
// form and message come ready (features/site/words/), and the owner writes the rest, their products, pages and headings.
//
// Where the owner's words live:
// - a product, page or post keeps its own, `translations.<lang>` ({ title, description, of }), beside the original;
// - the website's words are one short list per language, `settings/words-<lang>` { words: [{ from, to }], fields },
//   matched by the original text: a heading used twice is written once, and one the owner changes reads as unwritten.
// Pure: no Firebase, no page.
const extraFeatures_1 = require("./extraFeatures");
exports.SHOP_LANGUAGES = ["en", "fr", "es", "de"];
/** Each language in its own words, for the shopper's choice. */
exports.LANGUAGE_NAMES = { en: "English", fr: "Français", es: "Español", de: "Deutsch" };
/** What dates and prices follow in each. */
exports.LANGUAGE_LOCALES = { en: "en", fr: "fr-CA", es: "es", de: "de" };
const isShopLanguage = (value) => exports.SHOP_LANGUAGES.includes(value);
exports.isShopLanguage = isShopLanguage;
/** The language the shop itself is written in. */
const primaryLanguage = (design) => {
    const own = design?.__primaryLang ?? design?.language;
    return own === "fr" ? "fr" : "en";
};
exports.primaryLanguage = primaryLanguage;
/** The languages a shopper can choose besides the shop's own. */
function otherLanguages(settings) {
    const primary = (0, exports.primaryLanguage)(settings?.design);
    const on = (0, extraFeatures_1.extraOn)(settings, "languages") ? settings?.languages || {} : {};
    return exports.SHOP_LANGUAGES.filter((lang) => lang !== primary
        && (on[lang] === true || (settings?.design?.bilingual === true && (lang === "en" || lang === "fr"))));
}
/** How much one language's website words may hold: they travel with every visit in that language. */
exports.MAX_WEBSITE_WORDS = 1500;
exports.MAX_WORDS_LENGTH = 300_000;
const text = (value) => (typeof value === "string" ? value : "");
function cleanWebsiteWords(raw) {
    const words = [];
    const seen = new Set();
    let length = 0;
    for (const row of Array.isArray(raw?.words) ? raw.words : []) {
        const from = text(row?.from), to = text(row?.to).trim();
        if (!from.trim() || !to || seen.has(from))
            continue;
        length += from.length + to.length;
        if (words.length >= exports.MAX_WEBSITE_WORDS || length > exports.MAX_WORDS_LENGTH)
            break;
        seen.add(from);
        words.push({ from, to });
    }
    const fields = [...new Set((Array.isArray(raw?.fields) ? raw.fields : []).filter((f) => typeof f === "string" && f))].slice(0, 400);
    return { words, fields };
}
/** A short mark of the original words, to tell the owner when they changed after they were translated. */
function wordsMark(...parts) {
    let hash = 5381;
    for (const char of parts.map(text).join("\u0001"))
        hash = ((hash * 33) ^ char.codePointAt(0)) >>> 0;
    return hash.toString(36);
}
/** Never swapped: products are matched to a category by its name, whatever language the page is read in. */
const NAMES_THINGS = new Set(["categories", "collections"]);
/** A design (or menu, or list of announcements) with every text the owner translated swapped, in word settings only. */
function withWebsiteWords(value, words) {
    if (!words?.words.length || !words.fields.length)
        return value;
    const to = new Map(words.words.map((row) => [row.from, row.to]));
    const fields = new Set(words.fields);
    const walk = (at) => {
        if (Array.isArray(at)) {
            let changed = false;
            const next = at.map((item) => { const w = walk(item); if (w !== item)
                changed = true; return w; });
            return changed ? next : at;
        }
        if (!at || typeof at !== "object")
            return at;
        let next = null;
        for (const key of Object.keys(at)) {
            if (NAMES_THINGS.has(key))
                continue;
            const item = at[key];
            const w = typeof item === "string" ? (fields.has(key) ? to.get(item) ?? item : item) : walk(item);
            if (w !== item)
                (next ||= { ...at })[key] = w;
        }
        return next || at;
    };
    return walk(value);
}
/** A product, page or post in this language: each part the owner wrote, the original for the rest. */
function inLanguage(doc, lang) {
    const own = doc?.translations?.[lang];
    if (!own || typeof own !== "object")
        return doc;
    const next = { ...doc };
    for (const key of ["title", "description", "body", "excerpt"])
        if (text(own[key]).trim())
            next[key] = own[key];
    // Search words written for the original would show the wrong language in Google: the translated name and text are used.
    if (text(own.title).trim() || text(own.description).trim() || text(own.body).trim()) {
        for (const key of ["seoTitle", "seoDescription", "metaTitle", "metaDescription"])
            if (key in next)
                next[key] = text(own[key]);
    }
    return next;
}
