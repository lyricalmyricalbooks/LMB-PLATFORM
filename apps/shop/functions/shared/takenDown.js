// GENERATED from src/shared/takenDown.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.goesOnSale = exports.TAKEN_DOWN_DOC = void 0;
exports.takenDownOf = takenDownOf;
// Products Colophon took down (30 December 2026, docs/decisions/2026-12-30-take-down-one-product.md). The control room
// writes `platform/takenDown` in the shop's own folder, `{ items: { [bookId]: { at, why } } }`, and archives the
// product. Admins read it; no browser writes it. firestore.rules refuses to publish a product listed there, and
// onBookWritten archives one that a server path published, so the admin's own check is only the friendly part.
// One rule for the shop and the server (functions/shared/takenDown.js).
exports.TAKEN_DOWN_DOC = "platform/takenDown";
/** Why and when this product was taken down, or null when it wasn't. */
function takenDownOf(bookId, data) {
    const item = bookId && data?.items && Object.prototype.hasOwnProperty.call(data.items, bookId) ? data.items[bookId] : null;
    return item ? { at: typeof item.at === "string" ? item.at : "", why: typeof item.why === "string" ? item.why : "" } : null;
}
/** Only a product going on sale is looked up: one already on sale was let through before. */
const goesOnSale = (before, after) => !!after && (after.status || "published") === "published" && !(before && (before.status || "published") === "published");
exports.goesOnSale = goesOnSale;
