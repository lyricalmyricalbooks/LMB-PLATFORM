/**
 * The shop header's named layouts (plan 1.22). The header used to switch between its two looks only through the
 * shop page's own layout (Shop page masthead & covers › Layout: Reference or Modern), so a press couldn't pick a header
 * without also changing the book grid. Now the header has its own setting, Header & announcement bar › Header layout:
 *
 *   - "classic": the big masthead (wordmark, bag total) over a ruled category bar. Called "Reference" before.
 *   - "modern":  logo, links and icons in one bar, with the bag button.
 *   - "centered": the modern bar with the logo in the middle and the links in their own centred row below.
 *   - "minimal": logo and icons only; every link sits behind the Menu button on every screen size.
 *   - "rail":    a side menu on computers: the shop name, links and icons run down the left edge and the page sits
 *                beside them (frame designs, 26 November 2026). On phones it draws like "modern".
 *   - "market":  a big-range shop: the logo on the left, a search box in the middle, the icons on the right and every
 *                link in a full-width row below (starter design upgrade, 26 November 2026). The box opens the same search
 *                drawer as the search icon; on phones it draws like "modern".
 *   - "shelf":   the logo and links on the left, a rounded search box and the bag on the right, all in one bar (Larder's
 *                Berry Market design, 30 November 2026). The box opens the same search drawer; on phones it draws like
 *                "modern".
 *   - "own":     the owner places each piece left, middle, right or in a row below (headerPlaces.ts, 24 December 2026).
 *                On phones it draws like "modern".
 *   - "split":   the links on the left, the logo in the middle and the search and bag on the right, in one bar on every
 *                page (Gallery's Limestone Plinth, 2 December 2026). On phones: menu button, logo, bag.
 *   - "giant", "boxes", "islands", "dock", "tabs", "notice": built differently from a row (headerShapes.ts, 30 December 2026).
 *
 * Left empty (every existing shop), the header follows the shop page layout exactly as it did before: Modern draws
 * the modern header, anything else the classic one. Choosing a layout here never changes the shop page grid.
 */

export const HEADER_LAYOUTS = ["classic", "modern", "centered", "minimal", "rail", "market", "shelf", "split", "own", "giant", "boxes", "islands", "dock", "tabs", "notice"] as const;
export type HeaderLayout = (typeof HEADER_LAYOUTS)[number];
/** The ones that aren't one straight row: HeaderShapes.tsx draws them. */
export const HEADER_SHAPES = ["giant", "boxes", "islands", "dock", "tabs", "notice"] as const satisfies readonly HeaderLayout[];
export type HeaderShape = (typeof HEADER_SHAPES)[number];
export const headerShape = (layout: unknown): HeaderShape | "" => ((HEADER_SHAPES as readonly unknown[]).includes(layout) ? (layout as HeaderShape) : "");

/** The Studio choices for Header layout; the empty value keeps following the shop page layout. */
export const HEADER_LAYOUT_OPTIONS: { value: "" | HeaderLayout; label: string }[] = [
  { value: "", label: "Same as the shop page layout (default)" },
  { value: "classic", label: "Classic: big masthead over a ruled category bar" },
  { value: "modern", label: "Modern: logo, links and bag in one bar" },
  { value: "centered", label: "Centred: logo in the middle, links in a row below" },
  { value: "minimal", label: "Minimal: logo and bag, links behind a Menu button" },
  { value: "rail", label: "Side menu: shop name and links down the left on computers" },
  { value: "market", label: "Search bar: logo, a search box in the middle, links in a row below" },
  { value: "shelf", label: "Search beside the bag: logo and links on the left, a search box and bag on the right" },
  { value: "split", label: "Split: links on the left, logo in the middle, search and bag on the right" },
  { value: "own", label: "Your own: you choose what sits left, in the middle, on the right and in a row below" },
  { value: "giant", label: "Edge to edge: your name across the whole page, a slim bar once shoppers scroll" },
  { value: "boxes", label: "Boxes: your name, each link, search and the bag in ruled boxes" },
  { value: "islands", label: "Islands: three rounded pieces floating over the page" },
  { value: "dock", label: "Bottom bar: your name at the top, everything else in a bar at the bottom of the screen" },
  { value: "tabs", label: "Tabs: your categories as folder tabs" },
  { value: "notice", label: "Noticeboard: your name, a line about the shop, links in columns and your opening hours" },
];

/** Computers wide enough for the side menu; below this the "rail" header draws as the one-bar header. */
export const RAIL_MIN_WIDTH = 1024;
/** How wide the side menu is. */
export const RAIL_WIDTH = 248;

/**
 * The side menu's look: the header is fixed down the left edge and the page (announcement bar, sections, footer) moves
 * over by its width. Only colours the header already has are used (its own background, the theme's border token).
 */
export const RAIL_HEADER_CSS = `@media (min-width:${RAIL_MIN_WIDTH}px){`
  + `body:has(header[data-hdr-layout="rail"]){padding-left:${RAIL_WIDTH}px;}`
  + `header[data-hdr-layout="rail"]{position:fixed !important;top:0 !important;left:0;bottom:0;width:${RAIL_WIDTH}px;overflow-y:auto;border-bottom:0 !important;border-right:1px solid rgba(var(--border-rgb), 0.35) !important;backdrop-filter:none !important;}`
  + `header[data-hdr-layout="rail"] .fm-hdr-row{display:flex !important;flex-direction:column;align-items:stretch;justify-content:space-between;gap:40px;min-height:100%;max-width:none !important;padding:40px 28px 32px !important;}`
  + `header[data-hdr-layout="rail"] .fm-hdr-row>div{flex:0 0 auto !important;flex-direction:column;align-items:flex-start !important;justify-content:flex-start !important;gap:36px !important;order:0 !important;}`
  + `header[data-hdr-layout="rail"] .fm-hdr-row>div:last-child{flex-direction:row;flex-wrap:wrap;gap:16px !important;}`
  + `header[data-hdr-layout="rail"] nav[data-ga-menu="categories"]{flex-direction:column;align-items:flex-start;row-gap:calc(var(--nav-gap, 28px) / 2);column-gap:0 !important;white-space:normal;}`
  // A long shop name wraps inside the rail instead of running out under the page ("Hollis & Pine Joinery").
  + `header[data-hdr-layout="rail"] .fm-logo{flex-wrap:wrap;row-gap:0.15em;}header[data-hdr-layout="rail"] .fm-logo,header[data-hdr-layout="rail"] .fm-logo *{white-space:normal !important;overflow-wrap:break-word;max-width:100%;}`
  + `}`;

/** The header layout a design draws. */
export function headerLayout(design: any): HeaderLayout {
  const chosen = design?.headerLayout;
  if ((HEADER_LAYOUTS as readonly string[]).includes(chosen)) return chosen;
  return design?.catalogLayoutStyle === "modern" ? "modern" : "classic";
}

/**
 * The "market" header's search box: computers only (phones keep the search icon), and the box takes the place of the
 * icon there. Colours come from the header's own text colour and the theme's border token.
 */
export const MARKET_HEADER_CSS = `header[data-hdr-layout="market"] .fm-hdr-searchbox{display:none;}`
  + `@media (min-width:768px){`
  + `header[data-hdr-layout="market"] .fm-hdr-searchbox{display:flex;flex:1 1 auto;max-width:520px;min-height:44px;margin:0 auto;align-items:center;gap:10px;padding:0 16px;border:1px solid rgba(var(--border-rgb), 0.9);background:transparent;font-size:13px;text-align:left;cursor:text;}`
  + `header[data-hdr-layout="market"] .fm-hdr-searchbox>span{opacity:.78;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}`
  + `header[data-hdr-layout="market"] .fm-hdr-searchbox:hover{border-color:currentColor;}`
  + `}`;

/**
 * The "shelf" header's search box: a rounded box just before the bag, computers only (phones keep the search icon).
 * Colours come from the header's own text colour and the theme's border token. The name, links and bag never shrink: the box
 * gives way first, and the links move to their own row when its smallest size doesn't fit either (headerNav.ts).
 */
export const SHELF_HEADER_CSS = `header[data-hdr-layout="shelf"] .fm-hdr-searchbox{display:none;}`
  + `@media (min-width:768px){`
  + `header[data-hdr-layout="shelf"] .fm-hdr-searchbox{display:flex;flex:0 1 260px;min-width:160px;min-height:40px;margin-left:auto;align-items:center;gap:10px;padding:0 16px;border:1px solid rgba(var(--border-rgb), 0.9);border-radius:999px;background:transparent;font-size:13px;text-align:left;cursor:text;}`
  + `header[data-hdr-layout="shelf"] .fm-hdr-searchbox>span{opacity:.78;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}`
  + `header[data-hdr-layout="shelf"] .fm-hdr-searchbox>svg{flex:none;}`
  + `header[data-hdr-layout="shelf"] .fm-hdr-searchbox:hover{border-color:currentColor;}`
  + `header[data-hdr-layout="shelf"] .fm-hdr-row>div:first-child,header[data-hdr-layout="shelf"] .fm-hdr-row>div:last-child{flex:0 0 auto;}`
  + `}`;
