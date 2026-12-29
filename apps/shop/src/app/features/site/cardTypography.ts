import { DEVICE_MEDIA } from "./breakpoints";
import { phoneMinText } from "./smallPrint";

// One place that turns the Studio › Style › "Product cards & grid" title/price controls into CSS,
// so every storefront book card (shop grid, collection, wishlist, search) obeys them.
// Cards opt in with these class names:
//   fm-card-title       – the book title
//   fm-card-price-wrap  – the price element (colour + font)
//   fm-card-price       – the amount (size + weight)
//   fm-card-price-tag   – the boxed price tag (background)
//   fm-card-price-old   – the crossed-out price
//   fm-card-creator / fm-card-formats / fm-card-rating-stars – the optional lines under the title
// Every rule is only emitted when the merchant set the matching control, so defaults are untouched.

const num = (v: any) => {
  const x = Number(v);
  return Number.isFinite(x) && x > 0 ? x : 0;
};
const font = (name: any) => `'${String(name).replace(/['"\\;{}<>]/g, "")}', sans-serif`;
const clean = (v: any) => String(v).replace(/[;{}<>]/g, "");

/** Phone breakpoint used by the size controls (below = phone, at/above = desktop). */
const DESKTOP_MIN = 768;

function sizeRules(selector: string, desktop: number, mobile: number, floor = 0): string {
  const phone = mobile || desktop ? Math.max(mobile || desktop, floor) : 0;
  let css = "";
  if (phone) css += `@media (max-width:${DESKTOP_MIN - 1}px){${selector}{font-size:${phone}px !important;}}`;
  if (desktop) css += `@media (min-width:${DESKTOP_MIN}px){${selector}{font-size:${desktop}px !important;}}`;
  return css;
}

/** The big list sets its own sizes for names and prices (rowLayout.ts), so the card sizes leave it alone. `:where` keeps the rule exactly as strong as it was. */
const NOT_ROWS = ":where(:not(.fm-rows *))";

export function cardTypographyCss(design: any): string {
  const d = design || {};
  const S = "[data-fm-store]";
  // Style › Product cards & grid › "Smallest card title & price on phones" (default 14, 0 = off).
  const cardMin = Number(d.cardTitlePhoneMin ?? 14);
  const floor = Math.max(phoneMinText(d), Number.isFinite(cardMin) && cardMin > 0 ? cardMin : 0);
  // A title word wider than the card (an underscore name like "SISTEMA_NON_AUTORIZZATO") breaks instead of
  // spilling out of a two-column phone card. break-word, never anywhere/break-all: normal words still wrap
  // whole and only a word that can't fit on a line of its own is split. Titles that fit look the same.
  let css = `@media (max-width:767px){${S} .fm-card-title{overflow-wrap:break-word;}}`;

  const title: string[] = [];
  if (d.productTitleColor) title.push(`color:${clean(d.productTitleColor)} !important;`);
  if (d.cardTitleWeight) title.push(`font-weight:${num(d.cardTitleWeight) || 700} !important;`);
  if (d.cardTitleFont) title.push(`font-family:${font(d.cardTitleFont)} !important;`);
  if (d.cardTitleTracking != null && d.cardTitleTracking !== "" && Number.isFinite(Number(d.cardTitleTracking))) {
    title.push(`letter-spacing:${Number(d.cardTitleTracking)}em !important;`);
  }
  if (title.length) css += `${S} .fm-card-title{${title.join("")}}`;
  css += sizeRules(`${S} .fm-card-title${NOT_ROWS}`, num(d.cardTitleSize), d.cardTitleSizeMobile === undefined ? 16 : num(d.cardTitleSizeMobile), floor);

  const wrap: string[] = [];
  if (d.productPriceColor) wrap.push(`color:${clean(d.productPriceColor)} !important;`);
  if (d.cardPriceFont) wrap.push(`font-family:${font(d.cardPriceFont)} !important;`);
  if (wrap.length) css += `${S} .fm-card-price-wrap{${wrap.join("")}}`;
  if (d.cardPriceWeight) css += `${S} .fm-card-price{font-weight:${num(d.cardPriceWeight) || 700} !important;}`;
  css += sizeRules(`${S} .fm-card-price${NOT_ROWS}`, num(d.cardPriceSize), d.cardPriceSizeMobile === undefined ? 16 : num(d.cardPriceSizeMobile), floor);
  // Style › Product cards & grid › "Price under the title on phones" (default on): long titles get the full card width.
  if (d.cardPriceStackPhone !== false) {
    css += `@media (max-width:${DESKTOP_MIN - 1}px){${S} .fm-card-meta{flex-direction:column;gap:6px;}${S} .fm-card-meta .fm-card-price-wrap{align-items:flex-start;}${S} .fm-card-meta .fm-card-title{overflow-wrap:anywhere;}}`;
  }
  if (d.cardPriceTagBg) css += `${S} .fm-card-price-tag{background-color:${clean(d.cardPriceTagBg)} !important;}`;
  if (d.cardPriceOldColor) css += `${S} .fm-card-price-old{color:${clean(d.cardPriceOldColor)} !important;opacity:1 !important;}`;
  // The optional lines under the title (Grid & columns › author / formats / star ratings switches).
  if (d.cardCreatorColor) css += `${S} .fm-card-creator{color:${clean(d.cardCreatorColor)} !important;}`;
  css += sizeRules(`${S} .fm-card-creator`, num(d.cardCreatorSize), 0, phoneMinText(d));
  if (d.cardFormatsColor) css += `${S} .fm-card-formats{color:${clean(d.cardFormatsColor)} !important;}`;
  if (d.cardRatingStarColor) css += `${S} .fm-card-rating-stars{color:${clean(d.cardRatingStarColor)} !important;}`;

  css += cardDesignCss(d) + cardPriceLayoutCss(d) + shopPageLayoutCss(d);
  return css;
}

/** Google Fonts the card controls may ask for (loaded by StorefrontThemeStyle). */
export const cardFontNames = (d: any): string[] => [d?.cardTitleFont, d?.cardPriceFont].filter(Boolean).map(String);

/**
 * Product card designs (frame designs, 26 November 2026): the same card (photo, title, price) drawn five ways on every
 * grid (home sections, the shop page, collections), so two starters never share a card. Empty is the card as it was.
 *   - "framed":   each card is a tile with its own background and a thin line around it.
 *   - "caption":  a large title in the heading font, the price underneath.
 *   - "centred":  title and price centred under the photo, in small capitals.
 *   - "numbered": each card carries its number in the grid (01, 02, 03…) above the title, like a catalogue.
 *   - "market":   name and price on one line, the price in the accent colour (Larder, 30 November 2026).
 *   - "line":     name and price in the page's own type on one line, the price softer (24 December 2026).
 *   - "detail":   a bold name with its price on the same line, for cards that say more underneath (25 December 2026).
 * Owner sizes and colours (the !important rules above) still win over a design.
 */
export const CARD_DESIGNS = ["", "framed", "caption", "centred", "numbered", "market", "line", "detail"] as const;
export type CardDesign = (typeof CARD_DESIGNS)[number];
export const CARD_DESIGN_OPTIONS: { value: CardDesign; label: string }[] = [
  { value: "", label: "Plain: photo, then title and price (default)" },
  { value: "framed", label: "Framed tile: each card on its own panel" },
  { value: "caption", label: "Big caption: large title, price underneath" },
  { value: "centred", label: "Centred: small capitals under the photo" },
  { value: "numbered", label: "Numbered: 01, 02, 03 above each title" },
  { value: "market", label: "Market: name and price on one line, price in your accent colour" },
  { value: "line", label: "Quiet line: name on the left, a softer price on the right" },
  { value: "detail", label: "Bold line: name in bold with its price beside it, details under them" },
];
export function cardDesign(d: any): CardDesign {
  return (CARD_DESIGNS as readonly string[]).includes(d?.cardDesign) ? d.cardDesign : "";
}

export function cardDesignCss(d: any): string {
  const S = "[data-fm-store]";
  const meta = `${S} .fm-card :has(> .fm-card-title)`;
  switch (cardDesign(d)) {
    case "framed":
      // On phones the frame leaves little room beside the name, so the price goes under it.
      return `${S} .fm-card{padding:12px 12px 16px;background:var(--surface);border:1px solid rgba(var(--border-rgb), 0.5);}`
        + `@media ${DEVICE_MEDIA.mobile}{${S} .fm-card{padding:8px 8px 12px;}${meta}{flex-direction:column;align-items:flex-start;gap:4px;}${S} .fm-card .fm-card-price-wrap{align-items:flex-start;}}`;
    case "caption":
      return `${meta}{flex-direction:column;align-items:flex-start;gap:6px;}`
        + `${S} .fm-card .fm-card-title{font-family:var(--heading-font, inherit);font-size:clamp(19px, 1.7vw, 28px);font-weight:400;line-height:1.08;letter-spacing:-.01em;text-transform:none;}`
        + `${S} .fm-card .fm-card-price-wrap{align-items:flex-start;}`;
    case "centred":
      return `${meta}{flex-direction:column;align-items:center;text-align:center;gap:4px;}`
        + `${S} .fm-card .fm-card-title{font-size:12px;letter-spacing:.16em;text-transform:${d?.catalogTitleTransform === "none" ? "none" : "uppercase"};}`
        + `${S} .fm-card .fm-card-price-wrap{align-items:center;}`;
    case "numbered":
      // Numbered in each section of the page: the counter starts again at every section (home sections, the shop grid).
      // The title counts, not the card: looks that number their rows (`counter-increment:row` on the card) replaced the
      // card's increment, and every product read "00".
      return `${S} :is(section,.fm-shop-grid,.fm-search-cols > *){counter-reset:fm-card;}`
        + `${S} .fm-card .fm-card-title{counter-increment:fm-card;}`
        + `${meta}{flex-direction:column;align-items:flex-start;gap:4px;}`
        + `${S} .fm-card .fm-card-title::before{content:counter(fm-card, decimal-leading-zero);display:block;margin-bottom:6px;font-size:11px;letter-spacing:.14em;font-variant-numeric:tabular-nums;opacity:.6;}`
        // A showcase that prints its own number (01, 02…) keeps that one, so a card never reads its number twice.
        + `${S} .fm-card .fm-showcase-number ~ .fm-card-title::before{content:none;}`;
    case "market":
      // Name and price share a line on computers; phones stack them so long names keep their room.
      return `${S} .fm-card .fm-card-price-wrap{color:var(--accent) !important;font-family:var(--body-font, inherit) !important;font-weight:600;opacity:1;}`
        + `${S} .fm-card .fm-card-price-wrap .fm-card-price{font-size:.92rem;font-weight:600;}`
        // The crossed-out price stays in the text colour: faded accent words are too faint to read.
        + `${S} .fm-card .fm-card-price-old{color:rgb(var(--fg-rgb));opacity:.72;font-weight:400;}`
        + `@media ${DEVICE_MEDIA.mobile}{${meta}{flex-direction:column;align-items:flex-start;gap:4px;}${S} .fm-card .fm-card-price-wrap{align-items:flex-start;}}`;
    case "line":
    case "detail": {
      const bold = cardDesign(d) === "detail";
      // Phones stack them, so a long name keeps the card's full width.
      return `${S} .fm-card .fm-photo-frame{margin-bottom:0;}${meta}{display:flex;justify-content:space-between;flex-wrap:nowrap;align-items:baseline;gap:16px;padding-top:14px;margin-top:0;}`
        + `${S} .fm-card .fm-card-title{font-family:var(--body-font, inherit);font-size:1em;font-weight:${bold ? 600 : 500};line-height:${bold ? 1.45 : 1.35};letter-spacing:${bold ? "0" : "-.005em"};text-transform:none;color:rgb(var(--fg-rgb));margin-bottom:0;}`
        + `${S} .fm-card .fm-card-price-wrap .fm-card-price{font-family:var(--body-font, inherit);font-size:1em;font-weight:400;color:${bold ? "rgb(var(--fg-rgb))" : "var(--text-muted, rgba(var(--fg-rgb), .7))"};opacity:1;}`
        + `@media ${DEVICE_MEDIA.mobile}{${meta}{flex-direction:column;align-items:flex-start;gap:0;padding-top:10px;}${S} .fm-card .fm-card-price-wrap{align-items:flex-start;}}`;
    }
    default:
      return "";
  }
}

/** Shop page › Product cards › Name and price: under each other or on one line, whatever the card design does. Phones keep
 *  their own rule for the one-line choice, so long names never lose their room there. */
export const CARD_PRICE_LAYOUT_OPTIONS = [{ value: "", label: "As the card design has it" }, { value: "below", label: "Price under the name" }, { value: "beside", label: "On one line" }];
export function cardPriceLayoutCss(d: any): string {
  const meta = "[data-fm-store] .fm-shop-grid .fm-card .fm-card-meta";
  if (d?.cardPriceLayout === "below") {
    const align = d.cardDesign === "centred" ? "center" : "flex-start";
    return `${meta}{flex-direction:column;align-items:${align};gap:6px;}${meta} .fm-card-price-wrap{align-items:${align};}`;
  }
  if (d?.cardPriceLayout === "beside") return `@media (min-width:${DESKTOP_MIN}px){${meta}{flex-direction:row;align-items:flex-start;text-align:start;gap:12px;}${meta} .fm-card-price-wrap{align-items:flex-end;}}`;
  return "";
}

/**
 * Shop page designs (frame designs, 26 November 2026): how the shop page and collections lay out their products.
 *   - "":          the grid (default).
 *   - "list":      an index: one product per row, a small photo beside the name and price, rows ruled like a catalogue.
 *   - "staggered": the grid with every other column set lower, like a magazine spread (computers only).
 *   - "ruled":     the grid with no gaps, each product in a cell between thin lines, its name under a rule (Warehouse).
 *   - "band":      each product in a cell of its category's colour, edge to edge; a category's page is all one colour (bandLayout.ts).
 *   - "rows":      one ruled line per product, its name very large, the photo breaking out of the line (rowLayout.ts).
 *   - "wall":      the page filled edge to edge in cells that share their lines, the first product large (wallLayout.ts).
 */
export const SHOP_PAGE_LAYOUTS = ["", "list", "staggered", "ruled", "wall", "band", "rows", "line", "halves"] as const;
export type ShopPageLayout = (typeof SHOP_PAGE_LAYOUTS)[number];
export const SHOP_PAGE_LAYOUT_OPTIONS: { value: ShopPageLayout; label: string }[] = [
  { value: "", label: "Grid (default)" },
  { value: "list", label: "Index list: one product per row with a small photo" },
  { value: "staggered", label: "Staggered grid: every other column set lower" },
  { value: "ruled", label: "Ruled grid: each product in a cell between thin lines" },
  { value: "wall", label: "Wall: products fill the page in joined cells, the first one large" },
  { value: "band", label: "Colour bands: each product stands on its own colour, edge to edge" },
  { value: "rows", label: "Big list: one line per product, its name very large" },
  { value: "line", label: "On a line: the products stand side by side on one floor" },
  { value: "halves", label: "Two halves: a photo fills one half, a plain list of the products the other" },
];
export function shopPageLayout(d: any): ShopPageLayout {
  return (SHOP_PAGE_LAYOUTS as readonly string[]).includes(d?.shopPageLayout) ? d.shopPageLayout : "";
}

export function shopPageLayoutCss(d: any): string {
  const layout = shopPageLayout(d);
  const G = `[data-fm-store] .fm-shop-grid[data-shop-layout="${layout}"]`;
  if (layout === "list") {
    return `${G}{grid-template-columns:minmax(0,1fr) !important;row-gap:0 !important;}`
      + `${G}>.fm-card{padding:16px 0;border-top:1px solid rgba(var(--border-rgb), 0.45);transform:none !important;}`
      + `${G}>.fm-card>a{display:grid;grid-template-columns:88px minmax(0,1fr);gap:20px;align-items:center;}`
      + `@media (min-width:768px){${G}>.fm-card>a{grid-template-columns:120px minmax(0,1fr);gap:32px;}}`
      + `${G} .fm-photo-frame{margin-bottom:0 !important;}`;
  }
  if (layout === "staggered") {
    return `@media (min-width:1024px){${G}>.fm-card:nth-child(even){margin-top:64px;}}`;
  }
  if (layout === "ruled") {
    // The grid's gaps are 0 here (MainSite); the lines are the cells' own, in the text colour.
    const line = "1px solid rgba(var(--fg-rgb), 0.85)";
    return `${G}{border-top:${line};border-left:${line};}`
      + `${G}>.fm-card{padding:0 0 14px;background:transparent;border:0;border-right:${line};border-bottom:${line};border-radius:0;box-shadow:none;}`
      + `${G}>.fm-card:hover{translate:0 0;}${G}>.fm-card>a{display:block;}`
      + `${G}>.fm-card>:not(a,:first-child),${G}>.fm-card .fm-photo-frame~*{padding-inline:14px;}`
      + `${G}>.fm-card [data-studio-label="Card title & price"]{border-top:${line};padding-top:12px;}`
      + `@media (max-width:767px){${G}>.fm-card>:not(a,:first-child),${G}>.fm-card .fm-photo-frame~*{padding-inline:10px;}}`;
  }
  if (layout === "wall") {
    // The cells and their lines are `.fm-wall*` (styles/page-parts.css); this fits the shop's own card into one.
    const W = `${G}.fm-wall>.fm-card`, line = "var(--wall-line, 1.5px) solid rgb(var(--fg-rgb))";
    // The wall and its bar run to the screen's edges; the page's other parts keep the page's sides.
    const M = `[data-fm-store] .fm-shop-main[data-shop-wall][data-shop-wall]`, side = "var(--page-side, var(--wall-side))";
    return `${M}{--wall-side:16px;padding:0;}@media (min-width:768px){${M}{--wall-side:24px;}}${M} [data-page-part][data-page-part]{padding:0 ${side};}`
      + `${M} [data-page-part] :is(.fm-wall,.fm-wall-bar){margin-inline:calc(-1 * ${side});}${M} .fm-shop-grid.fm-wall.fm-wall{gap:var(--wall-line, 1.5px);}${M} .fm-catalog-top{margin:0;padding-block:32px 24px;}`
      + `${W}{display:flex;flex-direction:column;padding:0;border:0;border-radius:0;box-shadow:none;translate:none;background:var(--bg-color);}`
      + `${W}[data-large]{min-height:calc(var(--wall-h-phone, 270px) * 1.6);}${W}[data-large],${W}[data-large] .fm-photo-frame{background:var(--wall-large, var(--accent));}`
      + `${W}>a:not([data-studio-target]){flex:1;display:flex;flex-direction:column;}`
      + `${W} .fm-photo-frame{flex:1;min-height:180px;margin:0;border:0;border-radius:0;box-shadow:none;background:transparent;}${W} .fm-photo-frame>div:first-child{position:absolute;inset:0;}`
      + `${W} [data-studio-label="Card title & price"]{border-top:${line};background:var(--bg-color);padding:8px 10px;font-size:13px;line-height:1.35;}`
      + `${W} .fm-card-title,${W} .fm-card-price-wrap{font-family:var(--body-font);font-size:inherit;font-weight:600;line-height:inherit;letter-spacing:0;}${W} .fm-card-title{text-transform:none;}${W} .fm-card-meta{flex-flow:row nowrap;justify-content:space-between;gap:8px;}`
      + `${W}>:not(a:first-of-type,button.absolute){padding-inline:10px;}`
      + `@media (min-width:768px){${W} [data-studio-label="Card title & price"]{padding:12px 16px;font-size:15px;}${W}>:not(a:first-of-type,button.absolute){padding-inline:16px;}}`;
  }
  return "";
}
