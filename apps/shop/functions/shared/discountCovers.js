// GENERATED from src/shared/discountCovers.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// One copy for the shop and the server (functions/shared/discountCovers.js is generated from this file): which products a
// discount covers. "products" covers the ticked products, "categories" the products in a ticked category (the names are
// already widened by expandDiscountCategories), "tags" the products carrying one of the ticked tags (products round two,
// step 11, 3 December 2026; tags are private words, matched without caring about case or spaces), anything else every
// product. Pure.
Object.defineProperty(exports, "__esModule", { value: true });
exports.coversByTag = exports.tagKey = void 0;
exports.discountCovers = discountCovers;
/** A tag as it is compared: trimmed, lower case. */
const tagKey = (tag) => String(tag ?? "").trim().toLowerCase();
exports.tagKey = tagKey;
/** The discount picks its products by tag. */
const coversByTag = (discount) => discount?.appliesTo === "tags";
exports.coversByTag = coversByTag;
/** True when the discount's saving reaches product `id` (its catalog record `book`, if known). */
function discountCovers(discount, id, book) {
    const appliesTo = discount?.appliesTo;
    if (appliesTo === "products")
        return (discount.selectedProducts || []).includes(id);
    if (appliesTo === "categories") {
        const selected = discount.selectedCategories || [];
        return (Array.isArray(book?.categories) ? book.categories : []).some((c) => selected.includes(c));
    }
    if (appliesTo === "tags") {
        const wanted = new Set((Array.isArray(discount.selectedTags) ? discount.selectedTags : []).map(exports.tagKey).filter(Boolean));
        return (Array.isArray(book?.tags) ? book.tags : []).some((t) => wanted.has((0, exports.tagKey)(t)));
    }
    return true;
}
