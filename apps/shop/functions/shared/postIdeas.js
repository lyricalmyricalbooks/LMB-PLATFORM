// GENERATED from src/shared/postIdeas.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MOST_IDEAS = void 0;
exports.saidIn = saidIn;
exports.postIdeas = postIdeas;
exports.ownIdeas = ownIdeas;
// What to write a blog post about (platform search plan, stage 3, 23 December 2026): the searches on Google that already
// bring up the shop and that none of its pages is about, questions first. Before Google is connected, what the shop itself
// sells. Rules only. Shared: the Helper's chat and its weekly look. Pure.
const searchWords_1 = require("./searchWords");
const MIN_SEEN = 10;
exports.MOST_IDEAS = 5;
const QUESTION = /^(how|what|which|when|where|why|who|can|do|does|is|are|should|best|comment|quel|quelle|pourquoi|quand)\b/;
const SMALL = new Set(["how", "what", "which", "when", "where", "why", "who", "can", "does", "the", "and", "for", "with", "are", "should", "best", "you", "your"]);
const plain = (value) => (0, searchWords_1.searchText)(String(value ?? "")).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const wordsOf = (value) => plain(value).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !SMALL.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
/** The words are already in the name of something in the shop: a page of its own answers them. */
function saidIn(words, shop) {
    const wanted = wordsOf(words);
    const titles = [...shop.books.filter((b) => b?.status === "published").map((b) => b.metaTitle || b.title), ...shop.pages.map((p) => p?.seoTitle || p?.title)].map(plain);
    return wanted.length > 0 && titles.some((t) => wanted.every((w) => t.includes(w)));
}
function postIdeas(queries, shop) {
    const name = new Set(wordsOf(String(shop.settings?.info?.name || shop.settings?.name || "")));
    const taken = [];
    const out = [];
    const asked = (queries || []).filter((q) => q.impressions >= MIN_SEEN)
        .map((q) => ({ q, words: wordsOf(q.key), question: QUESTION.test(plain(q.key)) }))
        // Someone who typed the shop's own name, or one or two words, wants the shop or a product and not something to read.
        .filter(({ q, words, question }) => words.length >= (question ? 1 : 3) && !words.some((w) => name.has(w)) && !saidIn(q.key, shop))
        .sort((a, b) => Number(b.question) - Number(a.question) || b.q.impressions - a.q.impressions);
    for (const { q, words } of asked) {
        // "how to wash linen" and "washing linen napkins how" are one post.
        if (taken.some((t) => words.filter((w) => t.has(w)).length * 2 > Math.min(t.size, words.length)))
            continue;
        taken.push(new Set(words));
        out.push({ topic: q.key.trim(), seen: q.impressions });
        if (out.length === exports.MOST_IDEAS)
            return out;
    }
    return out;
}
/** Something to start from when Google has nothing to say yet: the shop's own things, only as titles. */
function ownIdeas(shop) {
    const live = shop.books.filter((b) => b?.status === "published" && b.title).slice(0, 2);
    const [collection] = (Array.isArray(shop.settings?.collections) ? shop.settings.collections : []).filter((c) => c?.name && c.hidden !== true);
    return [
        ...(live[0] ? [{ topic: `The story behind ${live[0].title}` }] : []),
        ...(collection ? [{ topic: `How to choose from our ${collection.name}` }] : []),
        ...(live[1] ? [{ topic: `Questions people ask about ${live[1].title}` }] : []),
    ];
}
