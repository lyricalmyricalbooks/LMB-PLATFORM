// GENERATED from src/shared/productKinds.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Product kinds (products round two, step 1, 3 December 2026; plan https://claude.ai/artifact/RY6a8Hz6V1qy5XpqrEQU8d).
// Every product can carry a kind from Shopify's Standard Product Taxonomy, the same list Shopify shops use, which
// Shopify publishes under the MIT licence. The list itself (64,000 kinds) is a file the admin loads when it needs it
// (public/product-kinds/kinds.en.json, made by scripts/build-product-kinds.mjs); this file is the pure part: the
// starting kind for each of our product types, the search behind the picker, and the suggestion from a product's name.
//
// Saved on a product as `standardKind: { id, path, auto? }`. `path` is the full name ("Apparel & Accessories > Clothing >
// Clothing Tops > T-Shirts") so the website and Google never need the big list. `auto` marks a kind the editor chose
// itself; it follows the product's type and name until the owner picks one, and is never changed after that.
//
// Our product types (productTypes.ts) stay: they still set shipping, wording, facts and tax. The kind sits beside them,
// like Shopify's category beside its own "Type" label.
Object.defineProperty(exports, "__esModule", { value: true });
exports.kindLeaf = exports.GROUP_KINDS = exports.TYPE_KINDS = exports.kindWithin = exports.kindDepth = exports.parentKind = exports.UNCATEGORIZED = exports.KINDS_VERSION = void 0;
exports.startingKind = startingKind;
exports.kindWords = kindWords;
exports.kindIndex = kindIndex;
exports.kindPath = kindPath;
exports.kindOf = kindOf;
exports.searchKinds = searchKinds;
exports.suggestKind = suggestKind;
exports.broaderKind = broaderKind;
exports.cleanStandardKind = cleanStandardKind;
/** The release of the list in public/product-kinds (scripts/build-product-kinds.mjs VERSION). */
exports.KINDS_VERSION = "2026-11";
/** Shopify's own "nothing fits" kind. */
exports.UNCATEGORIZED = { id: "na", path: "Uncategorized" };
/** A kind's parent: its id without the last part ("aa-1-13" for "aa-1-13-8"); a top kind has none. */
const parentKind = (id) => (id.includes("-") ? id.slice(0, id.lastIndexOf("-")) : null);
exports.parentKind = parentKind;
const kindDepth = (id) => id.split("-").length - 1;
exports.kindDepth = kindDepth;
/** True when `id` is `root` or sits somewhere under it. */
const kindWithin = (id, root) => id === root || id.startsWith(`${root}-`);
exports.kindWithin = kindWithin;
const K = (id, path) => ({ id, path });
const AA = "Apparel & Accessories";
const CL = `${AA} > Clothing`;
const AC = `${AA} > Clothing Accessories`;
const JW = `${AA} > Jewelry`;
const ART = "Home & Garden > Decor > Artwork";
const CRAFT = "Arts & Entertainment > Hobbies & Creative Arts > Arts & Crafts";
const MUSIC = "Media > Music & Sound Recordings";
const BEAUTY = "Health & Beauty > Personal Care";
/** The kind each product type starts on, picked by hand from the list (broad enough that the name narrows it). */
exports.TYPE_KINDS = {
    tops: K("aa-1-13", `${CL} > Clothing Tops`),
    shirts: K("aa-1-13", `${CL} > Clothing Tops`),
    knits: K("aa-1-13", `${CL} > Clothing Tops`),
    dresses: K("aa-1-4", `${CL} > Dresses`),
    trousers: K("aa-1-12", `${CL} > Pants`),
    outerwear: K("aa-1-10-2", `${CL} > Outerwear > Coats & Jackets`),
    activewear: K("aa-1-1", `${CL} > Activewear`),
    underwear: K("aa-1", CL),
    swimwear: K("aa-1-20", `${CL} > Swimwear`),
    "kids-clothing": K("aa-1-25", `${CL} > Baby & Children's Clothing`),
    "baby-clothing": K("aa-1-25", `${CL} > Baby & Children's Clothing`),
    shoes: K("aa-8", `${AA} > Shoes`),
    boots: K("aa-8-3", `${AA} > Shoes > Boots`),
    sandals: K("aa-8-6", `${AA} > Shoes > Sandals`),
    slippers: K("aa-8-7", `${AA} > Shoes > Slippers`),
    "kids-shoes": K("aa-8-11", `${AA} > Shoes > Baby & Children's Shoes`),
    bags: K("aa-5", `${AA} > Handbags, Wallets & Cases`),
    wallets: K("aa-5", `${AA} > Handbags, Wallets & Cases`),
    hats: K("aa-2-17", `${AC} > Hats`),
    scarves: K("aa-2-26", `${AC} > Scarves & Shawls`),
    belts: K("aa-2-6", `${AC} > Belts`),
    gloves: K("aa-2-13", `${AC} > Gloves & Mittens`),
    hair: K("aa-2-14", `${AC} > Hair Accessories`),
    pins: K("aa-6-4", `${JW} > Brooches & Lapel Pins`),
    rings: K("aa-6-9", `${JW} > Rings`),
    necklaces: K("aa-6-8", `${JW} > Necklaces`),
    earrings: K("aa-6-6", `${JW} > Earrings`),
    bracelets: K("aa-6-3", `${JW} > Bracelets`),
    brooches: K("aa-6-4", `${JW} > Brooches & Lapel Pins`),
    watches: K("aa-6-11", `${JW} > Watches`),
    originals: K("hg-3-4", ART),
    prints: K("hg-3-4-2", `${ART} > Posters, Prints, & Visual Artwork`),
    photography: K("hg-3-4-2", `${ART} > Posters, Prints, & Visual Artwork`),
    posters: K("hg-3-4-2", `${ART} > Posters, Prints, & Visual Artwork`),
    cards: K("ae-3-1-6", "Arts & Entertainment > Party & Celebration > Gift Giving > Greeting & Note Cards"),
    stickers: K("ae-2-1-2-8-4", `${CRAFT} > Art & Crafting Materials > Embellishments & Trims > Decorative Stickers`),
    framed: K("hg-3-4", ART),
    "printed-books": K("me-1-3", "Media > Books > Print Books"),
    ebooks: K("me-1-2", "Media > Books > E-Books"),
    zines: K("me-1-3", "Media > Books > Print Books"),
    comics: K("me-1-3", "Media > Books > Print Books"),
    magazines: K("me-2", "Media > Magazines & Newspapers"),
    notebooks: K("os-4-9-9", "Office Supplies > General Office Supplies > Paper Products > Notebooks & Notepads"),
    calendars: K("os-3-5", "Office Supplies > Filing & Organization > Calendars, Organizers & Planners"),
    stationery: K("os", "Office Supplies"),
    vinyl: K("me-3-6", `${MUSIC} > Vinyl`),
    cds: K("me-3-3", `${MUSIC} > Music CDs`),
    cassettes: K("me-3-2", `${MUSIC} > Music Cassette Tapes`),
    "digital-albums": K("me-3-1", `${MUSIC} > Digital Music Downloads`),
    films: K("me-7", "Media > Videos"),
    ceramics: K("hg-11-10", "Home & Garden > Kitchen & Dining > Tableware"),
    candles: K("hg-3-40-2", "Home & Garden > Decor > Home Fragrances > Candles"),
    "home-scents": K("hg-3-40", "Home & Garden > Decor > Home Fragrances"),
    textiles: K("hg-3", "Home & Garden > Decor"),
    decor: K("hg-3", "Home & Garden > Decor"),
    "wall-hangings": K("hg-3", "Home & Garden > Decor"),
    lighting: K("hg-13", "Home & Garden > Lighting"),
    furniture: K("fr", "Furniture"),
    kitchen: K("hg-11", "Home & Garden > Kitchen & Dining"),
    skincare: K("hb-3-2-9", `${BEAUTY} > Cosmetics > Skin Care`),
    soap: K("hb-3-2-1", `${BEAUTY} > Cosmetics > Bath & Body`),
    "hair-care": K("hb-3-10", `${BEAUTY} > Hair Care`),
    makeup: K("hb-3-2-6", `${BEAUTY} > Cosmetics > Makeup`),
    perfume: K("hb-3-2-8", `${BEAUTY} > Cosmetics > Perfumes & Colognes`),
    supplements: K("hb-1-9-6", "Health & Beauty > Health Care > Fitness & Nutrition > Vitamins & Supplements"),
    cbd: K("hb-3", BEAUTY),
    grooming: K("hb-3-14", `${BEAUTY} > Shaving & Grooming`),
    coffee: K("fb-1-3", "Food & Beverages > Beverages > Coffee"),
    tea: K("fb-1-14", "Food & Beverages > Beverages > Tea & Infusions"),
    sweets: K("fb-2-3", "Food & Beverages > Food Items > Candy & Chocolate"),
    baked: K("fb-2-1", "Food & Beverages > Food Items > Bakery"),
    preserves: K("fb-2-4", "Food & Beverages > Food Items > Condiments & Sauces"),
    spices: K("fb-2-16", "Food & Beverages > Food Items > Seasonings & Spices"),
    drinks: K("fb-1", "Food & Beverages > Beverages"),
    alcohol: K("fb-1-1", "Food & Beverages > Beverages > Alcoholic Beverages"),
    toys: K("tg-5", "Toys & Games > Toys"),
    games: K("tg-2", "Toys & Games > Games"),
    "baby-gear": K("bt", "Baby & Toddler"),
    "kids-books": K("me-1-3", "Media > Books > Print Books"),
    plants: K("hg-17", "Home & Garden > Plants"),
    seeds: K("hg-17-5", "Home & Garden > Plants > Seeds, Bulbs & Accessories"),
    pots: K("hg-12-1-16", "Home & Garden > Lawn & Garden > Gardening > Pots & Planters"),
    "garden-tools": K("hg-12-1-7", "Home & Garden > Lawn & Garden > Gardening > Gardening Tools"),
    yarn: K("ae-2-1-2-14", `${CRAFT} > Art & Crafting Materials > Textiles`),
    fabric: K("ae-2-1-2-14", `${CRAFT} > Art & Crafting Materials > Textiles`),
    patterns: K("ae-2-1-6", `${CRAFT} > Crafting Patterns & Molds`),
    beads: K("ae-2-1-2", `${CRAFT} > Art & Crafting Materials`),
    kits: K("ae-2-1-1", `${CRAFT} > Art & Craft Kits`),
    "craft-tools": K("ae-2-1-4", `${CRAFT} > Art & Crafting Tools`),
    "pet-treats": K("ap-2", "Animals & Pet Supplies > Pet Supplies"),
    "pet-toys": K("ap-2", "Animals & Pet Supplies > Pet Supplies"),
    "pet-beds": K("ap-2-9", "Animals & Pet Supplies > Pet Supplies > Pet Beds"),
    collars: K("ap-2-17", "Animals & Pet Supplies > Pet Supplies > Pet Collars & Harnesses"),
    "phone-cases": K("el-4-8-4-2", "Electronics > Communications > Telephony > Mobile & Smart Phone Accessories > Mobile Phone Cases"),
    "tech-accessories": K("el-7", "Electronics > Electronics Accessories"),
    electronics: K("el", "Electronics"),
    downloads: K("me", "Media"),
    "gift-cards": K("gc", "Gift Cards"),
    bundles: K("bu", "Bundles"),
    "made-to-order": exports.UNCATEGORIZED,
    custom: exports.UNCATEGORIZED,
};
/** The kind a group starts on, for a shop's own types and products saved before types. */
exports.GROUP_KINDS = {
    clothing: K("aa-1", CL),
    shoes: K("aa-8", `${AA} > Shoes`),
    bags: K("aa-5", `${AA} > Handbags, Wallets & Cases`),
    jewelry: K("aa-6", JW),
    art: K("hg-3-4", ART),
    books: K("me-1", "Media > Books"),
    music: K("me-3", MUSIC),
    home: K("hg", "Home & Garden"),
    beauty: K("hb", "Health & Beauty"),
    food: K("fb", "Food & Beverages"),
    kids: K("tg", "Toys & Games"),
    plants: K("hg-17", "Home & Garden > Plants"),
    craft: K("ae-2-1", CRAFT),
    pets: K("ap-2", "Animals & Pet Supplies > Pet Supplies"),
    tech: K("el", "Electronics"),
    "not-parcel": exports.UNCATEGORIZED,
};
/** The starting kind for a product from what the editor already knows: its type, else its group, else its kind. */
function startingKind(p) {
    if (p.productType === "giftCard")
        return exports.TYPE_KINDS["gift-cards"];
    if (p.typeId && exports.TYPE_KINDS[p.typeId])
        return exports.TYPE_KINDS[p.typeId];
    if (p.group && exports.GROUP_KINDS[p.group])
        return exports.GROUP_KINDS[p.group];
    if (!p.kind || p.kind === "book")
        return exports.TYPE_KINDS["printed-books"];
    if (p.kind === "ebook")
        return exports.TYPE_KINDS.ebooks;
    return exports.UNCATEGORIZED;
}
// ── Search ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const STOP = new Set(["and", "the", "for", "with", "our", "your", "set", "of", "in", "a", "an"]);
/** Everyday words for what the list calls something else. */
const SAME_AS = { tee: "tshirt", jumper: "sweater", pullover: "sweater", trouser: "pant", hoody: "hoodie", jewellery: "jewelry", colour: "color", grey: "gray", nappy: "diaper", biscuit: "cookie", sweet: "candy", trainer: "sneaker", torch: "flashlight", scarve: "scarf", knive: "knife", shelve: "shelf", leave: "leaf" };
const stem = (w) => w.length > 3 && /(ches|shes|sses|xes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;
/** Plain words of a name, lower case, hyphens joined ("T-Shirts" is "tshirt"), with a simple plural fold ("mugs" is "mug"). */
function kindWords(text) {
    return (String(text || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/(\w)-(?=\w)/g, "$1").match(/[a-z0-9]+/g) || [])
        .filter((w) => w.length > 1 && !STOP.has(w))
        .map((w) => { const s = stem(w); return SAME_AS[s] ?? s; });
}
/** Builds the search index from the loaded file once (about a tenth of a second for the whole list). */
function kindIndex(file) {
    const name = new Map();
    const pathWords = new Map();
    const rows = [];
    for (const [id, label] of file.kinds) {
        name.set(id, label);
        const leaf = kindWords(label);
        const parent = (0, exports.parentKind)(id);
        const path = new Set(parent ? pathWords.get(parent) : undefined);
        for (const w of leaf)
            path.add(w);
        pathWords.set(id, path);
        rows.push({ id, leaf, path, depth: (0, exports.kindDepth)(id) });
    }
    return { version: file.version, name, rows };
}
/** "Apparel & Accessories > Clothing > Clothing Tops > T-Shirts" for an id in the index. */
function kindPath(index, id) {
    const parts = [];
    for (let at = id; at; at = (0, exports.parentKind)(at)) {
        const n = index.name.get(at);
        if (n == null)
            return "";
        parts.unshift(n);
    }
    return parts.join(" > ");
}
function kindOf(index, id) {
    const path = kindPath(index, id);
    return path ? { id, path } : null;
}
/**
 * Kinds that match the words, best first. A kind needs at least one word in its own name; words in its parents count
 * less, a kind inside `within` (the type's starting kind) counts more, and a shallower kind wins a tie, so "mug" finds
 * "Mugs" before "Travel Mugs > Insulated…".
 */
function searchKinds(index, text, opts = {}) {
    const words = [...new Set(kindWords(text))];
    if (!words.length)
        return [];
    const want = words.join(" ");
    const out = [];
    for (const r of index.rows) {
        let leafHits = 0;
        for (const w of words)
            if (r.leaf.includes(w))
                leafHits++;
        if (!leafHits)
            continue;
        let pathHits = 0;
        for (const w of words)
            if (r.path.has(w))
                pathHits++;
        let score = leafHits * 4 + pathHits * 2 - r.depth * 0.25 - (r.leaf.length - leafHits) * 0.6;
        if (r.leaf.join(" ") === want)
            score += 6;
        if (opts.within && (0, exports.kindWithin)(r.id, opts.within))
            score += 5;
        if (r.id === "na")
            score -= 50;
        out.push({ id: r.id, path: "", score });
    }
    out.sort((a, b) => b.score - a.score || a.id.length - b.id.length);
    return out.slice(0, opts.limit ?? 8).map((m) => ({ ...m, path: kindPath(index, m.id) }));
}
/**
 * The kind to suggest for a product: the best match for its name inside its starting kind, when one is clearly about
 * the name; otherwise the starting kind itself. Always gives something, so a product is never left without a kind.
 */
function suggestKind(index, title, start) {
    const within = start.id === "na" ? null : start.id;
    const best = searchKinds(index, title, { within, limit: 1 })[0];
    if (best && within && (0, exports.kindWithin)(best.id, within) && best.id !== within)
        return { id: best.id, path: best.path, auto: true };
    if (best && !within && best.score >= 8)
        return { id: best.id, path: best.path, auto: true };
    return { ...start, auto: true };
}
/** For "None of these": the nearest broader kind of a match, or Uncategorized at the top. */
function broaderKind(index, id) {
    const parent = (0, exports.parentKind)(id);
    return (parent && kindOf(index, parent)) || exports.UNCATEGORIZED;
}
/** A saved kind, cleaned: an id and a path, `auto` only when true; anything else is no kind. */
function cleanStandardKind(v) {
    if (!v || typeof v !== "object")
        return null;
    const k = v;
    const id = typeof k.id === "string" ? k.id.trim() : "";
    const path = typeof k.path === "string" ? k.path.trim() : "";
    if (!/^[a-z]{2}(-\d+)*$/.test(id) || !path)
        return null;
    return k.auto === true ? { id, path, auto: true } : { id, path };
}
/** The last part of a kind's path, for short labels ("T-Shirts"). */
const kindLeaf = (k) => (k?.path ? k.path.split(" > ").pop() || "" : "");
exports.kindLeaf = kindLeaf;
