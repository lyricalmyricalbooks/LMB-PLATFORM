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
const COLUMN = ":is(.px-6,.fm-mc-plain,.fm-names-in,.fm-notes,.fm-story-in,.fm-cl-wide,.fm-bk-in,.fm-bi-in,.fm-iwt-w,.fm-joined-inset,.fm-quote-side)";

/** Style › Pages › Exact size, for the large titles that stand beside a photo and on the bag page (`--page-title-px`). */
export function pageTitleVar(d: any): string {
  const size = Number(d?.pageTitleSizePx) || 0, phone = Number(d?.pageTitleSizePxMobile) || Math.min(48, Math.round(size * .7));
  if (size <= 0) return "";
  return `[data-fm-store]{--page-title-px:${phone}px;${size < 70 ? "--story-title-ch:15ch;" : ""}}@media (min-width:768px){[data-fm-store]{--page-title-px:clamp(${Math.min(48, size)}px, ${(size / 14.426).toFixed(2)}vw, ${size}px);}}`;
}

export function pageGridCss(d: any): string {
  if (!pageGridOn(d)) return "";
  const v = pageGridValues(d);
  const S = "[data-fm-store]";
  // Sections in the page itself; the strips in the header, above the footer and in pop-ups keep their own spacing.
  const P = `${S} [data-section-id][data-section-id]:not([data-page-part]):not([data-section="headerSections"]):not([data-section="overlaySections"])`;
  // The words of a page the owner wrote (PageView.tsx).
  const OWN = `${S}:where([data-seo-page]) > :where([data-page-content]) main > section > [data-studio-spacing].px-6`;
  const coloured = `:is([style*="background"],:has(> section[style*="background"]),:has(> div > section[style*="background"]))`;
  // Every page reads at the shop's own text size, not only the home and shop pages.
  const base = num(d?.baseFontSize, 0, 22);
  const top = (px: number) => `${S} .fm-catalog-top{padding-top:${px}px;}${S} .fm-shop-main [data-page-part]:first-child:not(:has(> [data-fm-block] .fm-catalog-top)){padding-top:${px}px;}`;
  return (base ? `${S}{font-size:${base}px;}@media${UP_TO.mobile}{${S}{font-size:${Math.max(16, base - 1)}px;}}` : "")
    + `${S}{${vars(v)}}@media${UP_TO.mobile}{${S}{${vars({ ...pageGridPhone(v), ...(d?.pageGridSidePhone ? { side: num(d.pageGridSidePhone, 16, 40) } : {}) })}}}`
    + `${S} :is(.fm-hdr-row.fm-hdr-row.fm-hdr-row,.fm-hdr-in){padding-inline:var(--page-side);}`
    // A strip under the header keeps its own height but starts on the same line.
    + `${S} [data-section="headerSections"] [data-studio-spacing].px-6{padding-inline:var(--page-side);}`
    // A long name on a phone wraps like a sentence, not each half on lines of its own.
    + `@media${UP_TO.mobile}{${S} .fm-hdr-row .fm-logo{display:block;text-wrap:balance;}}`
    // A sale price beside the old one, as in every other row.
    + `${S} .fm-shop-grid .fm-card-price-wrap{flex-direction:row-reverse;align-items:baseline;gap:6px;}${S} .fm-shop-grid .fm-card-price-old{margin:0;font-size:1em;}`
    + `${S} [data-fm-footer] > .px-6{padding-inline:var(--page-side);}`
    + `${P} [data-studio-spacing]${COLUMN}{max-width:none;padding-inline:var(--page-side);}`
    // Words on their own keep the width chosen for them, so a line never runs the whole screen.
    + `${P} [data-studio-spacing].fm-words-col.px-6{max-width:calc(var(--words-col,48rem) + 2 * var(--page-side));}${P} [data-studio-spacing].fm-words-col.text-left{margin-left:0;}`
    + Object.entries({ "2xl": 34, "4xl": 46, "5xl": 64, "6xl": 72, "7xl": 80, none: 400 }).map(([k, rem]) => `${S} .fm-words-col.max-w-${k}{--words-col:${rem}rem;}`).join("")
    + `${P} ~ [data-section-id] [data-studio-spacing]${COLUMN}{padding-top:var(--page-space);padding-bottom:0;}`
    // A part that fills the screen has no space of its own, so the one above it leaves it (a page's own title sits closer).
    + `${P}:has([data-studio-spacing]${COLUMN}):not(${coloured}):is(:not(:has(.fm-story-in)),:has(.fm-story-photo),:has(.fm-half-body)) + [data-section-id]:not([data-page-part]):not(:has([data-studio-spacing]${COLUMN})){margin-top:var(--page-space);}`
    + `${P}:last-child [data-studio-spacing]${COLUMN},${P}${coloured} [data-studio-spacing]${COLUMN}{padding-bottom:var(--page-space);}`
    + `${P} .fm-showcase-plain.fm-showcase-plain .grid{gap:var(--page-row) var(--page-gap);}`
    + `${P} .fm-showcase-plain.fm-showcase-plain :is(.fm-showcase-head,.fm-showcase-meta,.fm-card-swatches){padding-inline:0;}`
    // Openings and photo parts with edges of their own: their words start on the same line as everything else, and photos
    // side by side keep the same space between them as products do.
    + `${P} :is(.fm-pair-photos,.fm-pair-words,.fm-under-words,.fm-tiles-head,.fm-shop-lead-words,.fm-cl-names,.fm-cl-open-in,.fm-mc-ruled-head){padding-inline:var(--page-side);}`
    + `${P} .fm-po:is(.fm-po-bottom,.fm-po-words,.fm-po-at):not(.fm-po-card,.fm-po-shop) > .fm-po-copy{padding-inline:var(--page-side);}`
    + `${P} .fm-po-card:not(.fm-po-shop){padding:var(--page-side);}@media${UP_TO.mobile}{${P} .fm-po-card:not(.fm-po-shop){padding:0;}}`
    + `${P} .fm-split-top .fm-split-copy{padding-inline:var(--page-side);}`
    // A photo beside words: two equal halves, the words from the page's side and sized to sit beside the photo.
    + `${P} .fm-split:not(.fm-split-top){grid-template-columns:minmax(0,1fr) minmax(0,1fr);}@media${UP_TO.mobile}{${P} .fm-split:not(.fm-split-top){grid-template-columns:minmax(0,1fr);}}`
    + `${P} .fm-split:not(.fm-split-top) .fm-split-copy{padding:var(--page-side);}${P} .fm-split:not(.fm-split-top) .fm-split-foot{margin-top:auto;}`
    + `${P} .fm-split:not(.fm-split-top) .fm-split-title{margin:0 0 28px;font-size:var(--fm-split-title,min(clamp(44px,5.4vw,96px),calc((44vw - 2 * var(--page-side)) / (var(--fit-chars,6) * .5))));line-height:1;letter-spacing:-.03em;}`
    + `@media${UP_TO.mobile}{${P} .fm-split:not(.fm-split-top) .fm-split-copy{min-height:0;padding-block:36px 40px;}${P} .fm-split:not(.fm-split-top) .fm-split-title{font-size:var(--fm-split-title-phone,min(46px,calc((100vw - 2 * var(--page-side)) / (var(--fit-chars,6) * .55))));}}`
    // Tall letters under a big headline never touch the button below it.
    + `${P} .fm-po:is(.fm-po-bottom,.fm-po-card,.fm-po-clear,.fm-po-words):not(.fm-po-shop) .fm-po-title{padding-bottom:.12em;}`
    // The big introduction starts where every other part does; short notes on a phone read one under the other.
    + `${P} .fm-bi-in{grid-template-columns:minmax(0,1fr);gap:24px;}${P} .fm-bi-in > .fm-kicker:empty{display:none;}${P} .fm-bi-title{line-height:.92;letter-spacing:-.04em;}@media (min-width:768px){${P} .fm-bi-row{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);}${P} .fm-bi-title{font-size:min(clamp(56px,8vw,130px),calc(42vw / (var(--fit-chars,4) * .66)));}}`
    + `@media${UP_TO.mobile}{${P} .fm-features.fm-features{grid-template-columns:minmax(0,1fr);gap:var(--page-gap);}}`
    + `${P} :is(.fm-pair-photos,.fm-pair-words){gap:var(--page-gap);}${P} :is(.fm-cl-wide-grid,.fm-bk-cards){gap:min(var(--page-row),56px) var(--page-gap);}${P} .fm-mc-plain-list{column-gap:var(--page-gap);}`
    + `${P} .fm-cl-wide :is(.fm-plain-head,.fm-cl-wide-sub,.fm-cl-wide-name,.fm-cl-wide-note){padding-inline:0;}`
    + `${P}:has([data-studio-spacing]${COLUMN}):not(${coloured}) + [data-section-id] .fm-mc-ruled-wrap{padding-top:0;}`
    + `${P} .fm-mc-ruled > :first-child{padding-left:var(--page-side);}${P} .fm-mc-ruled > :last-child{padding-right:var(--page-side);}`
    + `@media${UP_TO.mobile}{${P} .fm-po:not(.fm-po-shop) > .fm-po-copy,${P} .fm-mc-ruled > *{padding-inline:var(--page-side);}}`
    // Goes with, on a product's page: the same columns and heading size as a product row on any other page.
    + `${S} .fm-related.fm-related{margin:0;border:0;}${S} .fm-related .fm-related-in{padding:var(--page-space) var(--page-side);}${S} .fm-related .fm-related-rule{display:none;}${S} .fm-related .fm-related-in > :first-child{margin-bottom:28px;}${S} .fm-related .fm-related-photo{margin:0;border:0;}`
    + `${S} .fm-related-meta{padding-top:12px;}${S} [data-page-part="ProductMainSection"] > .px-6:not([data-pdp-page="gallery"],[data-pdp-page="mosaic"],[data-pdp-page="stack"],[data-pdp-page="panels"],[data-pdp-page="band"],[data-pdp-page="counter"],[data-pdp-page="scene"],[data-pdp-page="halves"]){padding-inline:var(--page-side);}`
    + `${S} .fm-related .fm-related-grid.fm-related-grid{gap:var(--page-row) var(--page-gap);}`
    // A plain page with no parts of its own (policies, a written page, a post): the same sides, its title where every page has it.
    + `${OWN}{max-width:none;padding:64px var(--page-side) var(--page-space);}@media${UP_TO.mobile}{${OWN}{padding-top:36px;}}`
    // The shop page: its parts sit inside the sides, its own sections run to the screen edges like anywhere else.
    + `${S} .fm-shop-main.fm-shop-main{max-width:none;padding:0 0 var(--page-space);}`
    + `${S} .fm-shop-main [data-page-part]{padding-inline:var(--page-side);}`
    // Its title keeps room under the header; without a title, whatever comes first does.
    + `${top(64)}@media${UP_TO.mobile}{${top(36)}}`
    + `${S} .fm-shop-main .fm-shop-grid.fm-shop-grid{gap:var(--page-row) var(--page-gap);}`;
}
