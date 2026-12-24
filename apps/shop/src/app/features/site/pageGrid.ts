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

/**
 * Style › Header layout › "Header height" and Header › "Search and bag size" (24 December 2026): how tall the header's row is
 * (phones about three quarters of it) and how big its plain words are. Unset draws the header as before.
 */
export function headerSizesCss(d: any): string {
  const S = "[data-fm-header]";
  const height = num(d?.headerRowHeight, 0, 160), words = num(d?.headerWordsSize, 0, 28);
  return (height ? `${S} .fm-hdr-row.fm-hdr-row{min-height:${height}px;padding-block:0;}@media${UP_TO.mobile}{${S} .fm-hdr-row.fm-hdr-row{min-height:${Math.max(52, Math.round(height * .73))}px;}}` : "")
    + (words ? `${S} .fm-hdr-word{font-size:${words}px;font-weight:inherit;letter-spacing:0;opacity:1;}@media${UP_TO.mobile}{${S} .fm-hdr-word{font-size:${Math.max(13, words - 1)}px;}}` : "");
}

/** The columns of a section that sit inside the page's sides (parts that fill the screen have none of these). */
const COLUMN = ":is(.px-6,.fm-mc-plain,.fm-names-in,.fm-notes,.fm-story-in)";

export function pageGridCss(d: any): string {
  if (!pageGridOn(d)) return "";
  const v = pageGridValues(d);
  const S = "[data-fm-store]";
  // Sections in the page itself; the strips in the header, above the footer and in pop-ups keep their own spacing.
  const P = `${S} [data-section-id][data-section-id]:not([data-page-part]):not([data-section="headerSections"]):not([data-section="overlaySections"])`;
  const coloured = `:is([style*="background"],:has(> section[style*="background"]),:has(> div > section[style*="background"]))`;
  // Every page reads at the shop's own text size, not only the home and shop pages.
  const base = num(d?.baseFontSize, 0, 22);
  return (base ? `${S}{font-size:${base}px;}@media${UP_TO.mobile}{${S}{font-size:${Math.max(16, base - 1)}px;}}` : "")
    + `${S}{${vars(v)}}@media${UP_TO.mobile}{${S}{${vars(pageGridPhone(v))}}}`
    + `${S} .fm-hdr-row.fm-hdr-row.fm-hdr-row{padding-inline:var(--page-side);}`
    // A long name on a phone wraps like a sentence, not each half on lines of its own.
    + `@media${UP_TO.mobile}{${S} .fm-hdr-row .fm-logo{display:block;text-wrap:balance;}}`
    // A sale price beside the old one, as in every other row.
    + `${S} .fm-shop-grid .fm-card-price-wrap{flex-direction:row-reverse;align-items:baseline;gap:6px;}${S} .fm-shop-grid .fm-card-price-old{margin:0;font-size:1em;}`
    + `${S} [data-fm-footer] > .px-6{padding-inline:var(--page-side);}`
    + `${P} [data-studio-spacing]${COLUMN}{max-width:none;padding-inline:var(--page-side);}`
    + `${P} ~ [data-section-id] [data-studio-spacing]${COLUMN}{padding-top:var(--page-space);padding-bottom:0;}`
    // A part that fills the screen has no space of its own, so the one above it leaves it (a page's own title sits closer).
    + `${P}:has([data-studio-spacing]${COLUMN}):not(${coloured}):is(:not(:has(.fm-story-in)),:has(.fm-story-photo),:has(.fm-half-body)) + [data-section-id]:not([data-page-part]):not(:has([data-studio-spacing]${COLUMN})){margin-top:var(--page-space);}`
    + `${P}:last-child [data-studio-spacing]${COLUMN},${P}${coloured} [data-studio-spacing]${COLUMN}{padding-bottom:var(--page-space);}`
    + `${P} .fm-showcase-plain.fm-showcase-plain .grid{gap:var(--page-row) var(--page-gap);}`
    + `${P} .fm-showcase-plain.fm-showcase-plain :is(.fm-showcase-head,.fm-showcase-meta,.fm-card-swatches){padding-inline:0;}`
    // Goes with, on a product's page: the same columns and heading size as a product row on any other page.
    + `${S} .fm-related.fm-related{margin:0;border:0;}${S} .fm-related .fm-related-in{padding:var(--page-space) var(--page-side);}${S} .fm-related .fm-related-rule{display:none;}${S} .fm-related .fm-related-in > :first-child{margin-bottom:28px;}${S} .fm-related .fm-related-photo{margin:0;border:0;}`
    + `${S} .fm-related .fm-related-grid.fm-related-grid{gap:var(--page-row) var(--page-gap);}`
    // A plain page with no parts of its own (policies, a written page, a post): the same sides, its title where every page has it.
    + `${S} > main > section > [data-studio-spacing].px-6{max-width:none;padding:64px var(--page-side) var(--page-space);}@media${UP_TO.mobile}{${S} > main > section > [data-studio-spacing].px-6{padding-top:36px;}}`
    // The shop page: its parts sit inside the sides, its own sections run to the screen edges like anywhere else.
    + `${S} .fm-shop-main.fm-shop-main{max-width:none;padding:0 0 var(--page-space);}`
    + `${S} .fm-shop-main [data-page-part]{padding-inline:var(--page-side);}`
    + `${S} .fm-shop-main .fm-shop-grid.fm-shop-grid{gap:var(--page-row) var(--page-gap);}`;
}
