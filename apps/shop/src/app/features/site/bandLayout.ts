// "Colour bands" (29 December 2026): the page is a stack of full-width bands, each in one colour, a very large word behind the
// products that stand at its foot. The Products part (`gridStyle: "band"`), the shop page (`shopPageLayout: "band"`), a product's
// page (`pdpLayout: "band"`), the bag (`cartDrawerDesign: "band"`), the checkout (`checkoutLook: "band"`) and the header's dots all
// ask this module which colour belongs to which product, so a category keeps its colour from the first screen to the last.
import type { CSSProperties } from "react";
import { contrastRatio, parseColor, readableOn } from "./colorSchemes";
import { pageScheme } from "./pageLook";
import { resolveSurfaceDesign } from "./surfaceDesign";
import { slugify } from "./storeMenu";
import { letterWidth, longestWord } from "./wallLayout";

type RGB = [number, number, number];
const clean = (value: unknown) => String(value ?? "").replace(/[;{}<>]/g, "").trim();
const hex = (rgb: RGB) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

function toHsl([r, g, b]: RGB): RGB {
  const [x, y, z] = [r / 255, g / 255, b / 255], most = Math.max(x, y, z), least = Math.min(x, y, z), light = (most + least) / 2, d = most - least;
  if (!d) return [0, 0, light];
  const hue = most === x ? (y - z) / d + (y < z ? 6 : 0) : most === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [hue * 60, d / (1 - Math.abs(2 * light - 1)), light];
}
function fromHsl([h, s, l]: RGB): RGB {
  const a = s * Math.min(l, 1 - l), at = (n: number) => { const k = (n + ((h % 360) + 360) / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return [at(0), at(8), at(4)];
}

/** The four colours the bands take in turn. Without the owner's own they are soft ones a quarter turn apart, from the shop's accent. */
export function bandColours(design: any): string[] {
  const d = design || {}, accent = parseColor(d.primaryColor), hue = accent ? toHsl(accent)[0] : 24;
  return [d.bandColor1, d.bandColor2, d.bandColor3, d.bandColor4].map((own, i) => clean(own) || hex(fromHsl([hue + i * 90, 0.72, 0.8])));
}

/** The large word: the band's own colour, a step deeper (a step lighter on a dark band), so it stands back behind the products. */
export function bandWord(colour: string): string {
  const rgb = parseColor(colour);
  if (!rgb) return "color-mix(in srgb, currentColor 22%, transparent)";
  const [h, s, l] = toHsl(rgb);
  return hex(fromHsl([h, s, l > 0.3 ? l - 0.14 : l + 0.1]));
}

/** Words on a band: the shop's own text colour while it reads there, else the darker or lighter of black and white. */
export function bandInk(colour: string, design: any): string {
  const own = clean(design?.textColor);
  return own && (contrastRatio(own, colour) ?? 0) >= 4.5 ? own : readableOn(colour);
}

export const bandVars = (colour: string, design: any, word?: unknown): CSSProperties =>
  ({ "--band": colour, "--band-word": clean(word) || bandWord(colour), "--band-ink": bandInk(colour, design) } as CSSProperties);

const nameOf = (c: any): string => String((typeof c === "string" ? c : c?.name) ?? "").trim();
/** The categories that have a colour of their own: the top ones, in the shop's order. */
export const bandCategories = (design: any): any[] => ((design?.categories || []) as any[]).filter((c) => nameOf(c) && nameOf(c) !== "ALL" && !(c as any)?.parentId);

/** Which of the four colours a category has. One inside another has its parent's. */
export function categoryBand(design: any, category: any): number {
  const all = (design?.categories || []) as any[], name = nameOf(category).toLowerCase();
  const found = all.find((c) => nameOf(c).toLowerCase() === name);
  const top = found?.parentId ? all.find((c) => c?.id === found.parentId) ?? found : found;
  return bandCategories(design).indexOf(top) % 4;
}

const spread = (text: string) => Array.from(text).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);

/** A product's colour: its category's, or one that always stays the same for it while the shop has fewer than two categories. */
export function productBand(design: any, product: any): number {
  if (product?.wrapped === true) return Number(product.band) % 4 || 0;
  if (bandCategories(design).length > 1) {
    for (const name of product?.categories || (product?.category ? [product.category] : [])) { const n = categoryBand(design, name); if (n >= 0) return n; }
  }
  return spread(String(product?.id || product?.title || "")) % 4;
}
export const productColour = (design: any, product: any): string => bandColours(design)[productBand(design, product)];

/** A part in the shop's own accent colour, with the words picked for it. */
export function accentPanel(design: any, own?: unknown): CSSProperties {
  const accent = clean(design?.primaryColor) || "#1a1a1a", colour = clean(own) || accent, on = clean(design?.buttonTextColor);
  return { ...bandVars(colour, design), ...(colour === accent && on ? { "--band-ink": on } : {}) } as CSSProperties;
}

/** The checkout's own panel of colour (Checkout design): the owner's, else the colour of the first product in the bag, else the accent. */
export const checkoutPanel = (design: any, first: any): CSSProperties =>
  design?.checkoutLook === "line" ? bandVars(clean(design?.checkoutSlipBg) || clean(design?.surfaceColor) || clean(design?.backgroundColor) || "#ffffff", design) : design?.checkoutLook === "band" || design?.checkoutLook === "halves" ? bandVars(clean(design?.checkoutSlipBg) || productColour(design, first), design) : accentPanel(design, design?.checkoutSlipBg);

/** The colour a whole page has (its header too): a product's page in the Colour bands design, a category's on the Colour bands shop page. */
export function pageColour(design: any, look: any, path: string, books: any[]): string {
  const [, kind, slug] = /\/(collections|books|products)\/([^/?#]+)/.exec(path) || [];
  // "The header takes each page's colour": the ones picked for sign-in, tracking, the saved list, the missing page (pageLook.ts).
  if (!kind) return look?.headerPageColour === true ? pageScheme(resolveSurfaceDesign(design, path))?.background || "" : "";
  if (!slug || slug === "all") return "";
  if (kind !== "collections") {
    if (look?.pdpLayout !== "band" || look?.productContentPosition === "below") return "";
    const product = (books || []).find((b) => b?.slug === slug || b?.id === slug || slugify(String(b?.title || "")) === slug);
    return product ? productColour(design, product) : "";
  }
  if (look?.shopPageLayout !== "band") return "";
  const category = ((design?.categories || []) as any[]).find((c) => slugify(nameOf(c)) === slug);
  return category ? bandColours(design)[categoryBand(design, category)] || "" : "";
}

/** The header's dots: one for each top category a menu may show, eight at most. */
export const headerDots = (design: any): { name: string; colour: string; path: string }[] => {
  const colours = bandColours(design);
  return bandCategories(design).filter((c) => c?.showInNav !== false).slice(0, 8).map((c) => ({ name: nameOf(c), colour: colours[categoryBand(design, c)], path: `/collections/${slugify(nameOf(c))}` }));
};

/** How tall each product stands beside the others: one large and the rest smaller, or all the same. */
export const standSizes = (count: number, mixed: boolean): number[] =>
  !mixed || count < 2 ? Array(Math.max(0, count)).fill(1) : count === 2 ? [1, 0.62] : Array.from({ length: count }, (_, i) => [0.58, 1, 0.8, 0.66][i % 4]);

/** The shop page's title on bands: as large as the owner asks and never wider than the page, whatever the category is called. */
export const bandHeading = (design: any, title: unknown): CSSProperties =>
  ({ "--band-head": `${Number(design?.catalogHeadingSize) || 200}px`, "--band-head-phone": `${Number(design?.catalogHeadingSizeMobile) || 104}px`, "--band-letters": Math.max(6.5, longestWord(title)), "--band-letter": letterWidth(design?.headingFont) === 0.5 ? 0.42 : 0.58 } as CSSProperties);
