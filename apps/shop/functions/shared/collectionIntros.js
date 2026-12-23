// GENERATED from src/shared/collectionIntros.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.introPicks = introPicks;
// Which collections open with nothing said about them (platform search plan, stage 3, 23 December 2026), and what the AI
// may know to write an introduction: the products inside, in their own words. Pure.
const searchCheck_1 = require("./searchCheck");
const searchWords_1 = require("./searchWords");
/** Fewer products than this say too little about what holds them together. */
const ENOUGH_INSIDE = 2;
const NAMED = 12, ABOUT = 160;
function introPicks(shop, inside, now = new Date().toISOString()) {
    if (shop.settings?.shopKind === "services")
        return [];
    const live = shop.books.filter((b) => b?.status === "published");
    return (0, searchCheck_1.livePlaces)({ collections: shop.settings?.collections }, now).collections.filter((c) => !(0, searchWords_1.searchText)(String(c.description || ""))).flatMap((c) => {
        const products = inside(c, live);
        if (products.length < ENOUGH_INSIDE)
            return [];
        return [{ id: String(c.id), name: String(c.name), products: products.slice(0, NAMED).map((b) => [(0, searchWords_1.searchText)(String(b.title || "")), (0, searchWords_1.pageBodyText)(String(b.description || "")).slice(0, ABOUT)].filter(Boolean).join(": ")).join("\n") }];
    });
}
