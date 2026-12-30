// "The big list" (29 December 2026): the shop as one list of very large names, each on a ruled line with its photo breaking out
// of it, its price and a round +. The Products part (`gridStyle: "rows"`, ProductRows.tsx), the shop page (`shopPageLayout: "rows"`)
// and the products under a product (`relatedLook: "rows"`) all use it; the CSS is `.fm-rows*` in styles/page-looks.css.
import type { CSSProperties } from "react";
import { letterWidth, longestWord } from "./wallLayout";

export const ROW_PHOTOS = ["", "after", "before", "none"] as const;
/** Where the photos stand: "" after and before the name in turn. */
export const rowPhotos = (design: any): string | undefined => ((ROW_PHOTOS as readonly string[]).includes(design?.rowPhotos) && design.rowPhotos) || undefined;

const number = (value: unknown, least: number, most: number): number | null => {
  const n = Number(value);
  return value === undefined || value === null || value === "" || !Number.isFinite(n) ? null : Math.max(least, Math.min(most, n));
};

/** The names share one size: the owner's, and never so large that the longest one leaves no room for its photo and price. */
export function rowVars(design: any, titles: unknown[]): CSSProperties {
  const name = number(design?.rowNameSize, 24, 160), height = number(design?.rowHeight, 64, 260), line = number(design?.rowLineWidth, 0, 6);
  return {
    "--row-letters": Math.max(6, ...titles.map((t) => Array.from(String(t ?? "")).length)), "--row-letter": letterWidth(design?.headingFont) === 0.5 ? 0.4 : 0.53,
    ...(name === null ? {} : { "--row-name": `${name}px` }), ...(height === null ? {} : { "--row-h": `${height}px`, "--row-h-phone": `${Math.round(Math.max(60, height * 0.55))}px` }),
    ...(line === null ? {} : { "--row-line": `${line}px` }),
  } as CSSProperties;
}

/** A name across the whole page: the size at which its longest word fits, and a long name takes about three lines. */
export const nameFit = (design: any, title: unknown): CSSProperties =>
  ({ "--fit-letters": Math.max(5, longestWord(title), Math.ceil(Array.from(String(title ?? "")).length / 2.6)), "--fit-letter": letterWidth(design?.headingFont) === 0.5 ? 0.42 : 0.57 } as CSSProperties);
