// GENERATED from src/shared/productSwatches.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Pure product swatch helpers (used by product cards, product pages, quick view, and filter chips).
// Resolves colour, finish, wood, and glaze option names to swatch colours without hardcoding UI theme colours.
Object.defineProperty(exports, "__esModule", { value: true });
exports.GROUP_DOTS = void 0;
exports.isSwatchOptionName = isSwatchOptionName;
exports.swatchColorFor = swatchColorFor;
exports.swatchOptionOf = swatchOptionOf;
exports.ownSwatch = ownSwatch;
exports.swatchFor = swatchFor;
exports.withSwatch = withSwatch;
exports.extractCardSwatches = extractCardSwatches;
const productOptions_1 = require("./productOptions");
const SWATCH_OPTION_RE = /^(colou?r|finish|wood|glaze|shade|tone|material|pattern|print|fabric|leather)$/i;
const SWATCH_HEX = {
    black: "#181818",
    charcoal: "#323437",
    "kiln charcoal": "#2c2b29",
    espresso: "#261d17",
    obsidian: "#141413",
    white: "#f7f6f2",
    cream: "#f3efe2",
    ivory: "#f5f1e6",
    oat: "#e5dccb",
    "speckled oat": "#dfd5c3",
    linen: "#e8e1d3",
    sand: "#d8c8b0",
    "warm sand": "#d2bfa3",
    stone: "#b9b4aa",
    grey: "#989a9c",
    gray: "#989a9c",
    slate: "#5c6773",
    silver: "#c4c7cc",
    gold: "#d4af37",
    brass: "#b59449",
    oatmeal: "#ded4c2",
    rust: "#a8442a",
    terracotta: "#bd5238",
    kiln: "#c84c28",
    red: "#b82d27",
    crimson: "#9e2323",
    burgundy: "#6a202b",
    blush: "#e4b8b1",
    rose: "#cf8e89",
    amber: "#cf8734",
    ochre: "#c48a34",
    yellow: "#e7c34a",
    butter: "#f4d87c",
    sunny: "#f0c84b",
    sage: "#87977f",
    moss: "#5c6d4e",
    olive: "#666b3a",
    forest: "#2f4a37",
    mint: "#98c4aa",
    cobalt: "#183dce",
    blue: "#2f5aa8",
    navy: "#1c2a44",
    indigo: "#2f3c6e",
    sky: "#8db7d8",
    oak: "#c49a6c",
    "white oak": "#d2b185",
    ash: "#c8bca6",
    "smoked ash": "#6a5f53",
    walnut: "#5c4033",
    "american walnut": "#4e3629",
    cherry: "#8a422b",
    brown: "#6e4c36",
    plum: "#5d3754",
    lavender: "#b2a4c7",
};
/** The dot of each colour group in the shop's filters (features/site/colourGroups.ts); "multi" is drawn from the others. */
exports.GROUP_DOTS = {
    black: "#17181a", white: "#ffffff", grey: "#9a9a98", beige: "#d9c6a5", brown: "#6b4630", red: "#c22236", pink: "#e79ab0", orange: "#d8662c",
    yellow: "#e8c944", green: "#4c7a3f", blue: "#2b5798", purple: "#74508f", gold: "#d4af37", silver: "#c4c7cc",
};
/** True when the option name represents a visual colour, finish, wood, or glaze choice. */
function isSwatchOptionName(name) {
    return SWATCH_OPTION_RE.test(String(name ?? "").trim());
}
/**
 * Resolves a colour/finish/wood label (or explicit `#hex`) into a CSS hex colour, or `null` when unknown.
 */
function swatchColorFor(value) {
    const raw = String(value ?? "").trim();
    if (!raw)
        return null;
    if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw))
        return raw.toLowerCase();
    const key = raw.toLowerCase().replace(/\s+/g, " ");
    if (SWATCH_HEX[key])
        return SWATCH_HEX[key];
    // Check trailing word (e.g. "Warm Walnut" -> "walnut", "Cobalt Blue" -> "cobalt"/"blue")
    const words = key.split(" ");
    for (let i = words.length - 1; i >= 0; i--) {
        if (SWATCH_HEX[words[i]])
            return SWATCH_HEX[words[i]];
    }
    return null;
}
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const okImage = (url) => typeof url === "string" && (/^https:\/\/\S+$/i.test(url) || /^data:image\//i.test(url));
/** The first option shown as dots: Colour, Finish, Wood, Pattern and the like. */
function swatchOptionOf(product) {
    return (0, productOptions_1.productOptions)(product).find((o) => isSwatchOptionName(o.name)) || null;
}
/**
 * The dot the owner picked for a value (product.swatches[option][value]: a colour or a fabric photo), or null.
 * A fabric photo wins over a colour when both are saved.
 */
function ownSwatch(product, optionName, value) {
    const own = product?.swatches?.[optionName]?.[value];
    if (!own || typeof own !== "object")
        return null;
    if (okImage(own.image))
        return { image: own.image };
    if (typeof own.color === "string" && HEX.test(own.color))
        return { color: own.color.toLowerCase() };
    return null;
}
/** The dot for a value: the owner's own pick, else a colour guessed from its name ("Rust"), else null. */
function swatchFor(product, optionName, value) {
    const own = ownSwatch(product, optionName, value);
    if (own)
        return own;
    const guessed = swatchColorFor(value);
    return guessed ? { color: guessed } : null;
}
/** Saves (or with null clears) one value's dot, leaving the rest of product.swatches as it was. */
function withSwatch(swatches, optionName, value, swatch) {
    const all = swatches && typeof swatches === "object" ? { ...swatches } : {};
    const forOption = { ...(all[optionName] || {}) };
    if (swatch && (swatch.image || swatch.color))
        forOption[value] = swatch.image ? { image: swatch.image } : { color: swatch.color };
    else
        delete forOption[value];
    if (Object.keys(forOption).length)
        all[optionName] = forOption;
    else
        delete all[optionName];
    return all;
}
/**
 * Extracts up to `max` visual swatches from a product's first swatchable option that has >= 2 resolvable colours.
 */
function extractCardSwatches(product, max = 5) {
    const options = (0, productOptions_1.productOptions)(product);
    for (const option of options) {
        if (!isSwatchOptionName(option.name))
            continue;
        const resolved = [];
        for (const val of option.values) {
            const dot = swatchFor(product, option.name, val);
            if (dot)
                resolved.push({ label: val, ...dot });
        }
        if (resolved.length >= 2) {
            return {
                optionName: option.name,
                values: resolved.slice(0, max),
                overflow: Math.max(0, resolved.length - max),
            };
        }
    }
    return null;
}
