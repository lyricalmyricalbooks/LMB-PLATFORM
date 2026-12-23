// GENERATED from src/shared/aiWords.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AI_WORDS_FIELDS = void 0;
exports.wordsMark = wordsMark;
exports.withAiWords = withAiWords;
exports.aiWrote = aiWrote;
exports.AI_WORDS_FIELDS = ["title", "description", "metaDescription"];
/** A short mark of some words; spacing doesn't count. "" for no words. */
function wordsMark(words) {
    const text = String(words ?? "").replace(/\s+/g, " ").trim();
    if (!text)
        return "";
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++)
        hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return `${text.length.toString(36)}.${hash.toString(36)}`;
}
/** The product's marks with these AI-written words added (`book.aiWords`). */
function withAiWords(marks, written) {
    const next = { ...(marks && typeof marks === "object" ? marks : {}) };
    for (const field of exports.AI_WORDS_FIELDS) {
        const mark = field in written ? wordsMark(written[field]) : "";
        if (mark)
            next[field] = mark;
    }
    return next;
}
/** True while the product still shows the AI's own words there. */
function aiWrote(book, field) {
    const mark = book?.aiWords?.[field];
    return typeof mark === "string" && mark !== "" && mark === wordsMark(book[field]);
}
