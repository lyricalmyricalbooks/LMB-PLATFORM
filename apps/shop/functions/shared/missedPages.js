// GENERATED from src/shared/missedPages.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MISSED_ENOUGH = void 0;
exports.missedPlaces = missedPlaces;
exports.forwards = forwards;
// Addresses people asked for that lead nowhere (platform search plan, stage 3, 23 December 2026). The front door counts
// them (functions/missedPagesStore.js); here each gets the shop's nearest page, for the owner to say yes to. Shared: the weekly
// look and the Helper's chat. Pure.
const shopSells_1 = require("./shopSells");
/** Asked for once is as likely a slip of the finger. */
exports.MISSED_ENOUGH = 2;
const CLOSE = 0.5;
const SMALL = new Set(["the", "and", "for", "with", "from", "une", "les", "des"]);
const wordsOf = (value) => new Set(value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !SMALL.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)));
const slugOf = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
/** How alike two sets of words are, 0 to 1. */
function alike(a, b) {
    let both = 0;
    for (const w of a)
        if (b.has(w))
            both += 1;
    return a.size + b.size ? (2 * both) / (a.size + b.size) : 0;
}
/** Every page of the shop an old address can lead to, with the words it is known by. */
function missedPlaces(shop) {
    const base = (0, shopSells_1.productBase)(shop.settings?.sells);
    return [
        ...(shop.settings?.shopKind === "services" ? [] : shop.books.filter((b) => b?.status === "published" && (b.slug || b.id)).map((b) => ({ to: `/${base}/${encodeURIComponent(b.slug || b.id)}`, name: String(b.title || "Untitled"), words: [wordsOf(String(b.slug || "")), wordsOf(String(b.title || ""))] }))),
        ...shop.pages.filter((p) => p?.status === "published" && p.slug).map((p) => ({ to: `/page/${encodeURIComponent(p.slug)}`, name: String(p.title || "Untitled"), words: [wordsOf(String(p.slug)), wordsOf(String(p.title || ""))] })),
        ...(Array.isArray(shop.settings?.collections) ? shop.settings.collections : []).filter((c) => c?.name && c.hidden !== true).map((c) => ({ to: `/collections/${slugOf(c.slug || c.name)}`, name: String(c.name), words: [wordsOf(String(c.name))] })),
    ];
}
/** Each lost address with the page most like it, most asked for first. Two pages equally alike: the owner picks. */
function forwards(missed, shop) {
    const places = missedPlaces(shop);
    return missed.filter((m) => m.times >= exports.MISSED_ENOUGH).sort((a, b) => b.times - a.times).map((m) => {
        let last = m.path.split("/").filter(Boolean).pop() || "";
        try {
            last = decodeURIComponent(last);
        }
        catch { /* as it came */ }
        const asked = wordsOf(last);
        const scored = places.map((p) => ({ p, score: Math.max(...p.words.map((w) => alike(asked, w))) })).sort((a, b) => b.score - a.score);
        const [best, next] = scored;
        return best && best.score >= CLOSE && (!next || next.score < best.score) ? { ...m, to: best.p.to, name: best.p.name } : m;
    });
}
