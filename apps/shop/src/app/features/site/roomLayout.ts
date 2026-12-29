// "Shop the picture" (29 December 2026): one wide picture at a time, everything in it for sale, and the products themselves
// standing in a room of plain colour: a wall, a floor and a line. The Shoppable photo (`layout: "scene"`), the Products part
// (`gridStyle: "line"`), the shop page (`shopPageLayout: "line"`), a product's page (`pdpLayout: "scene"`), the bag
// (`cartDrawerDesign: "line"`) and the checkout (`checkoutLook: "line"`) share it. CSS: styles/page-looks.css `.fm-scene*`, `[data-line]`.
import type { CSSProperties } from "react";
import { bandVars, productColour } from "./bandLayout";

const clean = (value: unknown) => String(value ?? "").replace(/[;{}<>]/g, "").trim();

/** The wall is the product's own colour (its category's); the floor is the owner's, or the wall a few steps deeper. */
export function roomVars(design: any, product: any, wall?: unknown): CSSProperties {
  const colour = clean(wall) || productColour(design, product), floor = clean(design?.roomFloorColor);
  return { ...bandVars(colour, design), "--floor": floor || "color-mix(in srgb, var(--band) 72%, var(--band-ink))" } as CSSProperties;
}

/** A product's height from its size ("224 x 95 x 84 cm": the last number), or null when the size doesn't say. */
export function heightOf(product: any): number | null {
  const size = String(product?.dimensions || "").toLowerCase();
  const tall = /([\d.,]+)\s*(cm|mm|m|in|ft|")\s*(?:tall|high)/.exec(size) || (/x|×/.test(size) ? /([\d.,]+)\s*(cm|mm|m|in|ft|")[^\d]*$/.exec(size) : null);
  if (!tall) return null;
  const n = Number(tall[1].replace(",", ".")), unit = { cm: 1, mm: 0.1, m: 100, in: 2.54, '"': 2.54, ft: 30.48 }[tall[2]] ?? 1;
  return Number.isFinite(n) && n > 0 ? n * unit : null;
}

/** How tall each product stands beside the others: to one scale when every one says its height ("real"), else all the same. */
export function lineSizes(products: any[], real: boolean): number[] {
  const heights = real ? products.map(heightOf) : [];
  if (!heights.length || heights.some((h) => h === null)) return products.map(() => 1);
  const most = Math.max(...(heights as number[]));
  return (heights as number[]).map((h) => Math.max(0.2, Math.round((h / most) * 100) / 100));
}
