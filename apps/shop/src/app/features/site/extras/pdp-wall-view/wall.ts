// "See it on your wall": the rules, shared by the product page and the product editor (30 December 2026).
// A product carries `wallView`: which part of one of its photos is the picture itself (`crop`, 0 to 1 of the photo), the
// photo's own shape (`ratio`, width ÷ height) and how big it is in centimetres, once for the product or once per choice.
// Shoppers meet it only when all of that is there, so a half-filled setting never draws a print at a made-up size.
import { productOptions, usesOptionPicker } from "../../../../../shared/productOptions";

export type Crop = { x: number; y: number; w: number; h: number };
/** `key` is the choice it belongs to: an option's value ("Large"), an edition's id, or "" for the whole product. */
export type WallSize = { key: string; w: number; h: number };
export type WallView = { on: boolean; photo: string; ratio: number; crop: Crop; option?: string; sizes: WallSize[] };

export const WHOLE: Crop = { x: 0, y: 0, w: 1, h: 1 };
/** Biggest side kept, in centimetres: a mural is fine, a slip of the keyboard isn't. */
export const MAX_SIDE = 1000;
const IN = 2.54;

const fraction = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null);
export function cleanCrop(raw: any): Crop | null {
  const [x, y, w, h] = [raw?.x, raw?.y, raw?.w, raw?.h].map(fraction);
  if (x === null || y === null || w === null || h === null || w < 0.05 || h < 0.05 || x + w > 1.0001 || y + h > 1.0001) return null;
  return { x, y, w, h };
}
const side = (v: unknown): number => { const n = Number(v); return Number.isFinite(n) && n > 0 && n <= MAX_SIDE ? Math.round(n * 100) / 100 : 0; };

/** What a product saved, tidied, or null when it can't be drawn (off, no photo, no size). */
export function wallViewOf(product: any): WallView | null {
  const raw = product?.wallView;
  if (!raw || raw.on !== true) return null;
  const crop = cleanCrop(raw.crop), ratio = Number(raw.ratio);
  const photo = (Array.isArray(product.photos) ? product.photos : []).find((p: any) => p?.url && p.url === raw.photo);
  if (!crop || !photo || !(ratio > 0.1 && ratio < 10)) return null;
  const sizes = (Array.isArray(raw.sizes) ? raw.sizes : []).map((s: any) => ({ key: String(s?.key ?? ""), w: side(s?.w), h: side(s?.h) })).filter((s: WallSize) => s.w && s.h);
  if (!sizes.length) return null;
  const option = sizeOption(product, raw.option);
  return { on: true, photo: photo.url, ratio, crop, sizes, ...(option ? { option } : {}) };
}

/** Values that need a size of their own: the size option's, the editions, or the one product. */
export function sizeRows(product: any, chosen?: unknown): { key: string; name: string }[] {
  if (usesOptionPicker(product)) {
    const option = productOptions(product).find((o) => o.name === sizeOption(product, chosen));
    return option ? option.values.map((v) => ({ key: v, name: v })) : [{ key: "", name: "" }];
  }
  const variants = (Array.isArray(product?.variants) ? product.variants : []).filter((v: any) => v?.id && v.notMade !== true);
  return variants.length ? variants.map((v: any) => ({ key: String(v.id), name: String(v.name || "") })) : [{ key: "", name: "" }];
}

const SIZE_NAME = /(size|dimension|format|taille|größe|grosse|tama[nñ]o|medida)/i;
/** Which of the product's options changes how big it is: the owner's pick, else one whose words are sizes or that is called Size. "" = none does. */
export function sizeOption(product: any, chosen?: unknown): string {
  if (!usesOptionPicker(product)) return "";
  const options = productOptions(product);
  if (typeof chosen === "string" && (chosen === "" || options.some((o) => o.name === chosen))) return chosen;
  return (options.find((o) => o.values.some((v) => readSize(v))) || options.find((o) => SIZE_NAME.test(o.name)))?.name || "";
}

/** The size of what the shopper has picked. Nothing picked yet shows the first; a choice with no size shows none. */
export function wallSize(view: WallView, picks: Record<string, string>, variant: any): WallSize | null {
  const key = view.option ? picks[view.option] : view.sizes.some((s) => s.key === "") ? "" : variant?.id;
  if (key === undefined || key === null) return view.sizes[0];
  return view.sizes.find((s) => s.key === String(key)) || null;
}

const PAPER: Record<string, [number, number]> = { A0: [84.1, 118.9], A1: [59.4, 84.1], A2: [42, 59.4], A3: [29.7, 42], A4: [21, 29.7], A5: [14.8, 21], A6: [10.5, 14.8], LETTER: [21.59, 27.94], TABLOID: [27.94, 43.18] };
const number = (s: string) => {
  const m = /^(\d+(?:[.,]\d+)?)?\s*(¼|½|¾|\d+\/\d+)?$/.exec(s.trim());
  if (!m || (!m[1] && !m[2])) return NaN;
  const part = m[2] ? ({ "¼": 0.25, "½": 0.5, "¾": 0.75 } as Record<string, number>)[m[2]] ?? Number(m[2].split("/")[0]) / Number(m[2].split("/")[1]) : 0;
  return Number((m[1] || "0").replace(",", ".")) + part;
};
/** "50 × 70 cm", `18x24"` or "A3" as centimetres. No unit counts as the shop's own. */
export function readSize(words: unknown, unit: "cm" | "in" = "cm"): { w: number; h: number } | null {
  const text = String(words || "");
  const n = String.raw`(\d+(?:[.,]\d+)?(?:\s*(?:¼|½|¾|\d+/\d+))?)`, u = String.raw`\s*(cm|mm|in(?:ch(?:es)?)?\b|["”″])?`;
  const m = new RegExp(`${n}${u}\\s*(?:x|×|by|sur)\\s*${n}${u}`, "i").exec(text);
  if (m) {
    const said = (m[4] || m[2] || unit).toLowerCase(), times = said === "mm" ? 0.1 : said === "cm" ? 1 : IN;
    const w = side(number(m[1]) * times), h = side(number(m[3]) * times);
    return w && h ? { w, h } : null;
  }
  const paper = /\b(A[0-6]|letter|tabloid)\b/i.exec(text);
  const p = paper && PAPER[paper[1].toUpperCase()];
  return p ? { w: p[0], h: p[1] } : null;
}

/** A size read from words, turned the way the picture itself lies ("30 × 40" beside a wide print is 40 wide). */
export function asItLies(size: { w: number; h: number }, crop: Crop, ratio: number) {
  const wide = crop.w * ratio > crop.h * 1.02, tall = crop.w * ratio < crop.h * 0.98;
  return (wide && size.h > size.w) || (tall && size.w > size.h) ? { w: size.h, h: size.w } : size;
}

/** Sizes to start from: what was saved, else what the choice's own words say. Rows that say nothing start empty. */
export function startSizes(product: any, crop: Crop, ratio: number, unit: "cm" | "in", chosen?: unknown): (WallSize & { name: string })[] {
  const saved: any[] = Array.isArray(product?.wallView?.sizes) ? product.wallView.sizes : [];
  return sizeRows(product, chosen).map(({ key, name }) => {
    const was = saved.find((s) => String(s?.key ?? "") === key);
    if (was) return { key, name, w: side(was.w), h: side(was.h) };
    const read = readSize(name || product?.dimensions, unit);
    const lies = read ? asItLies(read, crop, ratio) : { w: 0, h: 0 };
    return { key, name, ...lies };
  });
}

/** What is saved with the product: only sizes that are filled in, for the choices it has today. Untouched while off. */
export function wallToSave<T extends object>(product: T, unit: "cm" | "in"): T {
  const raw = (product as any)?.wallView;
  if (!raw || raw.on !== true) return product;
  const crop = cleanCrop(raw.crop) || WHOLE, ratio = Number(raw.ratio) || 1;
  const sizes = startSizes(product, crop, ratio, unit, raw.option).filter((s) => s.w && s.h).map(({ key, w, h }) => ({ key, w, h }));
  return { ...product, wallView: { ...raw, crop, sizes } };
}

/** What is still missing before shoppers see it, or "" when it shows. */
export const wallGap = (product: any, unit: "cm" | "in"): "" | "photo" | "size" => {
  const raw = product?.wallView, next: any = wallToSave(product, unit);
  if (!(product?.photos || []).some((p: any) => p?.url && p.url === raw?.photo) || !(Number(raw?.ratio) > 0)) return "photo";
  return wallViewOf(next) ? "" : "size";
};

// ── Words ───────────────────────────────────────────────────────────────────
export const inUnit = (cm: number, unit: "cm" | "in") => Math.round((unit === "in" ? cm / IN : cm) * 10) / 10;
export const fromUnit = (n: number, unit: "cm" | "in") => side(unit === "in" ? n * IN : n);
export const lengthText = (cm: number, unit: "cm" | "in", whole = false) => `${whole ? Math.round(inUnit(cm, unit)) : inUnit(cm, unit)} ${unit}`;
export const sizeText = (s: { w: number; h: number }, unit: "cm" | "in") => `${inUnit(s.w, unit)} × ${inUnit(s.h, unit)} ${unit}`;

// ── The frame drawn round it ────────────────────────────────────────────────
export type Frame = "" | "oak" | "black" | "white" | "walnut" | "gold" | "silver";
const FRAME_NAME = /(fram|cadre|encadr|rahmen|marco|enmarc)/i;
const FRAME_WORDS: [Frame, RegExp][] = [
  ["black", /(black|noir|schwarz|negro|ebony)/i], ["white", /(white|blanc|weiß|weiss)/i], ["walnut", /(walnut|dark|noyer|nussbaum|nogal|mahogany)/i],
  ["gold", /(gold|brass|dor[ée]|\bor\b|messing|dorado|\boro\b)/i], ["silver", /(silver|metal|alumin|argent|silber|plata)/i],
];
const NO_FRAME = /(^\s*(no|none|without|sans|ohne|sin)\b|unframed|print only|non encadr|ungerahmt|just the)/i;
/** The frame that goes with the shopper's picks: only a choice about frames, or one that says "framed", draws one. */
export function frameOf(picks: Record<string, string>, editionName = ""): Frame {
  const entry = Object.entries(picks).find(([name]) => FRAME_NAME.test(name)) || Object.entries(picks).find(([, v]) => FRAME_NAME.test(v));
  const words = entry ? entry[1] : FRAME_NAME.test(editionName) ? editionName : "";
  if (!words || NO_FRAME.test(words)) return "";
  return FRAME_WORDS.find(([, re]) => re.test(words))?.[0] || "oak";
}
/** How wide the frame is, in centimetres. */
export const FRAME_WIDTH = 2.4;

// ── Where it hangs ──────────────────────────────────────────────────────────
export type RoomId = "sofa" | "desk" | "bed" | "hall";
/** Middle of the picture (x, height) and how tall the furniture under it is, in centimetres from the floor. */
export const ROOM_SPOT: Record<RoomId, { x: number; y: number; top: number }> = {
  sofa: { x: 0, y: 146, top: 82 }, desk: { x: -8, y: 152, top: 111 }, bed: { x: 0, y: 158, top: 106 }, hall: { x: 36, y: 142, top: 60 },
};
/** Under the skirting board, so the floor shows. */
export const FLOOR = 36;
/**
 * Where a w × h picture hangs in a room and how many centimetres of wall to show, so a big one never sits behind the sofa or
 * leaves the picture. `shape` is the box it is drawn in (width ÷ height).
 */
export function hang(room: RoomId, w: number, h: number, shape: number, least = 252): { x: number; y: number; span: number } {
  const spot = ROOM_SPOT[room], half = h / 2 + FRAME_WIDTH;
  const y = Math.max(spot.y, spot.top + 10 + half);
  const tall = y + half + 26 + FLOOR, wide = (Math.abs(spot.x) * 2 + w + FRAME_WIDTH * 2 + 44) / Math.max(0.2, shape);
  return { x: spot.x, y, span: Math.max(least, tall, wide) };
}

// ── The shopper's own photo ─────────────────────────────────────────────────
/** Heights we know without asking, in centimetres. A sheet of paper is Letter in Canada and the US, A4 elsewhere. */
export const DOOR = 203;
export const sheetOf = (country: string) => (country === "CA" || country === "US" ? 27.94 : 29.7);
/** Photo pixels to one centimetre, from two marks on something of a known height; 0 when they are too close to trust. */
export function pixelsPerCm(top: { x: number; y: number }, bottom: { x: number; y: number }, cm: number): number {
  const px = Math.hypot(top.x - bottom.x, top.y - bottom.y);
  return cm > 0 && px >= 12 ? px / cm : 0;
}
/** Keeps at least the middle of the picture inside the photo. */
export const keepIn = (at: { x: number; y: number }, width: number, height: number) => ({ x: Math.min(width, Math.max(0, at.x)), y: Math.min(height, Math.max(0, at.y)) });
