// Studio › Look › Layout & spacing › "One grid for the whole page" (`pageGrid`, off by default, 24 December 2026).
// Four numbers the whole website follows: the space at the sides, between things side by side, between rows and between
// one part of a page and the next. The header, sections, shop page, product page and footer all read them, so their edges
// line up without setting each one. Phones get smaller ones worked out from the same four. A section's own spacing wins.
import { UP_TO } from "./breakpoints";

const num = (value: unknown, fallback: number, max: number) => {
  const n = Number(value);
  return value !== "" && value != null && Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : fallback;
};

export const PAGE_GRID = { side: 40, gap: 16, row: 64, space: 140 } as const;
export const pageGridOn = (d: any): boolean => d?.pageGrid === true;

export function pageGridValues(d: any) {
  return {
    side: num(d?.pageGridSide, PAGE_GRID.side, 160),
    gap: num(d?.pageGridGap, PAGE_GRID.gap, 80),
    row: num(d?.pageGridRow, PAGE_GRID.row, 160),
    space: num(d?.pageGridSpace, PAGE_GRID.space, 240),
  };
}

/** Phones: half the side space (never under 12 unless it was), three quarters of the gap, a little over half the rest. */
export function pageGridPhone({ side, gap, row, space }: ReturnType<typeof pageGridValues>) {
  return { side: Math.max(Math.min(side, 12), Math.round(side * .5)), gap: Math.round(gap * .75), row: Math.round(row * .5625), space: Math.round(space * .63) };
}

const vars = (v: ReturnType<typeof pageGridValues>) => `--page-side:${v.side}px;--page-gap:${v.gap}px;--page-row:${v.row}px;--page-space:${v.space}px;`;

/** The columns of a section that sit inside the page's sides (parts that fill the screen have none of these). */
const COLUMN = ":is(.px-6,.fm-mc-plain,.fm-names-in,.fm-notes,.fm-story-in)";

export function pageGridCss(d: any): string {
  if (!pageGridOn(d)) return "";
  const v = pageGridValues(d);
  const S = "[data-fm-store]";
  // Sections in the page itself; the strips in the header, above the footer and in pop-ups keep their own spacing.
  const P = `${S} [data-section-id][data-section-id]:not([data-page-part]):not([data-section="headerSections"]):not([data-section="overlaySections"])`;
  const coloured = `:is([style*="background"],:has(> section[style*="background"]),:has(> div > section[style*="background"]))`;
  return `${S}{${vars(v)}}@media${UP_TO.mobile}{${S}{${vars(pageGridPhone(v))}}}`
    + `${S} .fm-hdr-row.fm-hdr-row.fm-hdr-row{padding-inline:var(--page-side);}`
    + `${S} [data-fm-footer] > .px-6{padding-inline:var(--page-side);}`
    + `${P} [data-studio-spacing]${COLUMN}{max-width:none;padding-inline:var(--page-side);}`
    + `${P} ~ [data-section-id] [data-studio-spacing]${COLUMN}{padding-top:var(--page-space);padding-bottom:0;}`
    + `${P}:last-child [data-studio-spacing]${COLUMN},${P}${coloured} [data-studio-spacing]${COLUMN}{padding-bottom:var(--page-space);}`
    + `${P} .fm-showcase-plain.fm-showcase-plain .grid{gap:var(--page-row) var(--page-gap);}`
    + `${P} .fm-showcase-plain.fm-showcase-plain :is(.fm-showcase-head,.fm-showcase-meta,.fm-card-swatches){padding-inline:0;}`
    // The shop page: its parts sit inside the sides, its own sections run to the screen edges like anywhere else.
    + `${S} .fm-shop-main.fm-shop-main{max-width:none;padding:0 0 var(--page-space);}`
    + `${S} .fm-shop-main [data-page-part]{padding-inline:var(--page-side);}`
    + `${S} .fm-shop-main .fm-shop-grid.fm-shop-grid{gap:var(--page-row) var(--page-gap);}`;
}
