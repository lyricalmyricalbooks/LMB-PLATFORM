// GENERATED from src/shared/findProduct.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findProduct = findProduct;
const titleSlug = (title = "") => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
function findProduct(books, slug, preview = false) {
    if (!slug)
        return undefined;
    const visible = books.filter(b => preview || ((!b.status || b.status === "published")));
    const byId = visible.find(b => b.id === slug);
    if (byId)
        return byId;
    const exact = visible.filter(b => b.slug === slug);
    if (exact.length)
        return exact.length === 1 ? exact[0] : undefined;
    const byTitle = visible.filter(b => titleSlug(b.title) === slug);
    return byTitle.length === 1 ? byTitle[0] : undefined;
}
