// "The wall" (29 December 2026): products fill the page edge to edge in cells that share their lines, the first one four
// times the size, with one cell of words among them. Used by the Products part (`gridStyle: "wall"`), the shop page
// (`shopPageLayout: "wall"`) and the row under a product (`relatedLook: "wall"`). This module is the arithmetic and the
// owner's numbers; the drawing is ProductWall.tsx, MainSite and BookDetail, and the CSS `.fm-wall*` in styles/index.css.
import type { CSSProperties } from "react";
import { readableOn } from "./colorSchemes";

/** How far a cell reaches: across and down on a computer, across on a phone (the wall is two wide there). */
export type WallCell = { across: number; down: number; phone: number };

/** `count` cells over `width` columns: each at least one wide, together exactly the width, the last ones widest. */
function stretch(count: number, width: number): number[] {
  const each = Math.floor(width / count), over = width - each * count;
  return Array.from({ length: count }, (_, i) => each + (i >= count - over ? 1 : 0));
}

/** Rows of a full width, never leaving one cell alone on the last row when the row above can spare one. */
function rowsOf(count: number, width: number): number[] {
  const rows: number[] = [];
  for (let left = count; left > 0; left -= width) rows.push(Math.min(left, width));
  const last = rows.length - 1;
  if (last > 0 && rows[last] === 1 && width > 2) { rows[last] = 2; rows[last - 1] -= 1; }
  return rows;
}

/**
 * The size of each cell, in order, so a wall never has a hole in it whatever the number of products. `large`: the first
 * cell takes two by two. Few cells beside it grow to fill its two rows.
 */
export function wallCells(count: number, large: boolean, columns = 4, phoneColumns = 2): WallCell[] {
  if (count <= 0) return [];
  const width = Math.max(2, Math.min(6, Math.round(columns) || 4));
  const big = large && width >= 3;
  const cells: WallCell[] = [];
  const put = (rows: number[], over: number) => { for (const n of rows) for (const across of stretch(n, over)) cells.push({ across, down: 1, phone: 1 }); };
  if (big) {
    const beside = width - 2, room = beside * 2, rest = count - 1;
    cells.push({ across: rest ? 2 : width, down: 2, phone: 2 });
    if (rest === 1) cells.push({ across: beside, down: 2, phone: 1 });
    else if (rest < room) put([Math.ceil(rest / 2), Math.floor(rest / 2)].filter(Boolean), beside);
    else { put([beside, beside], beside); put(rowsOf(rest - room, width), width); }
  } else put(rowsOf(count, width), width);
  if (phoneColumns < 2) return cells.map((c) => ({ ...c, phone: 2 }));
  if (large) cells[0].phone = 2;
  // On a phone the cells go two by two, so one left over at the end takes the whole width.
  if ((count - (cells[0].phone === 2 ? 1 : 0)) % 2) cells[cells.length - 1].phone = 2;
  return cells;
}

export const wallCellStyle = (cell?: WallCell): CSSProperties =>
  (cell ? { "--wall-c": cell.across, "--wall-r": cell.down, "--wall-p": cell.phone } as CSSProperties : {});

/** Where the words go: after this many products, or last when there are fewer. */
export const wallWordsAt = (products: number, after: unknown): number => {
  const n = Number(after);
  return Math.max(0, Math.min(products, after === undefined || after === "" || !Number.isFinite(n) ? 4 : Math.round(n)));
};

/** Letters of the longest word, so big words shrink to fit their cell and never break in the middle. */
export const longestWord = (text: unknown): number => String(text ?? "").split(/\s+/).reduce((n, w) => Math.max(n, Array.from(w).length), 1);

const number = (value: unknown, least: number, most: number): number | null => {
  const n = Number(value);
  return value === undefined || value === null || value === "" || !Number.isFinite(n) ? null : Math.max(least, Math.min(most, n));
};
const colour = (value: unknown) => String(value ?? "").replace(/[;{}<>]/g, "").trim();

/** The owner's own numbers and colours for every wall (Style › Product cards › Wall of products). Nothing set, nothing written. */
export function wallCss(design: any): string {
  const d = design || {};
  const line = number(d.wallLineWidth, 0, 6), height = number(d.wallCellHeight, 260, 800);
  const large = colour(d.wallLargeColor), words = colour(d.wallWordsColor);
  const narrow = letterWidth(d.headingFont) === 0.5;
  const set = (narrow ? "--wall-letter:.5;" : "") + (line === null ? "" : `--wall-line:${line}px;`)
    + (height === null ? "" : `--wall-h:${height}px;--wall-h-phone:${Math.round(height * 0.5625)}px;`)
    + (large ? `--wall-large:${large};` : "")
    + (words ? `--wall-words:${words};--wall-words-ink:${readableOn(words)};` : "");
  return set ? `[data-fm-store]{${set}}` : "";
}

/** Widest average letter of a heading face, in em: condensed ones are half as wide as they are tall. */
export const letterWidth = (font: unknown): number => (/condensed|anton|bebas|oswald|shoulders|gothic/i.test(String(font ?? "")) && !/grotesk/i.test(String(font)) ? 0.5 : 0.72);

/** The shop page: the first product large (on unless switched off), and the page's name in a cell of its own (off). */
export const shopWallLarge = (d: any): boolean => d?.shopWallLarge !== false;
export const shopWallWords = (d: any): boolean => d?.shopWallWords === true;
