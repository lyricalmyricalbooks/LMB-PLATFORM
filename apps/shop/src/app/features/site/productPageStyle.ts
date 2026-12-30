// The Riso "catalogue card" product page (BookDetail.tsx). Every value here comes from a
// Studio › Style › "Product page · buy card & details" control (the `pdp*` design keys); when a
// control is empty the rule falls back to a theme token, so the page always follows the palette.
// BookDetail opts elements in with these class names:
//   fm-pdp-crumb        breadcrumb row             fm-pdp-meta         small mono labels
//   fm-pdp-media        photo column (data-thumbs) fm-pdp-rail / -thumb thumbnail rail
//   fm-pdp-frame        framed main photo          fm-pdp-caption      "Fig. 1 · 1 of 3" bar
//   fm-pdp-card         the bordered buy card      fm-pdp-card-section one ruled row of the card
//   fm-pdp-tag          category tag               fm-pdp-title / -price title and price
//   fm-pdp-stock        stock line (dot + words)   fm-pdp-chip         format / edition choice
//   fm-pdp-qty          quantity stepper           fm-pdp-sq           square icon buttons
//   fm-pdp-tabs / -tab / -panel  details tabs     fm-pdp-record       catalogue-record specs

import { relatedHeadCss } from "./cartDrawerStyle";
import { phoneMinText } from "./smallPrint";
import { elementScheme } from "./colorSchemes";

const S = "[data-fm-store]";
const clean = (v: any) => String(v).replace(/[;{}<>]/g, "");
const font = (name: any) => `'${String(name).replace(/['"\\;{}<>]/g, "")}', sans-serif`;
const has = (v: any) => v !== undefined && v !== null && v !== "";

/** A number control, clamped; `fallback` when the control is empty or not a number. */
function num(d: any, key: string, fallback: number, min: number, max: number): number {
  const x = Number(d[key]);
  if (!has(d[key]) || !Number.isFinite(x)) return fallback;
  return Math.max(min, Math.min(max, x));
}
/** A colour control, or the theme token it falls back to. */
const color = (d: any, key: string, fallback: string) => (has(d[key]) ? clean(d[key]) : fallback);

/** Phone breakpoint shared with the card typography controls. */
const PHONE_MAX = 767;

/**
 * Desktop size, then the phone size. A phone size of 0 no longer copies the desktop size as is
 * (a 49px title broke a two-word press name mid-word on a 360px phone): it scales down with the screen
 * (`phoneScale`, never above the desktop size). `fit` caps every size so the longest word still
 * fits the line (see `titleFitSize`). The plain `font-size` before each `min()` is the fallback
 * for browsers without `min()` or container units.
 */
function sizeRules(selector: string, desktop: number, phone: number, auto: string, phoneScale = "", fit = ""): string {
  const decl = (plain: string, sized: string) =>
    `${plain ? `font-size:${plain};` : ""}${sized && sized !== plain ? `font-size:${sized};` : ""}`;
  const capped = (v: string) => (fit ? `min(${v}, ${fit})` : v);
  const desk = desktop ? `${desktop}px` : "";
  let css = `${selector}{${decl(desk || auto, capped(desk || auto))}}`;
  let phoneSize = "";
  if (phone) phoneSize = `${phone}px`;
  else if (desktop && phoneScale) phoneSize = `min(${desktop}px, ${phoneScale})`;
  if (phoneSize) css += `@media (max-width:${PHONE_MAX}px){${selector}{${decl(phone ? phoneSize : desk, capped(phoneSize))}}}`;
  return css;
}

/** How far a phone title's size may scale with the screen when no phone size is set. */
const PHONE_TITLE_SCALE = "8.5vw";
const PHONE_PRICE_SCALE = "9vw";
/** Widest average letter of a heading font in capitals, in em (Archivo/Arial ≈ .65; Anton is narrower). */
const WIDE_LETTER_EM = 0.72;

/**
 * The largest font size at which the title's longest word still fits on one line of the buy card,
 * as a CSS length for `--pdp-title-fit` (`cqi` = the card section's width, see `container-type`
 * below). Empty for a short title (nothing to cap). Long words otherwise break mid-word
 * ("COLLECTION / S") because the title allows breaking anywhere rather than overflowing.
 */
export function titleFitSize(title: unknown, letter = WIDE_LETTER_EM): string {
  const longest = String(title ?? "").split(/\s+/).reduce((n, w) => Math.max(n, Array.from(w).length), 0);
  if (longest < 6) return "";
  const em = Math.round(longest * letter * 100) / 100;
  return `calc(100cqi / ${em})`;
}

/**
 * Studio › Style › Product page · buy card & details › Description text. Empty controls emit nothing
 * for the words themselves, so an untouched design looks exactly as before; the formatting pieces
 * (headings, lists, quotes, dividers) always get token-based defaults.
 */
export function descriptionTextCss(d: any): string {
  const T = `${S} .fm-pdp-desc-text`;
  let css = "";
  const size = num(d, "pdpDescSize", 0, 0, 24);
  const phone = num(d, "pdpDescSizeMobile", 0, 0, 24);
  if (size) css += `${T}{font-size:${size}px;}`;
  if (phone) css += `@media (max-width:${PHONE_MAX}px){${T}{font-size:${phone}px;}}`;
  const lh = num(d, "pdpDescLineHeight", 0, 0, 2.6);
  if (lh >= 1) css += `${T}{line-height:${lh};}`;
  if (has(d.pdpDescColor)) css += `${T}{color:${clean(d.pdpDescColor)};}`;
  if (has(d.pdpDescFont)) css += `${T}{font-family:${font(d.pdpDescFont)};}`;
  if (d.pdpDescAlign === "center" || d.pdpDescAlign === "justify") css += `${T}{text-align:${d.pdpDescAlign};}`;
  const gap = num(d, "pdpDescBlockGap", 12, 0, 40);
  const headingFont = has(d.pdpDescHeadingFont) ? font(d.pdpDescHeadingFont) : "var(--heading-font, inherit)";
  const headingSize = num(d, "pdpDescHeadingSize", 0, 0, 40);
  const headingColor = color(d, "pdpDescHeadingColor", "inherit");
  const linkColor = color(d, "pdpDescLinkColor", "inherit");
  const quoteColor = color(d, "pdpDescQuoteColor", "var(--accent)");
  css += `${T} .fm-pdp-desc-heading{font-family:${headingFont};font-size:${headingSize ? `${headingSize}px` : "1.25em"};line-height:1.25;color:${headingColor};margin:${gap * 1.5}px 0 ${gap / 2}px;white-space:normal;}`;
  css += `${T} .fm-pdp-desc-subheading{font-size:${headingSize ? `${Math.round(headingSize * 0.8)}px` : "1.05em"};}`;
  css += `${T} > :first-child{margin-top:0;}`;
  const ruleLine = color(d, "pdpCardDividerColor", "rgba(var(--border-rgb), 0.45)");
  if (d.pdpRuledEveryLine === true) css += notebookCss(d, T, ruleLine);
  else if (d.pdpRuledText === true) css += `${T} > * + *{border-top:1px solid ${ruleLine};padding-top:${gap}px;margin-top:${gap}px;}`;
  css += `${T} .fm-pdp-desc-list{margin:${gap}px 0;padding-left:1.4em;white-space:normal;}`;
  css += `${T} ul.fm-pdp-desc-list{list-style:disc;}${T} ol.fm-pdp-desc-list{list-style:decimal;}`;
  css += `${T} .fm-pdp-desc-list li{margin:.2em 0;}`;
  css += `${T} .fm-pdp-desc-quote{margin:${gap}px 0;padding-left:1em;border-left:3px solid ${quoteColor};font-style:italic;}`;
  css += `${T} .fm-pdp-desc-rule{margin:${gap * 1.5}px 0;border:0;border-top:1px solid rgba(var(--border-rgb), 0.45);}`;
  css += `${T} .fm-pdp-desc-link{color:${linkColor};text-decoration:${d.pdpDescLinkUnderline === false ? "none" : "underline"};}`;
  css += `${T} strong{font-weight:700;}${T} em{font-style:italic;}`;
  if (d.pdpRuledEveryLine === true) css += notebookBlocksCss(d, T);
  return css;
}

/** Notebook line height in px for a text size: the Description line height when it is airy enough, else 2. */
function notebookLine(d: any, size: number): number {
  const lh = num(d, "pdpDescLineHeight", 0, 0, 2.6);
  return Math.round(size * (lh >= 1.8 ? lh : 2));
}

/**
 * Notebook lines (`pdpRuledEveryLine`) = a ruled notebook page: a hairline under every wrapped line, drawn as a
 * background that repeats at exactly the line height (px, so it can't drift from the text), plus one rule
 * above the first line. Blank lines in the text stay as empty ruled lines.
 */
function notebookCss(d: any, T: string, rule: string): string {
  const size = num(d, "pdpDescSize", 15, 10, 24);
  const phone = num(d, "pdpDescSizeMobile", 0, 0, 24) || size;
  const page = (s: number, inset: number) => {
    const line = notebookLine(d, s);
    return `${T}.fm-pdp-desc-ruled{font-size:${s}px;line-height:${line}px;padding-left:${inset}px;`
      + `background-image:repeating-linear-gradient(to bottom,transparent 0,transparent ${line - 1}px,${rule} ${line - 1}px,${rule} ${line}px);}`;
  };
  return `${T}.fm-pdp-desc-ruled{border-top:1px solid ${rule};}`
    + page(size, 20) + `@media (max-width:${PHONE_MAX}px){${page(phone, 14)}}`;
}

/** Inside a notebook page every block keeps to the line grid: no margins, an empty line before a heading, a divider = one empty line. */
function notebookBlocksCss(d: any, T: string): string {
  const N = `${T}.fm-pdp-desc-ruled`;
  const size = num(d, "pdpDescSize", 15, 10, 24);
  const phone = num(d, "pdpDescSizeMobile", 0, 0, 24) || size;
  const blocks = (s: number) => {
    const line = notebookLine(d, s);
    return `${N} > *,${N} > * + *,${N} .fm-pdp-desc-list li,${N} p{margin:0;padding-top:0;border-top:0;line-height:${line}px;}`
      + `${N} > * + .fm-pdp-desc-heading{margin-top:${line}px;}`
      + `${N} .fm-pdp-desc-rule{margin:0;height:${line}px;border:0;}`;
  };
  return blocks(size) + `@media (max-width:${PHONE_MAX}px){${blocks(phone)}}`;
}

/**
 * Studio › Style › Product page · buy card & details › "Notify me" signup box (BackInStockForm: the
 * back-in-stock and coming-soon signups). Each empty control emits nothing, so an untouched design keeps
 * the box's built-in look. Doubled classes outrank the Riso corner/colour-utility rules they replace.
 */
export function signupBoxCss(d: any): string {
  const A = `${S} div.fm-pdp-alert.fm-pdp-alert`;
  let css = "";
  if (has(d.pdpAlertBg)) css += `${A}{background:${clean(d.pdpAlertBg)};}`;
  if (has(d.pdpAlertBorderColor)) css += `${A}{border-color:${clean(d.pdpAlertBorderColor)};}`;
  if (has(d.pdpAlertBorderWidth)) css += `${A}{border-width:${num(d, "pdpAlertBorderWidth", 1, 0, 6)}px;border-style:solid;}`;
  if (has(d.pdpAlertRadius)) css += `${A}{border-radius:${num(d, "pdpAlertRadius", 0, 0, 32)}px !important;}`;
  if (has(d.pdpAlertPadding)) css += `${A}{padding:${num(d, "pdpAlertPadding", 16, 8, 48)}px;}`;
  if (has(d.pdpAlertHeadingColor)) css += `${A} p.fm-pdp-alert-heading{color:${clean(d.pdpAlertHeadingColor)};}`;
  if (has(d.pdpAlertFieldBorderColor)) css += `${A} input.fm-pdp-alert-input{border-color:${clean(d.pdpAlertFieldBorderColor)};}`;
  if (has(d.pdpAlertButtonBg)) css += `${A} button.fm-pdp-alert-btn{background:${clean(d.pdpAlertButtonBg)};}${A} button.fm-pdp-alert-btn:hover:not(:disabled){opacity:.85;}`;
  if (has(d.pdpAlertButtonText)) css += `${A} button.fm-pdp-alert-btn{color:${clean(d.pdpAlertButtonText)};}`;
  if (has(d.pdpAlertButtonBorderColor)) css += `${A} button.fm-pdp-alert-btn{border-color:${clean(d.pdpAlertButtonBorderColor)};}`;
  return css;
}

/**
 * Studio › Style › Product page · buy card & details › Extras & gift card fields: the inscription box
 * and the gift card recipient form (ProductOptions.tsx, `fm-pdp-field`). Each empty control emits
 * nothing, so an untouched design keeps the fields' built-in look.
 */
export function extraFieldsCss(d: any): string {
  const F = `${S} .fm-pdp-field.fm-pdp-field`;
  let css = "";
  if (has(d.pdpFieldBg)) css += `${F}{background:${clean(d.pdpFieldBg)};}`;
  if (has(d.pdpFieldText)) css += `${F}{color:${clean(d.pdpFieldText)};}`;
  if (has(d.pdpFieldBorderColor)) css += `${F}{border-color:${clean(d.pdpFieldBorderColor)};}`;
  if (has(d.pdpFieldBorderWidth)) css += `${F}{border-width:${num(d, "pdpFieldBorderWidth", 1, 0, 6)}px;border-style:solid;}`;
  if (has(d.pdpFieldRadius)) css += `${F}{border-radius:${num(d, "pdpFieldRadius", 0, 0, 24)}px !important;}`;
  if (has(d.pdpFieldFocusColor)) css += `${F}:focus{border-color:${clean(d.pdpFieldFocusColor)};}`;
  return css;
}

/**
 * Studio › Style › Product page · buy card & details › Enlarged photo viewer: the round "enlarge" button
 * on the main photo and the full-screen viewer it opens (PhotoLightbox.tsx: `fm-lightbox`, `fm-lightbox-btn`,
 * `fm-lightbox-count`). Each empty control emits nothing, so an untouched design keeps the built-in look.
 * Doubled classes outrank the Tailwind colour utilities they replace (hover included).
 */
export function photoViewerCss(d: any): string {
  const V = `${S} .fm-lightbox.fm-lightbox`;
  const B = `${S} .fm-lightbox-btn.fm-lightbox-btn`;
  let css = "";
  if (has(d.pdpViewerShade)) css += `${V}{background:${clean(d.pdpViewerShade)};}`;
  if (has(d.pdpViewerButtonBg)) css += `${B}{background:${clean(d.pdpViewerButtonBg)};}${B}:hover{opacity:.85;}`;
  if (has(d.pdpViewerButtonIcon)) css += `${B}{color:${clean(d.pdpViewerButtonIcon)};}`;
  if (has(d.pdpViewerButtonBorderColor)) css += `${B}{border-color:${clean(d.pdpViewerButtonBorderColor)};}`;
  if (d.pdpViewerButtonShape === "square") css += `${B}{border-radius:0 !important;}`;
  if (d.pdpViewerButtonShape === "photo") css += `[data-fm-store] [data-fm-enlarge][data-fm-enlarge][data-fm-enlarge]{inset:0;width:100%;height:100%;border:0;border-radius:0;background:none;backdrop-filter:none;box-shadow:none;cursor:zoom-in;}[data-fm-store] [data-fm-enlarge]:focus-visible{outline:3px solid currentColor;outline-offset:-6px;}[data-fm-store] [data-fm-enlarge] svg{display:none;}`;
  if (d.pdpViewerButtonShape === "soft") css += `${B}{border-radius:8px !important;}`;
  if (has(d.pdpViewerCountColor)) css += `${S} .fm-lightbox-count.fm-lightbox-count{color:${clean(d.pdpViewerCountColor)};}`;
  return css;
}

/**
 * The size, colour and edition choices (drop-down and buttons), shared by the product page and the quick view pop-up
 * (sizes and colours plan step 7), so both read the same Style › Product page › Edition choices controls.
 */
export function choiceCss(d: any, scope: string, tint: (key: string, fallback: string) => string = (key, fallback) => color(d || {}, key, fallback)): string {
  d = d || {};
  let css = "";
  css += `${scope} .fm-pdp-select{width:100%;min-height:48px;padding:0 14px;background:var(--surface);color:rgb(var(--fg-rgb));border:2px solid rgba(var(--border-rgb), 0.6);font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;}`;
  css += `${scope} .fm-pdp-select:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}`;
  css += `${scope} .fm-pdp-select[aria-invalid="true"]{border-color:var(--danger);}`;
  css += `${scope} .fm-pdp-select option{background:var(--surface);color:rgb(var(--fg-rgb));}`;
  // Edition buttons (Style › Product page · buy card & details › Edition choices; defaults = the original look).
  // The heading over "goes well with" (also over the bag's own suggestions), when the owner sets a size of their own.
  css += relatedHeadCss(d, scope);
  const chipActiveBg = tint("pdpChipActiveBg", "var(--active-bg)");
  const chipRadius = num(d, "pdpChipRadius", 0, 0, 32);
  css += `${scope} .fm-pdp-chip{min-height:44px;padding:0 16px;background:${tint("pdpChipBg", "transparent")};border:${num(d, "pdpChipBorderWidth", 2, 0, 6)}px solid ${tint("pdpChipBorderColor", "rgba(var(--border-rgb), 0.6)")};font-size:${num(d, "pdpChipTextSize", 11, 9, 18)}px;font-weight:${d.pdpChipCase === "none" ? 600 : 800};letter-spacing:${d.pdpChipCase === "none" ? "0" : ".16em"};text-transform:${d.pdpChipCase === "none" ? "none" : "uppercase"};color:${tint("pdpChipTextColor", "var(--muted)")};${chipRadius ? `border-radius:${chipRadius}px;` : ""}}`;
  css += `${scope} .fm-pdp-chip:hover{border-color:rgb(var(--fg-rgb));color:rgb(var(--fg-rgb));}`;
  css += `${scope} .fm-pdp-chip[aria-pressed="true"]{background:${chipActiveBg};border-color:${tint("pdpChipActiveBorder", chipActiveBg)};${d.pdpChipActiveBorder ? `box-shadow:inset 0 0 0 1px ${tint("pdpChipActiveBorder", chipActiveBg)};` : ""}color:${tint("pdpChipActiveText", "var(--active-fg)")};}`;
  // Sold out or not made: struck through and a dashed outline, never faded, so the size stays readable (sizes and colours
  // step 10: the faded word failed the contrast check in the starter walk).
  css += `${scope} .fm-pdp-chip[data-soldout="true"]{${d.pdpChipSoldOutStrike === false ? "" : "text-decoration:line-through;"}border-style:dashed;}`;
  // Colour dots (Style › Edition choices › Colour dots: size and shape; each starter sets its own, sizes and colours step 8).
  const dotSize = has(d.pdpSwatchSize) ? num(d, "pdpSwatchSize", 36, 24, 56) : 0;
  const dotRadius = d.pdpSwatchShape === "square" ? "2px" : d.pdpSwatchShape === "soft" ? "28%" : "";
  if (dotSize || dotRadius) css += `${scope} .fm-pdp-swatch{${dotSize ? `width:${dotSize}px;height:${dotSize}px;` : ""}${dotRadius ? `--pdp-swatch-radius:${dotRadius};` : ""}}`;
  return css;
}

export function productPageCss(design: any): string {
  const d = design || {};

  const outlineW = has(d.pdpCardBorderWidth) ? `${num(d, "pdpCardBorderWidth", 2, 0, 6)}px` : "var(--rp-outline-w, 2px)";
  const photoW = has(d.pdpPhotoBorderWidth) ? `${num(d, "pdpPhotoBorderWidth", 2, 0, 6)}px` : "var(--rp-outline-w, 2px)";
  const outline = "var(--rp-outline, rgb(var(--fg-rgb)))";
  // Style › Colour schemes › Product page buy card: while the buy card follows a scheme, the
  // scheme's colours (tokens on .fm-pdp-card, from schemeCss) replace the card's own colour controls.
  const schemed = Boolean(elementScheme(d, "buyCard"));
  const cardTint = (key: string, fallback: string) => (schemed ? fallback : color(d, key, fallback));
  const cardBorder = cardTint("pdpCardBorderColor", outline);
  const photoBorder = color(d, "pdpPhotoBorderColor", outline);
  const divider = color(d, "pdpCardDividerColor", "rgba(var(--border-rgb), 0.45)");
  const cardDivider = cardTint("pdpCardDividerColor", "rgba(var(--border-rgb), 0.45)");
  const shadow = cardTint("pdpCardShadowColor", "var(--accent)");
  const offset = num(d, "pdpCardShadowOffset", 8, 0, 16);
  const pad = num(d, "pdpCardPadding", 24, 8, 48);
  const metaFont = font(has(d.pdpMetaFont) ? d.pdpMetaFont : "DM Mono");
  const metaSize = num(d, "pdpMetaSize", 11, 8, 16);
  const chipSize = num(d, "pdpChipTextSize", 11, 9, 18);
  const metaColor = color(d, "pdpMetaColor", "var(--muted)");
  const titleFont = has(d.pdpTitleFont) ? font(d.pdpTitleFont) : "var(--heading-font, inherit)";
  const priceFont = has(d.pdpPriceFont) ? font(d.pdpPriceFont) : "var(--heading-font, inherit)";
  const titleCase = d.pdpTitleCase === "uppercase" || d.pdpTitleCase === "none" ? `text-transform:${d.pdpTitleCase};` : "";
  const tabBg = color(d, "pdpTabActiveBg", "var(--active-bg)");
  const tabText = color(d, "pdpTabActiveText", "var(--active-fg)");
  const panelBorder = color(d, "pdpPanelBorderColor", outline);
  const descWidth = num(d, "pdpPanelTextWidth", 65, 0, 160);
  const thumbActive = color(d, "pdpThumbActiveColor", "var(--accent)");
  const thumbSize = num(d, "pdpThumbSize", 64, 40, 160);
  const thumbGap = num(d, "pdpThumbGap", 10, 0, 24);
  const stockDot = color(d, "pdpStockColor", "var(--success)");

  let css = "";
  css += `${S} .fm-pdp-desc{max-width:${descWidth ? `${descWidth}ch` : "none"};}`;
  css += descriptionTextCss(d);
  css += `${S} .fm-pdp-meta{font-family:${metaFont};font-size:${metaSize}px;letter-spacing:.14em;text-transform:uppercase;color:${metaColor};}`;
  css += `${S} .fm-pdp-crumb{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:14px 0;border-bottom:1px solid ${divider};}`;
  css += `${S} .fm-pdp-crumb a{color:inherit;text-decoration:none;}`;
  css += `${S} .fm-pdp-crumb a:hover{color:var(--link-hover-color, var(--accent));}`;
  css += `${S} .fm-pdp-crumb [aria-current]{color:rgb(var(--fg-rgb));}`;

  // Photo column: thumbnail rail beside (side) or under (below) the framed photo.
  css += `${S} .fm-pdp-media{display:grid;gap:14px;align-items:start;grid-template-columns:minmax(0,1fr);}`;
  css += `${S} .fm-pdp-media[data-thumbs="side"]{grid-template-columns:${thumbSize + 12}px minmax(0,1fr);}`;
  css += `${S} .fm-pdp-rail{display:flex;gap:${thumbGap}px;overflow-x:auto;padding-bottom:2px;}`;
  css += `${S} .fm-pdp-media[data-thumbs="side"] .fm-pdp-rail{flex-direction:column;max-height:min(80vh, 760px);overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;}`;
  css += `${S} .fm-pdp-media[data-thumbs="below"] .fm-pdp-rail{order:2;}`;
  css += `${S} .fm-pdp-thumb{flex:none;width:${thumbSize}px;padding:0;overflow:hidden;background:var(--surface);border:2px solid rgba(var(--border-rgb), 0.5);opacity:.72;transition:opacity 140ms,border-color 140ms;}`;
  css += `${S} .fm-pdp-media[data-thumbs="side"] .fm-pdp-thumb{width:100%;}`;
  css += `${S} .fm-pdp-thumb:hover{opacity:1;}`;
  css += `${S} .fm-pdp-thumb[aria-current="true"]{opacity:1;border-color:${thumbActive};}`;
  css += `${S} .fm-pdp-frame{border:${photoW} solid ${photoBorder};}`;
  css += `${S} .fm-pdp-caption{display:flex;justify-content:space-between;gap:12px;padding:9px 12px;border:${photoW} solid ${photoBorder};border-top:0;}`;

  // The buy card.
  css += `${S} .fm-pdp-card{width:100%;background:${cardTint("pdpCardBg", "var(--surface)")};border:${outlineW} solid ${cardBorder};box-shadow:${offset}px ${offset}px 0 ${shadow};border-radius:var(--rp-card-radius, 0);}`;
  css += `${S} .fm-pdp-card-section{display:flex;flex-direction:column;gap:16px;padding:${pad}px;border-top:1px solid ${cardDivider};}`;
  css += `${S} .fm-pdp-card-section:first-child{border-top:0;}`;
  css += `${S} .fm-pdp-tag{display:inline-flex;align-items:center;gap:8px;padding:7px 12px;font-size:10px;font-weight:900;letter-spacing:.3em;text-transform:uppercase;line-height:1;}`;
  css += `${S} .fm-pdp-tag[data-style="filled"]{background:var(--badge-bg-primary, var(--accent));color:var(--badge-text-primary, var(--on-accent));}`;
  css += `${S} .fm-pdp-tag[data-style="outline"]{border:2px solid currentColor;color:rgb(var(--fg-rgb));}`;
  css += `${S} .fm-pdp-title{margin:0;font-family:${titleFont};font-weight:${has(d.headingWeight) ? Number(d.headingWeight) || 400 : 400};line-height:.98;overflow-wrap:anywhere;text-wrap:balance;color:${cardTint("pdpTitleColor", "rgb(var(--fg-rgb))")};${titleCase}}`;
  css += sizeRules(`${S} .fm-pdp-title`, num(d, "pdpTitleSize", 0, 0, 120), num(d, "pdpTitleSizeMobile", 0, 0, 96), "var(--pdp-title-auto, clamp(34px, 4.6vw, 62px))", PHONE_TITLE_SCALE, "var(--pdp-title-fit, 100vw)");
  // The title's word-fit cap measures the card section it sits in.
  css += `${S} .fm-pdp-card-section{container-type:inline-size;}`;
  css += `${S} .fm-pdp-price{font-family:${priceFont};font-weight:400;line-height:1;letter-spacing:.01em;font-variant-numeric:tabular-nums;color:${cardTint("pdpPriceColor", "rgb(var(--fg-rgb))")};}`;
  css += sizeRules(`${S} .fm-pdp-price`, num(d, "pdpPriceSize", 0, 0, 96), num(d, "pdpPriceSizeMobile", 0, 0, 80), "clamp(34px, 5vw, 60px)", PHONE_PRICE_SCALE);
  css += `${S} .fm-pdp-stock{display:inline-flex;align-items:center;gap:8px;}`;
  css += `${S} .fm-pdp-tagrow{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}`;
  css += `${S} .fm-pdp-stock::before{content:"";width:10px;height:10px;flex:none;background:${stockDot};}`;
  css += `${S} .fm-pdp-stock[data-state="out"]::before{background:var(--danger);}`;
  // Not on sale yet (coming soon, a launch countdown): the accent, never the in-stock green.
  css += `${S} .fm-pdp-stock[data-state="soon"]::before{background:var(--accent);}`;

  // Format chips, quantity and the square wishlist/share buttons.
  css += choiceCss(d, S, cardTint);
  css += `${S} .fm-pdp-qty{display:inline-flex;align-items:stretch;height:52px;flex:none;border:2px solid ${outline};}`;
  css += `${S} .fm-pdp-qty button{width:44px;display:grid;place-items:center;background:transparent;}`;
  css += `${S} .fm-pdp-qty button:hover:not(:disabled){background:var(--surface-2);}`;
  css += `${S} .fm-pdp-qty button:disabled{opacity:.3;}`;
  css += `${S} .fm-pdp-qty output{min-width:40px;display:grid;place-items:center;font-family:${metaFont};font-size:15px;border-inline:1px solid ${cardDivider};padding:0 .6em;white-space:nowrap;}`;
  css += `${S} .fm-pdp-sq{width:52px;height:52px;flex:none;display:grid;place-items:center;background:transparent;border:2px solid rgba(var(--border-rgb), 0.6);color:rgb(var(--fg-rgb));}`;
  // Sticky add-to-bag bar (pdpStickyBar): fixed to the bottom edge, in the page's own colours.
  css += `${S} .fm-pdp-sticky{position:fixed;left:0;right:0;bottom:0;z-index:40;padding:10px 16px calc(10px + env(safe-area-inset-bottom,0px));background:var(--surface);border-top:${outlineW} solid ${outline};}`;
  css += `${S} .fm-pdp-sticky-inner{max-width:1200px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;}`;
  css += `${S} .fm-pdp-sticky-text{display:flex;flex-direction:column;min-width:0;}`;
  css += `${S} .fm-pdp-sticky-title{font-family:${titleFont};font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:rgb(var(--fg-rgb));}`;
  css += `${S} .fm-pdp-sticky-price{font-family:${priceFont};color:${color(d, "pdpPriceColor", "rgb(var(--fg-rgb))")};}`;
  css += `${S} .fm-pdp-sticky-btn{flex:none;min-height:44px;display:inline-flex;align-items:center;gap:8px;padding:0 20px;font-size:11px;${d.buttonUppercase === false ? "font-weight:600;letter-spacing:0;text-transform:none;font-size:14px;" : "font-weight:900;letter-spacing:.2em;text-transform:uppercase;"}}`;
  css += `${S} .fm-pdp-sticky-inner{flex-wrap:wrap;gap:8px;}${S} .fm-pdp-sticky-inner>div:first-child{flex:1 1 9rem;}${S} .fm-pdp-sticky-btn{max-width:100%;white-space:normal;overflow-wrap:anywhere;justify-content:center;}${S} .fm-pdp-sticky .fm-pdp-meta{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}`;
  css += `@media (max-width:520px){${S} .fm-pdp-sticky-inner:has(.fm-pdp-qty)>div:first-child{flex-basis:100%;}${S} .fm-pdp-sticky-btn{flex:1 1 7rem;padding:6px 10px;letter-spacing:.08em;}${S} .fm-pdp-sticky .fm-pdp-qty{height:48px;}}`;
  css += `@media (min-width:${PHONE_MAX + 1}px){${S} .fm-pdp-sticky-phone{display:none;}}`;
  // "Buy it now" (pdpShowBuyNow): full-width second button, outlined in the page's text colour.
  css += `${S} .fm-pdp-buynow{display:flex;width:100%;min-height:48px;margin-top:10px;align-items:center;justify-content:center;font-size:10px;font-weight:900;letter-spacing:.3em;background:transparent;color:rgb(var(--fg-rgb));border:${outlineW} solid ${outline};cursor:pointer;}`;
  css += `${S} .fm-pdp-buynow:hover{background:rgb(var(--fg-rgb));color:var(--surface);}`;
  css += `${S} .fm-pdp-sq:hover{border-color:rgb(var(--fg-rgb));}`;
  // Share menu (plan 27.7): the share button opens a short list of sites plus Copy link, in the page's own colours.
  css += `${S} .fm-pdp-share{position:relative;display:inline-flex;}`;
  css += `${S} .fm-pdp-share-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:30;min-width:190px;display:flex;flex-direction:column;padding:6px 0;background:var(--surface);color:rgb(var(--fg-rgb));border:2px solid rgba(var(--border-rgb), 0.6);box-shadow:0 8px 24px rgba(var(--fg-rgb), 0.12);}`;
  css += `${S} .fm-pdp-share-menu a,${S} .fm-pdp-share-menu button{display:flex;align-items:center;gap:10px;min-height:40px;padding:0 14px;font-size:14px;text-align:left;background:transparent;color:inherit;text-decoration:none;border:0;cursor:pointer;}`;
  css += `${S} .fm-pdp-share-menu a:hover,${S} .fm-pdp-share-menu a:focus-visible,${S} .fm-pdp-share-menu button:hover,${S} .fm-pdp-share-menu button:focus-visible{background:var(--surface-2);outline:none;}`;
  css += signupBoxCss(d);
  css += extraFieldsCss(d);
  css += photoViewerCss(d);

  // Details: tabs + bordered panel, catalogue-record specs.
  css += `${S} .fm-pdp-tabs [role="tablist"]{display:flex;flex-wrap:wrap;}`;
  css += `${S} .fm-pdp-tab{min-height:48px;padding:0 22px;margin-right:-2px;background:transparent;border:2px solid rgba(var(--border-rgb), 0.6);border-bottom:0;font-size:10px;font-weight:900;letter-spacing:.28em;text-transform:uppercase;color:var(--muted);}`;
  css += `${S} .fm-pdp-tab:hover{color:rgb(var(--fg-rgb));}`;
  css += `${S} .fm-pdp-tab[aria-selected="true"]{background:${tabBg};border-color:${tabBg};color:${tabText};}`;
  css += `${S} .fm-pdp-panel{border:${outlineW} solid ${panelBorder};padding:${pad}px;}`;
  css += `${S} .fm-pdp-record{display:grid;grid-template-columns:minmax(110px,190px) minmax(0,1fr);margin:0;}`;
  css += `${S} .fm-pdp-record dt,${S} .fm-pdp-record dd{margin:0;padding:11px 0;border-top:1px solid ${divider};}`;
  css += `${S} .fm-pdp-record dt{padding-right:12px;font-size:9px;font-weight:800;letter-spacing:.3em;text-transform:uppercase;line-height:1.6;color:var(--muted);}`;
  css += `${S} .fm-pdp-record dd{white-space:pre-line;font-family:${metaFont};font-size:14px;line-height:1.5;color:rgb(var(--fg-rgb));}`;
  css += `${S} .fm-pdp-record dt:first-of-type,${S} .fm-pdp-record dd:first-of-type{border-top:0;}`;

  css += `@media (max-width:${PHONE_MAX}px){`
    + `${S} .fm-pdp-media[data-thumbs="side"]{grid-template-columns:minmax(0,1fr);}`
    + `${S} .fm-pdp-media[data-thumbs="side"] .fm-pdp-rail{flex-direction:row;max-height:none;overflow-x:auto;overflow-y:hidden;order:2;}`
    + `${S} .fm-pdp-media[data-thumbs="side"] .fm-pdp-thumb{width:${thumbSize}px;}`
    + `${S} .fm-pdp-card-section,${S} .fm-pdp-panel{padding:${Math.min(pad, 18)}px;}`
    + `${S} .fm-pdp-record{grid-template-columns:minmax(0,1fr);}`
    + `${S} .fm-pdp-record dd{border-top:0;padding-top:2px;}`
    + `}`;
  // Thumbnails on several rows (pdpThumbWrap): a rail under the photo becomes a grid exactly as wide as
  // the photo. As many columns fit as the thumbnail size allows, then they stretch to share the width
  // evenly, so the last column lines up with the photo's right edge (no empty strip on the right).
  // On phones the "beside" rail moves under the photo too, so it becomes the same grid there.
  if (d.pdpThumbWrap === true) {
    const grid = `display:grid;grid-template-columns:repeat(auto-fill,minmax(min(${thumbSize}px,100%),1fr));overflow:visible;`;
    const cell = `width:100%;`;
    css += `${S} .fm-pdp-media[data-thumbs="below"] .fm-pdp-rail{${grid}}${S} .fm-pdp-media[data-thumbs="below"] .fm-pdp-thumb{${cell}}`;
    css += `@media (max-width:${PHONE_MAX}px){${S} .fm-pdp-media[data-thumbs="side"] .fm-pdp-rail{${grid}}${S} .fm-pdp-media[data-thumbs="side"] .fm-pdp-thumb{${cell}}}`;
  }
  if (d.pdpDetailLines === "thin") css += thinLinesCss();
  css += phoneThumbsCss(d, thumbSize, thumbGap);
  // Smallest text on phones (Style › Small print › Smallest text on phones): the book page's small labels
  // (tabs, tag, meta lines, chips, detail names, buy-now) never go below it, with tighter tracking so they still fit.
  const floor = phoneMinText(d);
  if (floor) {
    const at = (px: number) => `${Math.max(px, floor)}px`;
    css += `@media (max-width:${PHONE_MAX}px){`
      + `${S} .fm-pdp-tab{font-size:${at(10)};letter-spacing:.2em;padding:0 16px;}`
      + `${S} .fm-pdp-tag{font-size:${at(10)};letter-spacing:.22em;}`
      + `${S} .fm-pdp-meta{font-size:${at(metaSize)};}`
      + `${S} .fm-pdp-chip{font-size:${at(chipSize)};}`
      + `${S} .fm-pdp-record dt{font-size:${at(9)};letter-spacing:.2em;}`
      + `${S} .fm-pdp-buynow{font-size:${at(10)};letter-spacing:.22em;}`
      + `${S} .fm-pdp-sticky-btn{font-size:${at(11)};}`
      + `}`;
  }
  // Add to bag + wishlist + share on one line on phones (full-width Add to bag only, `.fm-pdp-cta`): the
  // button shares the row with the square buttons instead of pushing Share onto a line of its own, and a
  // quantity stepper sits on the line above. Computers keep the wrapping flex row.
  css += `@media (max-width:${PHONE_MAX}px){`
    + `${S} .fm-pdp-cta{display:grid;grid-template-columns:minmax(0,1fr);}`
    + `${S} .fm-pdp-cta[data-icons="1"]{grid-template-columns:minmax(0,1fr) 52px;}`
    + `${S} .fm-pdp-cta[data-icons="2"]{grid-template-columns:minmax(0,1fr) 52px 52px;}`
    + `${S} .fm-pdp-cta>*{min-width:0;}`
    + `${S} .fm-pdp-cta>.fm-pdp-qty{grid-column:1/-1;justify-self:start;}`
    // Style › Product page › "Quantity beside the button on phones" (24 December 2026).
    + (d?.pdpQtyBesideCta === true ? `${S} .fm-pdp-cta:not([data-icons="1"],[data-icons="2"]):has(>.fm-pdp-qty){grid-template-columns:auto minmax(0,1fr);gap:12px;}${S} .fm-pdp-cta:not([data-icons="1"],[data-icons="2"])>.fm-pdp-qty{grid-column:auto;}` : "")
    + `}`;
  // Thumbnails that fill the strip edge to edge (pdpThumbFill, on by default): ThumbStrip measures the strip
  // and sets data-fill, --thumb-cols and --thumb-h (thumbStrip.ts). Each thumbnail takes an equal share of
  // the row; every thumbnail keeps the same height, and a short last row stretches (data-last-row="stretch"),
  // sits left or is centred. Without data-fill (prerendered HTML, a strip beside the photo) nothing changes.
  const fill = `${S} .fm-pdp-media[data-thumbs] .fm-pdp-rail[data-fill]`;
  const share = `calc((100% - (var(--thumb-cols) - 1) * ${thumbGap}px) / var(--thumb-cols))`;
  css += `${fill}{display:flex;flex-direction:row;max-height:none;}`;
  css += `${fill} .fm-pdp-thumb{width:auto;min-width:0;height:var(--thumb-h);aspect-ratio:auto !important;}`;
  css += `${fill}[data-fill="line"]{flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;}`;
  css += `${fill}[data-fill="line"] .fm-pdp-thumb{flex:0 0 ${share};}`;
  css += `${fill}[data-fill="wrap"]{flex-wrap:wrap;overflow:visible;}`;
  css += `${fill}[data-fill="wrap"] .fm-pdp-thumb{flex:1 1 ${share};max-width:100%;}`;
  css += `${fill}[data-last-row="left"] .fm-pdp-thumb,${fill}[data-last-row="center"] .fm-pdp-thumb{flex-grow:0;}`;
  css += `${fill}[data-last-row="center"]{justify-content:center;}`;
  css += productPageLayoutCss(d);
  return css;
}

/**
 * Style › Product details tabs › Lines and boxes (`pdpDetailLines`, 23 December 2026): "thin" folds the details as plain
 * rows between hairlines, in sentence case with no icons, and draws the quantity box in the same thin line. "" keeps the
 * outlined boxes. The half-and-half design puts the details beside the photo, so there they line up with the buy card.
 */
function thinLinesCss(): string {
  const T = `${S}${S}`;
  const line = "1px solid rgba(var(--border-rgb), 1)";
  return `${T} .fm-pdp-panel{border:0;border-bottom:${line};border-radius:0;}`
    + `${T} .fm-pdp-panel:first-of-type{border-top:${line};}`
    + `${T} .fm-pdp-panel > button{padding-inline:0;text-transform:none;letter-spacing:0;font-size:15px;font-weight:600;}`
    + `${T} .fm-pdp-panel > button svg:first-child{display:none;}`
    + `${T} .fm-pdp-panel > div{padding-inline:0;}`
    + `${T} .fm-pdp-qty{border:${line};}`
    + `@media ${PDP_WIDE}{${T} [data-pdp-layout="split"] .fm-pdp-info .fm-pdp-panel{margin-inline:56px;}}`;
}

/**
 * Style › Book page · photos & layout › Thumbnails on phones (`pdpThumbsPhone`). "" = same as on a computer
 * (nothing emitted); "row" = one line that scrolls sideways even when Thumbnails on several rows is on;
 * "hidden" = no thumbnails on phones (shoppers swipe the photo). Comes after the several-rows and fill rules
 * so it wins over both, only below the phone breakpoint.
 */
export function phoneThumbsCss(d: any, thumbSize = 64, thumbGap = 10): string {
  const mode = d?.pdpThumbsPhone;
  const rail = `${S} .fm-pdp-media[data-thumbs] .fm-pdp-rail`;
  if (mode === "hidden") return `@media (max-width:${PHONE_MAX}px){${rail}{display:none !important;}}`;
  if (mode !== "row") return "";
  const share = `calc((100% - (var(--thumb-cols) - 1) * ${thumbGap}px) / var(--thumb-cols))`;
  return `@media (max-width:${PHONE_MAX}px){`
    + `${rail},${rail}[data-fill][data-fill]{display:flex;flex-direction:row;flex-wrap:nowrap;max-height:none;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;}`
    + `${rail} .fm-pdp-thumb{flex:none;width:${thumbSize}px;}`
    + `${rail}[data-fill][data-fill] .fm-pdp-thumb{flex:0 0 ${share};width:auto;max-width:none;}`
    + `}`;
}

/** Google Fonts the product-page controls may ask for. */
export const productPageFontNames = (d: any): string[] =>
  [d?.pdpTitleFont, d?.pdpPriceFont, d?.pdpMetaFont, d?.pdpDescFont, d?.pdpDescHeadingFont].filter(Boolean).map(String);

/**
 * Product page designs (frame designs, 26 November 2026): the same parts (photos, buy card, details) laid out five
 * ways, so two starters never share a product page. Empty (every existing shop) is the boxed buy card as it always was.
 *   - "open":      big photos on the left, the details beside them with no box around them.
 *   - "hero":      one wide photo across the page, the details centred underneath.
 *   - "editorial": words first: a huge title and the details, then the photos below, like a magazine page.
 *   - "split":     the screen halved: the photo fills one side, the details sit on a tinted panel on the other.
 *   - "market":    the open page made soft (Larder, 30 November 2026): a rounded photo with rounded thumbnails, the label
 *                  and price in the accent colour, pill quantity and choices, the delivery line on a tinted card and the
 *                  details as plain ruled rows.
 */
export const PDP_LAYOUTS = ["", "open", "hero", "editorial", "split", "market", "quiet", "gallery", "mosaic", "stack", "panels", "band", "counter", "scene", "halves"] as const;
export type PdpLayout = (typeof PDP_LAYOUTS)[number];
export const PDP_LAYOUT_OPTIONS: { value: PdpLayout; label: string }[] = [
  { value: "", label: "Buy card: photo beside a boxed buy card (default)" },
  { value: "open", label: "Open: big photos, details beside them with no box" },
  { value: "hero", label: "Wide photo: one photo across the page, details centred below" },
  { value: "editorial", label: "Magazine: huge title and details first, photos below" },
  { value: "split", label: "Half and half: photo on one side, details on a tinted panel" },
  { value: "market", label: "Market: rounded photos, soft labels, plain ruled details" },
  { value: "quiet", label: "Quiet: a big photo, a slim column of plain small words, a calm price and ruled details" },
  { value: "gallery", label: "Gallery: photos from the edge of the screen, a slim column beside them (looks best with Photo grid)" },
  { value: "mosaic", label: "Mosaic: photos two across with a wide one between, the price on the name's line (looks best with photos one below the other)" },
  { value: "stack", label: "Tall page: wide photos one under another, the details in view beside them (looks best with photos one below the other)" },
  { value: "panels", label: "Panels: the photo between the name and the price, the choices and the button in one wide row under them" },
  { value: "band", label: "Colour band: the photo stands on the product's own colour, a very large word behind it" },
  { value: "counter", label: "Counter: the name across the page, the photo standing on a bar with everything to buy it" },
  { value: "scene", label: "Room: the photo across the page, or the product standing in a room of its own colour" },
  { value: "halves", label: "Two halves: the photo fills one half of the screen, each choice is a line in the other" },
];
export function productPageLayout(d: any): PdpLayout {
  return (PDP_LAYOUTS as readonly string[]).includes(d?.pdpLayout) ? d.pdpLayout : "";
}

/**
 * Where the photos sit on a computer (Studio › Product page › Photos and buying › Layout), whichever design is on:
 * beside the details, or "top": one big photo across the page with the details under it.
 */
export const photosOnTop = (d: any): boolean => d?.productContentPosition === "below";

/** Computers wide enough for the two-column product page (Tailwind's lg). */
const PDP_WIDE = "(min-width:1024px)";

/** The designs whose photos start at the screen's edge under the header, beside a slim plain column that stays in view. */
const EDGE_LAYOUTS = ["gallery", "mosaic", "stack"] as const;
export const photosFromEdge = (d: any): boolean => (EDGE_LAYOUTS as readonly string[]).includes(productPageLayout(d));

/**
 * 24 and 25 December 2026. Nothing in capitals, no boxes.
 *   - "gallery": a big square then two upright photos, any more under both columns.
 *   - "mosaic":  photos two across, every third one wide; the price on the name's line, a filled choice, ruled details.
 *   - "stack":   wide photos one under another, two thirds of the page; quiet details with no lines.
 */
function screenEdgeCss(layout: (typeof EDGE_LAYOUTS)[number], whole = false): string {
  const Q = `${S} [data-pdp-layout="${layout}"][data-pdp-layout]`;
  const W = `${S} [data-pdp-page="${layout}"][data-pdp-page]`;
  const gallery = layout === "gallery", mosaic = layout === "mosaic";
  const gap = "var(--page-gap, 16px)";
  const side = "var(--page-side, 24px)";
  const line = "1px solid rgba(var(--border-rgb), 1)";
  const wide = `@media ${PDP_WIDE}`;
  const plain = "text-transform:none;letter-spacing:0;";
  const space = gallery ? 32 : mosaic ? 28 : 24, label = gallery ? 120 : mosaic ? 112 : 104, button = gallery ? 56 : mosaic ? 54 : 50;
  const common = `${W}{padding:0 0 ${side};}${W} > .fm-pdp-crumb,${W} > button{margin-inline:${side};}`
    + `${W} [data-photos="grid"],${W} .fm-pdp-wide{gap:${gap};}`
    + `${W} .fm-pdp-frame{border:0;border-radius:0;}`
    + `${Q} .fm-pdp-frame img{object-fit:cover;}`
    + `${Q} .fm-pdp-card-section,${Q} .fm-pdp-card-section:first-child{border-top:0;padding:0;gap:${space}px;align-items:stretch;}${Q} .fm-pdp-card{display:flex;flex-direction:column;gap:${space}px;}${Q} .fm-pdp-card > .fm-pdp-card-section:first-child:has(.fm-pdp-title):not(:has(.fm-pdp-price)){margin-bottom:${mosaic ? 0 : -18}px;}`
    + `${Q} .fm-pdp-photos{max-width:var(--pdp-photo-max, none);}`
    + `${Q} .fm-pdp-price{font-family:var(--body-font, inherit);font-size:var(--pdp-price-size, 24px);line-height:1.3;}`
    + `${Q} .fm-pdp-desc-text{font-size:inherit;line-height:1.5;color:inherit;}`
    + `${Q} :is(.fm-pdp-meta,.fm-pdp-stock,.fm-pdp-tax-note,.fm-pdp-detail),${Q} :is(.fm-pdp-meta,.fm-pdp-stock,.fm-pdp-tax-note) *{${plain}font-family:inherit;}`
    + `${Q} .fm-pdp-tag{padding:0;border:0;background:none;color:inherit;font-weight:400;font-size:15px;${plain}}${Q} .fm-pdp-tag svg{display:none;}`
    + `${Q} .fm-pdp-chip{${plain}font-weight:400;}`
    + `${Q} .fm-pdp-cta .fm-pdp-qty{height:${button}px;border:${line};}${Q} .fm-pdp-qty output{border-inline:0;font-family:inherit;font-size:inherit;}`
    + `${Q} .custom-btn,${Q} .custom-btn *{${plain}font-size:1em;font-weight:${gallery ? 500 : 600};}${Q} .custom-btn{min-height:${button}px;}`
    + `${Q} .fm-pdp-record{display:grid;grid-template-columns:${label}px minmax(0,1fr);gap:0;border:0;}`
    + `${Q} .fm-pdp-record :is(dt,dd){margin:0;padding:12px 0;border:0;border-top:${line};background:none;font:inherit;font-size:1em;line-height:1.5;text-align:left;${plain}}`
    + `${Q} .fm-pdp-record dt{color:var(--text-muted, rgba(var(--fg-rgb), .7));}${Q} .fm-pdp-record dd{color:inherit;}`
    + `${Q} .fm-pdp-panel{border:0;border-bottom:${line};border-radius:0;}${Q} .fm-pdp-panel > button{padding-inline:0;font-size:1em;font-weight:500;${plain}}`;
  if (gallery) return common
    + `${Q} .fm-pdp-title{line-height:.98;letter-spacing:-.035em;}`
    + `${Q} .fm-pdp-frame{aspect-ratio:4/5;}${Q} .fm-pdp-frame[data-photo-at="0"]{aspect-ratio:1;}`
    + `${W} .fm-pdp-wide{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:${gap};}`
    + `${W} .fm-pdp-wide .fm-pdp-frame{aspect-ratio:auto;height:clamp(420px, 68vw, 1100px);}`
    + `${W} .fm-pdp-wide .fm-pdp-frame:last-child:nth-child(odd){grid-column:1/-1;}`
    + `${W} .fm-pdp-wide img{object-fit:cover;}`
    + `${wide}{${Q}.fm-pdp-grid{margin-top:0;grid-template-columns:minmax(0,1fr) minmax(320px,440px);gap:min(80px, 6vw);padding-right:${side};}${Q} .fm-pdp-info{padding-top:24px;top:var(--fm-header-offset, 0px);}}`
    + `@media (max-width:1023px){${Q}.fm-pdp-grid{margin-top:0;gap:28px;}${Q} .fm-pdp-info{padding:0 ${side};}}`
    + `@media (max-width:${PHONE_MAX}px){${Q} .fm-pdp-frame[data-photo-at="0"]{aspect-ratio:4/5;}${W} .fm-pdp-wide .fm-pdp-frame{height:auto;aspect-ratio:4/5;}${W} .fm-pdp-wide{margin-top:56px;grid-template-columns:minmax(0,1fr);}}`;
  return common
    + `${Q} .fm-pdp-title{line-height:${mosaic ? "1" : "1.16"};letter-spacing:${mosaic ? "-.03em" : "-.02em"};text-wrap:balance;}`
    // The name and the price share the first line.
    // They are two blocks the owner can move, so the price is lifted beside the name only while it comes right after it,
    // and the name keeps room for it. A sale price (it brings the old price and a saving) and a long one ("CA$ 18.00 / m") keeps its own line.
    + (mosaic ? `${Q} .fm-pdp-card-section:has(.fm-pdp-title):has(+ .fm-pdp-card-section .fm-pdp-price[translate="no"]:only-child:not([data-long])){padding-right:120px;}`
      + `${Q} .fm-pdp-card-section:has(.fm-pdp-title) + .fm-pdp-card-section [data-section="colors"]:has(.fm-pdp-price[translate="no"]:only-child:not([data-long])){margin-top:calc(-${space}px - var(--pdp-price-size, 24px) * 1.3);justify-content:flex-end;}` : "")
    + (mosaic ? `${Q} .fm-pdp-record dt{color:inherit;font-weight:600;}` : `${Q} .fm-pdp-record :is(dt,dd){padding:3px 0;border-top:0;}`)
    + `${Q} .fm-pdp-meta{color:${mosaic ? "inherit" : "var(--text-muted, rgba(var(--fg-rgb), .7))"};font-size:1em;${mosaic ? "font-weight:600;" : ""}}`
    // Photos shown whole on the tile colour, whatever their shape (a tall product in a wide place).
    + (whole ? `${Q} .fm-pdp-frame{background:var(--surface);}${Q} .fm-pdp-frame.fm-pdp-frame img{object-fit:contain;}` : "")
    + `${Q} .fm-pdp-choice-photo{width:104px;padding:0;}${Q} .fm-pdp-choice-photo img{aspect-ratio:1;margin-bottom:6px;border-radius:min(var(--btn-radius, 0px), 12px);}`
    + `${W} [data-photos]{gap:${gap};}`
    + `${wide}{`
    + (mosaic ? `${W} [data-photos="stack"],${W} [data-photos="grid"]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));}${Q} [data-photos] > .fm-pdp-frame{margin:0;grid-column:auto;aspect-ratio:3/4;}${Q} [data-photos] > .fm-pdp-frame:nth-child(3n){grid-column:1/-1;aspect-ratio:3/2;}`
        + `${Q} [data-photos] > .fm-pdp-frame:last-of-type:nth-child(3n+1){grid-column:1/-1;aspect-ratio:3/2;}`
        + `${Q}.fm-pdp-grid{margin-top:0;grid-template-columns:minmax(0,1fr) 472px;gap:0;}${Q} .fm-pdp-info{padding:24px ${side} 0;top:var(--fm-header-offset, 0px);}`
      : `${W} [data-photos="stack"],${W} [data-photos="grid"]{display:grid;grid-template-columns:minmax(0,1fr);}${Q} [data-photos] > .fm-pdp-frame{margin:0;grid-column:auto;aspect-ratio:4/3;}`
        + `${W}{padding-inline:${side};}${Q}.fm-pdp-grid{margin-top:0;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:${gap};}${Q} .fm-pdp-info{padding-left:16px;top:calc(var(--fm-header-offset, 0px) + 20px);}`)
    + `}`
    + `@media (max-width:1023px){${Q}.fm-pdp-grid{margin-top:0;gap:${mosaic ? 22 : 20}px;}${Q} .fm-pdp-info{padding:0 ${side};}`
    + `${W} [data-photos="stack"]{gap:6px;}${Q} [data-photos="stack"] > .fm-pdp-frame{width:min(${mosaic ? 87 : 94}vw, 520px);aspect-ratio:${mosaic ? "3/4" : "4/5"};}${mosaic ? "" : `${Q} [data-photos="stack"] > .fm-pdp-frame + .fm-pdp-frame{width:min(123vw, 720px);}`}}`;
}

/** "Panels" (29 December 2026): the whole page is ruled panels. Not while the photos are chosen to sit across the top. */
export const panelsOn = (d: any): boolean => productPageLayout(d) === "panels" && !photosOnTop(d);

/** The full-width designs whose parts are drawn in named groups (BookDetail.tsx › groupedParts), their look in styles/page-looks.css. */
const GROUPED = ["band", "counter", "scene", "halves"];
export const groupedLayout = (d: any): string => (GROUPED.includes(productPageLayout(d)) && !photosOnTop(d) ? productPageLayout(d) : "");
/** The design the page is drawn in: a grouped one steps aside when the owner puts the details under one big photo. */
export const drawnLayout = (d: any): string => (GROUPED.includes(productPageLayout(d)) ? groupedLayout(d) : productPageLayout(d));

/** The lines are the gaps between the panels, the line colour showing through (as on the wall, styles/page-parts.css). */
function panelsCss(d: any): string {
  const Q = `${S} [data-pdp-layout="panels"][data-pdp-layout]`, W = `${S} [data-pdp-page="panels"][data-pdp-page][data-pdp-page]`;
  const line = "var(--wall-line, 1.5px)", ink = "rgb(var(--fg-rgb))", paper = "var(--bg-color)";
  const wide = `@media ${PDP_WIDE}`, narrow = "@media (max-width:1023px)";
  // Each block sits in a wrapper that takes no space (the page's own blocks can be moved in the designer).
  const row = `:is(.fm-pn-bar,.fm-pn-bar > [data-fm-block])`;
  const big = "font-family:var(--heading-font);font-weight:var(--rp-heading-weight, 700);letter-spacing:0;text-transform:none;line-height:1;";
  const tall = "clamp(520px, calc(100svh - var(--starts-at, var(--fm-header-offset, 64px)) - 104px), 820px)";
  return `${W}{max-width:none;padding:0;}${W} > :is(.fm-pdp-crumb,button){margin-inline:24px;}`
    + `${Q}.fm-pdp-grid{--pn-h:${tall};margin:0;gap:0;align-items:stretch;border-bottom:${line} solid ${ink};}`
    + `${Q} .fm-pdp-info,${Q} .fm-pdp-card{display:contents;}`
    + `${Q} .fm-pdp-photos{max-width:none;margin:0;justify-self:stretch;}${Q} .fm-pdp-frame{border:0;border-radius:0;box-shadow:none;background:transparent;}`
    + `${Q} .fm-pn-side{container-type:inline-size;background:${paper};}${Q} .fm-pn-side > div{display:flex;flex-direction:column;justify-content:space-between;gap:24px;padding:24px;}`
    + `${Q} .fm-pn-top,${Q} .fm-pn-foot{display:flex;flex-direction:column;align-items:stretch;gap:20px;min-width:0;}`
    + `${Q} .fm-pdp-title{line-height:.88;letter-spacing:0;text-wrap:wrap;}${Q} .fm-pdp-price{${big}}`
    + `${Q} .fm-pdp-record{margin:0;display:grid;grid-template-columns:minmax(64px, 84px) minmax(0,1fr);gap:10px 12px;font-size:15px;line-height:1.4;}${Q} .fm-pdp-record > :is(dt,dd){margin:0;padding:0;border:0;font-family:inherit;font-size:inherit;font-weight:400;letter-spacing:0;text-transform:none;text-align:start;overflow-wrap:anywhere;}${Q} .fm-pdp-record > dt{color:var(--text-muted, inherit);}`
    + `${Q} .fm-pdp-desc-text{color:var(--text-muted, inherit);line-height:1.5;}`
    // The row under the photo: the choices share it with the button, each cell as wide as the next.
    + `${Q} .fm-pn-bar{display:flex;flex-wrap:wrap;gap:${line};border-top:${line} solid ${ink};background:${ink};}`
    + `${Q} ${row} > :not([data-fm-block]){flex:1 0 100%;min-width:0;padding:20px 24px;background:${paper};}${Q} .fm-pn-bar :is(.fm-pn-choose,.fm-pn-buy):not([data-fm-block]){padding:0;background:none;}${Q} .fm-pn-choose{display:flex;}${Q} .fm-pn-choose > *{flex:1;min-width:0;}${Q} .fm-pn-choose:empty{display:none;}`
    + `${Q} .fm-pn-options{display:flex;flex-direction:column;gap:${line};height:100%;}${Q} .fm-pn-option{flex:1;display:flex;align-items:stretch;gap:${line};}`
    + `${Q} .fm-pn-label{flex:none;display:flex;align-items:center;width:120px;padding:0 24px;background:${paper};font-size:15px;}${Q} .fm-pn-error{padding:12px 24px;background:${paper};color:var(--danger);font-size:15px;font-weight:600;}`
    + `${Q} .fm-pn-cells{flex:1;min-width:0;container-type:inline-size;display:grid;grid-template-columns:repeat(var(--n), minmax(0,1fr));gap:${line};}`
    + `${Q} .fm-pn-cells > .fm-pdp-chip{${big}min-width:0;min-height:104px;padding:4px;border:0;border-radius:0;box-shadow:none;background:${paper};color:${ink};font-size:max(16px, min(44px, calc(100cqi / var(--n) / (var(--word) * var(--wall-letter, .72) + .6))));}`
    + `${Q} .fm-pn-cells > .fm-pdp-chip:last-child:nth-child(odd):not(:nth-child(-n + 8)){grid-column-end:-1;}`
    + `${Q} .fm-pn-cells > .fm-pdp-chip[aria-pressed="true"]{background:${color(d, "pdpChipActiveBg", ink)};color:${color(d, "pdpChipActiveText", paper)};}`
    + `${Q} .fm-pn-cells > .fm-pdp-chip[data-soldout="true"] > span{opacity:.55;}${Q} .fm-pn-cells > .fm-pdp-chip:focus-visible{outline:3px solid var(--accent);outline-offset:-6px;}`
    + `${Q} .fm-pdp-select{min-height:104px;height:100%;border:0;padding:0 24px;background:${paper};font-size:17px;font-weight:600;letter-spacing:0;text-transform:none;}`
    + `${Q} .fm-pn-buy{display:flex;flex-wrap:nowrap;gap:${line};}${Q} .fm-pn-buy:empty{display:none;}`
    + `${Q} .fm-pn-buy > :is(.custom-btn,[data-section="buttons"]){${big}flex:1;min-width:0;min-height:104px;padding:8px 16px;font-size:min(44px, 8vw);}${Q} .fm-pn-buy > [data-section="buttons"]:not(.custom-btn){background:${paper};color:${ink};opacity:1;}${Q} .fm-pn-buy > .custom-btn.custom-btn *{font:inherit;letter-spacing:0;text-transform:none;}`
    + `${Q} .fm-pn-buy > :is(.fm-pdp-qty,.fm-pdp-sq){height:auto;border:0;background:${paper};}${Q} .fm-pn-buy > .fm-pdp-sq{width:72px;}${Q} .fm-pdp-qty output{border:0;}`
    + `${W} > .fm-pn-below{margin:0;padding:48px 24px 64px;}`
    + `${wide}{${Q}.fm-pdp-grid{grid-template:"name photo words" auto "bar bar bar" auto / clamp(240px, 21vw, 300px) minmax(0,1fr) clamp(240px, 21vw, 300px);column-gap:${line};background:${ink};}`
    + `${Q} .fm-pdp-photos{grid-area:photo;background:${paper};}${Q} .fm-pn-name{grid-area:name;}${Q} .fm-pn-words{grid-area:words;}${Q} .fm-pn-bar{grid-area:bar;}${Q} .fm-pdp-info > :not(.fm-pdp-card){grid-column:1/-1;margin:0;padding:24px;background:${paper};}`
    + `${Q} .fm-pn-side > div{position:sticky;top:var(--fm-header-offset, 0px);min-height:var(--pn-h);}`
    + `${Q} .fm-pdp-media{position:relative;display:flex;flex-direction:column;align-items:stretch;height:100%;min-height:var(--pn-h);}${Q} .fm-pdp-media > figure{flex:1;display:flex;flex-direction:column;}${Q} .fm-pdp-media > figure > .fm-pdp-frame{flex:1;}${Q} .fm-pdp-media[data-thumbs] > .fm-pdp-rail{position:absolute;z-index:5;left:16px;bottom:16px;display:flex;flex-direction:row;max-width:calc(100% - 32px);max-height:none;}${Q} .fm-pdp-media[data-thumbs] > .fm-pdp-rail > .fm-pdp-thumb{width:52px;background:${paper};opacity:1;}`
    + `${Q} [data-photos="stack"] > .fm-pdp-frame{height:var(--pn-h);margin:0;}${Q} [data-photos="stack"] > .fm-pdp-frame + .fm-pdp-frame{border-top:${line} solid ${ink};}${Q} [data-photos="grid"]{gap:${line};background:${ink};}${Q} [data-photos="grid"] > .fm-pdp-frame{aspect-ratio:4/5;background:${paper};}`
    + `${Q} .fm-pn-bar .fm-pn-choose.fm-pn-choose{flex:var(--count, 1) 0 0;min-width:min(50%, calc(var(--count, 1) * 72px));}${Q} .fm-pn-bar .fm-pn-choose.fm-pn-choose:has([data-rows],.fm-pdp-chip:nth-child(9)){flex-basis:100%;}${Q} .fm-pn-bar .fm-pn-buy.fm-pn-buy{flex:2.6 0 320px;}}`
    + `${narrow}{${Q} .fm-pdp-photos{border-bottom:${line} solid ${ink};}${Q} .fm-pdp-frame{aspect-ratio:5/6;}${Q} [data-photos="stack"]{gap:0;}`
    + `${Q} .fm-pn-side > div{gap:20px;padding:16px;}${Q} .fm-pn-words > div{padding-bottom:24px;}${Q} .fm-pn-cells{grid-template-columns:repeat(var(--n-phone), minmax(0,1fr));}`
    + `${Q} .fm-pn-cells > .fm-pdp-chip{min-height:60px;font-size:max(15px, min(28px, calc(100cqi / var(--n-phone) / (var(--word) * var(--wall-letter, .72) + .6))));}${Q} .fm-pn-label{width:84px;padding:0 16px;}${Q} .fm-pdp-select{min-height:60px;padding:0 16px;}`
    + `${Q} .fm-pn-buy > :is(.custom-btn,[data-section="buttons"]){min-height:64px;font-size:28px;}${Q} ${row} > :not([data-fm-block],.fm-pn-choose,.fm-pn-buy){padding:16px;}}`;
}

export function productPageLayoutCss(d: any): string {
  const layout = productPageLayout(d);
  if (!layout) return "";
  // With the photos on top the page is one column (BookDetail.tsx), so a design's own two columns stay out of the way.
  const beside = (css: string) => (photosOnTop(d) ? "" : css);
  const L = `${S} [data-pdp-layout="${layout}"]`;
  // Every design but the buy card drops the box: no outline, no offset shadow, no fill.
  const open = `${L} .fm-pdp-card{background:transparent;border:0;box-shadow:none;border-radius:0;}`
    + `${L} .fm-pdp-card-section{padding-left:0;padding-right:0;}`
    + `${L} .fm-pdp-card-section:first-child{padding-top:0;}`
    + `${L} .fm-pdp-frame,${L} .fm-pdp-caption{border:0;}`;
  const centred = `${L} .fm-pdp-info{text-align:center;}${L} .fm-pdp-card-section{align-items:center;}`
    + `${L} .fm-pdp-tagrow{justify-content:center;}`;
  switch (layout) {
    case "open":
      return open + `${L} .fm-pdp-caption{padding-inline:0;}`
        + beside(`@media ${PDP_WIDE}{${L}.fm-pdp-grid{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) !important;gap:56px !important;}${L} .fm-pdp-photos{max-width:var(--pdp-photo-max, none) !important;}}`);
    case "hero":
      return open + centred
        + `@media ${PDP_WIDE}{${L}.fm-pdp-grid{grid-template-columns:minmax(0,1fr) !important;}`
        + `${L} .fm-pdp-photos{max-width:var(--pdp-photo-max, none) !important;justify-self:stretch !important;}`
        + `${L} .fm-pdp-frame{aspect-ratio:16/9 !important;}`
        + `${L} .fm-pdp-info{position:static !important;max-width:760px;margin-inline:auto;}}`;
    case "editorial":
      // Words first on computers; phones keep the photo on top so shoppers see the product before scrolling.
      return open + `${L}.fm-pdp-grid{--pdp-title-auto:clamp(48px, 8vw, 128px);}`
        + `@media ${PDP_WIDE}{${L} .fm-pdp-info{order:-1;}}`
        + `${L} .fm-pdp-card-section{border-top:1px solid rgba(var(--border-rgb), 0.45);padding-top:20px;padding-bottom:20px;}`
        + `${L} .fm-pdp-card-section:first-child{border-top:0;}`
        + `@media ${PDP_WIDE}{${L}.fm-pdp-grid{grid-template-columns:minmax(0,1fr) !important;}`
        + `${L} .fm-pdp-info{position:static !important;max-width:980px;}`
        + `${L} .fm-pdp-photos{max-width:980px !important;justify-self:start !important;}}`;
    case "market":
      return open + `${L} .fm-pdp-caption{padding-inline:0;}`
        + `${L} .fm-pdp-card-section{border-top:0 !important;}`
        + `${L} .fm-pdp-tagrow{padding-left:0;}`
        + `${L} .fm-pdp-tag{padding:0;background:transparent !important;border:0 !important;color:var(--accent) !important;font-size:11px;font-weight:600;letter-spacing:.16em;}`
        + `${L} .fm-pdp-tag svg{display:none;}`
        + `${L} .fm-pdp-price{color:var(--accent) !important;font-family:var(--body-font, inherit) !important;font-weight:600 !important;letter-spacing:0 !important;}`
        + `${L} .fm-pdp-tax-note{text-transform:none !important;letter-spacing:0 !important;font-size:13px !important;}`
        + `${L} .fm-pdp-cta button,${L} .fm-pdp-cta button *{text-transform:none !important;letter-spacing:.01em !important;font-size:15px !important;font-weight:600 !important;}`
        + `${L} .fm-pdp-qty{border-width:1px !important;border-color:rgba(var(--border-rgb), 1) !important;border-radius:999px;overflow:hidden;}`
        + `${L} .fm-pdp-qty output{border-inline:0;}`
        + `${L} .fm-pdp-chip{border-width:1px;text-transform:none;letter-spacing:0;font-size:14px;font-weight:500;}`
        + `${L} .fm-pdp-ship-by{display:flex;align-items:center;gap:10px;padding:14px 18px;border-radius:14px;background:var(--accent-2);color:var(--accent);text-transform:none !important;letter-spacing:0 !important;font-size:14px !important;font-weight:600;}`
        + `${L} .fm-pdp-ship-by *{text-transform:none !important;letter-spacing:0 !important;}`
        + `${L} .fm-pdp-panel{border:0 !important;border-bottom:1px solid rgba(var(--border-rgb), 1) !important;border-radius:0 !important;}`
        + `${L} .fm-pdp-panel > button{padding-left:0;padding-right:0;text-transform:none;letter-spacing:0;font-size:15px;font-weight:600;}`
        + `${L} .fm-pdp-panel > button svg:first-child{display:none;}`
        + `${L} .fm-pdp-panel > div{padding-left:0 !important;padding-right:0 !important;}`
        + `${L} .fm-pdp-frame{border-radius:16px !important;overflow:hidden;}`
        + `${L} .fm-pdp-thumb{border-radius:12px !important;}`
        + beside(`@media ${PDP_WIDE}{${L}.fm-pdp-grid{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) !important;gap:64px !important;}${L} .fm-pdp-photos{max-width:var(--pdp-photo-max, none) !important;}}`);
    case "quiet": {
      // Gallery's Limestone Plinth (2 December 2026): nothing shouts. Small words in sentence case, the price in the
      // body font at reading size, square photos and buttons, the details as plain ruled rows. The doubled attribute
      // wins over the buy box's own rules without forcing anything (forcedRules.test.ts); the photo width is the
      // owner's Photo size setting.
      const Q = `${S} [data-pdp-layout="quiet"][data-pdp-layout]`;
      const C = `${S}${S} .fm-pdp-crumb:has(~ [data-pdp-layout="quiet"])`;
      return open + `${Q} .fm-pdp-caption{padding-inline:0;}`
        + `${Q} .fm-pdp-card-section{border-top:0;}`
        + `${Q} :is(.fm-pdp-crumb,.fm-pdp-meta,.fm-pdp-stock,.fm-pdp-tax-note,.fm-pdp-tag,.fm-pdp-detail,.fm-pdp-pickup),${Q} :is(.fm-pdp-crumb,.fm-pdp-meta,.fm-pdp-stock,.fm-pdp-tax-note,.fm-pdp-detail) *{text-transform:none;letter-spacing:0;}`
        + `${Q} .fm-pdp-tax-note,${Q} .fm-pdp-stock{font-size:12px;color:rgba(var(--fg-rgb), .65);}`
        + `${Q} .fm-pdp-tag{padding:0;background:transparent;border:0;color:rgba(var(--fg-rgb), .65);font-size:12px;}`
        + `${Q} .fm-pdp-tag svg{display:none;}`
        + `${Q} .fm-pdp-price{font-family:var(--body-font, inherit);font-size:var(--pdp-price-size, 20px);font-weight:400;letter-spacing:0;}`
        + `${Q} .custom-btn,${Q} .custom-btn *{text-transform:none;letter-spacing:0;font-size:14px;font-weight:500;}`
        + `${C},${C} *{text-transform:none;letter-spacing:0;font-size:12px;}`
        + `${S}${S} .fm-pdp-sticky-text *,${S}${S} .fm-pdp-sticky-btn,${S}${S} .fm-pdp-sticky-btn *{text-transform:none;letter-spacing:0;}`
        + `${Q} .fm-pdp-qty{border-width:1px;border-color:rgba(var(--border-rgb), 1);}`
        + `${Q} .fm-pdp-qty output{border-inline:0;}`
        + `${Q} .fm-pdp-chip{border-width:1px;text-transform:none;letter-spacing:0;font-size:13px;font-weight:400;}`
        + `${Q} .fm-pdp-panel{border:0;border-bottom:1px solid rgba(var(--border-rgb), 1);border-radius:0;}`
        + `${Q} .fm-pdp-panel:first-of-type{border-top:1px solid rgba(var(--border-rgb), 1);}`
        + `${Q} .fm-pdp-panel > button{padding-left:0;padding-right:0;text-transform:none;letter-spacing:0;font-size:14px;font-weight:500;}`
        + `${Q} .fm-pdp-panel > button svg:first-child{display:none;}`
        + `${Q} .fm-pdp-panel > div{padding-left:0;padding-right:0;}`
        + `${Q} .fm-pdp-tab{text-transform:none;letter-spacing:0;}`
        + beside(`@media ${PDP_WIDE}{${S} .fm-pdp-grid[data-pdp-layout="quiet"][data-pdp-layout]{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:80px;}${Q} .fm-pdp-info{max-width:440px;}}`);
    }
    case "band":
    case "counter":
    case "scene":
    case "halves":
      return photosOnTop(d) ? open : "";
    case "panels":
      return photosOnTop(d) ? open : panelsCss(d);
    case "gallery":
      return open + screenEdgeCss("gallery");
    case "mosaic":
      return open + screenEdgeCss("mosaic");
    case "stack":
      return open + screenEdgeCss("stack", d?.pdpWholePhotos === true);
    case "split":
      return `${L} .fm-pdp-frame,${L} .fm-pdp-caption{border:0;}`
        + `${L} .fm-pdp-card{border:0;box-shadow:none;border-radius:0;}`
        + beside(`@media ${PDP_WIDE}{${L}.fm-pdp-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;gap:0 !important;align-items:stretch !important;}`
        + `${L} .fm-pdp-photos{max-width:var(--pdp-photo-max, none) !important;}${L} .fm-pdp-frame{aspect-ratio:4/5 !important;}`
        + `${L} .fm-pdp-card-section{padding-left:56px;padding-right:56px;}`
        + `${L} .fm-pdp-card-section:first-child{padding-top:64px;}}`);
    default:
      return "";
  }
}
