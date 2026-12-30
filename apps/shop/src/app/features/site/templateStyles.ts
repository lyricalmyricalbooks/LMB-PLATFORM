// ─────────────────────────────────────────────────────────────────────────────
// Full storefront templates (plan 10.9 to 10.12): a template is a theme with its own `themeStyle` and its own
// scoped stylesheet, so its header, book cards, buttons, book page, bag and footer are drawn as one design system,
// not as a recolour of another look. The stylesheet only exists while the design's `themeStyle` names the template.
// The look is picked in the theme picker; Style › Print style & template details › Print style switches it.
//
//   marquee: a loud ruled masthead, a bare cover wall, round stickers and hard offset shadows on buttons.
//   shelf:   a colour-block hero, a white shelf of books that overlaps it, pill buttons and soft rounded covers.
//   atlas:   a clean catalogue: hairline frames, small square tags, tabular prices and quiet square buttons.
//   mosaic:  products on coloured tiles that cycle through the palette, chunky keycap buttons and heavy rules.
//   arch:    arch-topped photos, centred serif titles, thin pill buttons and a footer that rises in an arch.
//   market:  tilted sticker cards with hard shadows, black price tags and chunky buttons that press down.
//   index:   the catalogue as ruled rows: a small cover, a bold title and the price at the right edge.
//   folio, lantern, gutter, signal, kiln, almanac, console, picnic, cutout, reel: ten looks added 10 November 2026 (lookCss).
//
// Designer coverage (4 November 2026): everything a template draws must stay editable in Studio. A template never
// writes a value a press could want to change as a literal: colours and fonts come from the theme tokens
// (buildStorefrontTokenVars: --accent, --surface, --rp-outline, --heading-font …) and every shape a Studio control
// owns (button corners, letter case and shadow, photo corners, card title and heading case, outlines, offset
// shadows, ruled lines, photo frames, card tilt, the footer curve, the price tag) reads a TEMPLATE_KNOBS variable,
// with the template's own look as the fallback: `var(--tpl-btn-radius, 999px)`. The variables are written only for
// the controls the press has set, so an untouched shop shows the template exactly as designed, and a changed
// control always wins. templateCoverage.test.ts fails a template (old or new) that writes one of those shapes as a
// literal, skips a knob, or is missing from the Print style list, the theme library or the home layouts.
// ─────────────────────────────────────────────────────────────────────────────
import { RISO_STOREFRONT_CSS, risoGrainCss, type StorefrontTokenInput } from "./themeTokens";
import { NAV_DIM_VAR } from "./headerNav";
import { RADIUS_SCALES, siteCorner } from "./designTokens";
import { PHOTO_OUTLINES } from "./photoShapes";
import { cardDesign } from "./cardTypography";
/**
 * Looks show every header link at full strength. A link the owner dimmed (Navigation links › Inactive link brightness)
 * carries NAV_DIM_VAR in its style, so those rules skip it and the owner's brightness wins.
 */
const OWN_DIM = `:not([style*="${NAV_DIM_VAR}"])`;

/** Every template, with the name the Print style list shows. Add a new template here first. */
export const TEMPLATE_STYLES = [
  { id: "marquee", label: "Marquee (ruled masthead, stickers, offset buttons)" },
  { id: "shelf", label: "Shelf (soft covers, pill buttons)" },
  { id: "atlas", label: "Atlas (clean catalogue, hairline frames)" },
  { id: "mosaic", label: "Mosaic (coloured tiles, keycap buttons)" },
  { id: "arch", label: "Arch (arched photos, thin pill buttons)" },
  { id: "market", label: "Market stall (tilted sticker cards, hard shadows)" },
  { id: "index", label: "Index (the catalogue as ruled rows)" },
  { id: "folio", label: "Folio (split hero, offset covers)" },
  { id: "lantern", label: "Lantern (dark, warm glow, pill buttons)" },
  { id: "gutter", label: "Gutter (comic panels, hard shadows)" },
  { id: "signal", label: "Signal (numbered rows, huge type)" },
  { id: "kiln", label: "Kiln (round covers, pill buttons)" },
  { id: "almanac", label: "Almanac (boxed contents list)" },
  { id: "console", label: "Console (terminal, bracket buttons)" },
  { id: "picnic", label: "Picnic (bubbly, rounded cards)" },
  { id: "cutout", label: "Cutout (paper collage, tilted blocks)" },
  { id: "reel", label: "Reel (cinematic, condensed titles)" },
  { id: "aurel", label: "Aurel (editorial, centred wordmark, numbered photos)" },
  { id: "slowseason", label: "Slow Season (huge capitals, numbered photos, big footer name)" },
  { id: "catalogue", label: "Catalogue (numbered collection, acid tags, staggered grid)" },
  { id: "gallery", label: "Gallery (big photos, few products, quiet type)" },
  { id: "warehouse", label: "Warehouse (dense grid, bold capitals, square tags)" },
  { id: "larder", label: "Larder (warm serif, soft tiles, rounded buttons)" },
  { id: "salon", label: "Salon (light serif, airy rows, pill buttons)" },
  { id: "workshop", label: "Workshop (geometric type, rounded cards, chunky buttons)" },
  { id: "commission", label: "Commission (book serif with italics, rounded photos, round buttons)" },
] as const;
export const TEMPLATE_STYLE_IDS = TEMPLATE_STYLES.map((t) => t.id);
export type TemplateStyleId = (typeof TEMPLATE_STYLES)[number]["id"];

const S = "[data-fm-store]";
/**
 * The buttons a template draws: the shop's own (`.custom-btn`, `.store-btn-primary`) and the newsletter sign-up
 * button under the page (`.fm-newsletter-btn`), which has no other template style.
 */
const BUTTON_CLASSES = [".custom-btn", ".store-btn-primary", "button.custom-btn", ".fm-newsletter-btn"];
const buttons = (state = "") => BUTTON_CLASSES.filter((c) => !state || !c.startsWith("button.")).map((c) => `${S} ${c}${state}`).join(",");
const BTN = buttons();
const BTN_HOVER = buttons(":hover");
const BTN_ACTIVE = buttons(":active");

// ── Knobs: the Studio controls every template obeys ─────────────────────────────────────────────────────────────
type Design = Record<string, any>;
const set = (v: unknown) => v !== undefined && v !== null && v !== "";
const px = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  return set(v) && Number.isFinite(n) ? `${Math.max(min, Math.min(max, n))}px` : undefined;
};
const colour = (v: unknown) => (typeof v === "string" && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i.test(v.trim()) ? v.trim() : undefined);
const yesNo = (v: unknown, yes: string, no: string) => (typeof v === "boolean" ? (v ? yes : no) : undefined);
const oneOf = (v: unknown, allowed: string[]) => (typeof v === "string" && allowed.includes(v) ? v : undefined);
const corner = (d: Design) => (siteCorner(d) !== null ? `${siteCorner(d)}px` : RADIUS_SCALES[d.radiusScale] ? `${RADIUS_SCALES[d.radiusScale].m}px` : px(d.cardRadius, 0, 30));

export type TemplateKnob = {
  /** The CSS variable a template reads (`var(--tpl-…, <the template's own look>)`). */
  cssVar: string;
  /** The Studio › Style keys behind it (each one is a Style control; the coverage test checks). */
  keys: string[];
  /** The variable's value from the design, or undefined to keep the template's own look. */
  value: (d: Design) => string | undefined;
  /**
   * Shapes only some templates draw by default (headings in capitals, a tilt, an arched footer, a boxed price), or
   * that buttons with their own inline border would hide. Once the press sets the control, this rule draws it on
   * every template and every button, so the control never does nothing.
   */
  rule?: string;
  /** Draw `rule` only for these values (default: whenever the control is set). */
  ruleFor?: string[];
};

/**
 * Some buttons draw their own border inline from the Button style setting (the header's bag button, the book page's
 * Add to bag and retry buttons), which beats a template's button rule. Once the press sets a template outline, the
 * border each template writes into `--template-btn-border` wins on every button. Untouched, those buttons keep the
 * border they have always had.
 */
const BUTTON_OUTLINE_RULE = `${BTN}{border:var(--template-btn-border) !important;}`;
/**
 * The same for shadows: the book page's Add to bag draws its own soft shadow (important), and hides any shadow on
 * hover. Once the press sets a template shadow control, each template's own button shadow (`--template-btn-shadow`,
 * including its hover and pressed shadows) wins there too. Add to bag's Glow animation (`.fm-cta-glow`) keeps its glow.
 */
const BUTTON_SHADOW_RULE = `${["", ":hover", ":active"].map((st) => buttons(`:not(.fm-cta-glow)${st}`)).join(",")}{box-shadow:var(--template-btn-shadow) !important;}`;

export const TEMPLATE_KNOBS: TemplateKnob[] = [
  { cssVar: "--tpl-btn-radius", keys: ["buttonRadius"], value: (d) => px(d.buttonRadius, 0, 999) },
  { cssVar: "--tpl-btn-case", keys: ["buttonUppercase"], value: (d) => yesNo(d.buttonUppercase, "uppercase", "none") },
  // On gives buttons the template's hard shadow on a template that draws none (Shelf, Atlas, Arch, Index); it
  // multiplies the shadow's distance. Off keeps the template's own: Hard shadow distance 0 takes a shadow away.
  { cssVar: "--tpl-btn-shadow", keys: ["buttonShadow"], value: (d) => (d.buttonShadow === true ? "1" : undefined), rule: BUTTON_SHADOW_RULE },
  {
    // "As typed" lifts a template's capitals (Marquee, Market stall); "Capitals" puts every heading in capitals. As
    // typed never forces the other templates' headings down, so a section's own capitals setting still shows.
    cssVar: "--tpl-heading-case", keys: ["templateHeadingCase"], value: (d) => oneOf(d.templateHeadingCase, ["uppercase", "none"]),
    rule: `${S} h1,${S} h2,${S} h3{text-transform:var(--tpl-heading-case);}`, ruleFor: ["uppercase"],
  },
  { cssVar: "--tpl-title-case", keys: ["catalogTitleTransform"], value: (d) => oneOf(d.catalogTitleTransform, ["none", "uppercase", "capitalize"]) },
  {
    // The shop grid's photo shape: an Image outline wins (a cut-out one, like hexagon, squares the corners), then a
    // Design scales corner set. Card corner radius is left out on purpose: every shop has one stored (the starting
    // look writes 8, Arch's look 0), so it would flatten Arch's arches and Shelf's book corners in shops that never
    // asked for it. Untouched, each template keeps its own photo shape.
    cssVar: "--tpl-photo-radius", keys: ["photoOutline", "siteCorners", "radiusScale"],
    value: (d) => {
      const o = typeof d.photoOutline === "string" && d.photoOutline !== "default" ? PHOTO_OUTLINES[d.photoOutline] : undefined;
      if (o) return o.radius || "0px";
      if (siteCorner(d) !== null) return `${siteCorner(d)}px`;
      return RADIUS_SCALES[d.radiusScale] ? `${RADIUS_SCALES[d.radiusScale].m}px` : undefined;
    },
  },
  { cssVar: "--tpl-corner", keys: ["siteCorners", "radiusScale", "cardRadius"], value: corner },
  // Template keys of their own (not the Riso Press ones, which every look's palette writes): untouched, each template
  // draws its own outlines and shadows; Marquee's fall back to the Riso Press controls it has always followed.
  { cssVar: "--tpl-outline", keys: ["templateOutlineColor"], value: (d) => colour(d.templateOutlineColor), rule: BUTTON_OUTLINE_RULE },
  { cssVar: "--tpl-outline-w", keys: ["templateOutlineWidth"], value: (d) => px(d.templateOutlineWidth, 0, 8), rule: BUTTON_OUTLINE_RULE },
  { cssVar: "--tpl-shadow", keys: ["templateShadowColor"], value: (d) => colour(d.templateShadowColor), rule: BUTTON_SHADOW_RULE },
  { cssVar: "--tpl-shadow-x", keys: ["templateShadowOffset"], value: (d) => px(d.templateShadowOffset, 0, 16), rule: BUTTON_SHADOW_RULE },
  { cssVar: "--tpl-rule-w", keys: ["templateRuleWidth"], value: (d) => px(d.templateRuleWidth, 0, 12) },
  {
    cssVar: "--tpl-frame-w", keys: ["templateFrameWidth"], value: (d) => px(d.templateFrameWidth, 0, 24),
    rule: `${S} .fm-card .fm-photo-frame{border-width:var(--tpl-frame-w) !important;border-style:solid;}`,
  },
  {
    cssVar: "--tpl-tilt", keys: ["templateCardTilt"],
    value: (d) => { const n = Number(d.templateCardTilt); return set(d.templateCardTilt) && Number.isFinite(n) ? `${Math.max(0, Math.min(4, n))}deg` : undefined; },
    rule: `${S} .fm-card{rotate:calc(var(--tpl-tilt) * -1);}${S} .fm-card:nth-child(even){rotate:calc(var(--tpl-tilt) * 5 / 6);}${S} .fm-card:nth-child(3n){rotate:calc(var(--tpl-tilt) * -1 / 3);}${S} .fm-card:hover{rotate:0deg;}@media (prefers-reduced-motion:reduce){${S} .fm-card,${S} .fm-card:hover{rotate:0deg;}}`,
  },
  {
    cssVar: "--tpl-footer-curve", keys: ["templateFooterCurve"], value: (d) => px(d.templateFooterCurve, 0, 120),
    rule: `${S} footer[data-fm-footer]{border-radius:var(--tpl-footer-curve) var(--tpl-footer-curve) 0 0;}`,
  },
  {
    // Product cards & grid › Price style: boxed draws a ruled tag around the price, plain takes it away.
    cssVar: "--tpl-price-box", keys: ["catalogPriceStyle"], value: (d) => (d.catalogPriceStyle === "boxed" ? "1" : d.catalogPriceStyle === "plain" ? "0" : undefined),
    rule: `${S} .fm-card-price-tag{border:calc(var(--tpl-price-box) * var(--tpl-outline-w,1px)) solid currentColor !important;padding:calc(var(--tpl-price-box) * .12rem) calc(var(--tpl-price-box) * .45rem) !important;}`,
  },
];

/** The press's own settings for the template: knob variables, then the rules that bring a knob to every template. */
export function templateKnobCss(design: StorefrontTokenInput | null | undefined): string {
  const d = (design || {}) as Design;
  const vars: string[] = [];
  const rules = new Set<string>(); // two knobs can share a rule (outline colour and width)
  for (const k of TEMPLATE_KNOBS) {
    const v = k.value(d);
    if (v === undefined) continue;
    vars.push(`${k.cssVar}:${v}`);
    if (k.rule && (!k.ruleFor || k.ruleFor.includes(v))) rules.add(k.rule);
  }
  return vars.length ? `${S}{${vars.join(";")};}${[...rules].join("")}` : "";
}

/** `var(--tpl-<name>, <fallback>)`: a knob, with the template's own look when the press has not set it. */
const v = (name: string, fallback: string) => `var(--tpl-${name},${fallback})`;
const BTN_SHADOW = (x: string, y: string, colour: string) => `calc(${v("btn-shadow", "1")} * ${x}) calc(${v("btn-shadow", "1")} * ${y}) 0 ${colour}`;
const NO_BTN_SHADOW = (colour: string) => `calc(${v("btn-shadow", "0")} * ${v("shadow-x", "3px")}) calc(${v("btn-shadow", "0")} * ${v("shadow-x", "3px")}) 0 ${colour}`;

/** The pieces every template shares: a readable floor for faint words, focus rings and reduced motion. */
/** Faint words (white/20…/60 classes) never fade below a readable level (/60 was lighter than /50: 4.46:1 on Larder). */
const FAINT_FLOOR_CSS = `
${[["20", 0.7], ["25", 0.7], ["30", 0.7], ["40", 0.72], ["50", 0.75], ["60", 0.75]].map(([n, a]) => `${S} .text-white\\/${n}{color:rgba(var(--fg-rgb), max(${a}, var(--fg-faint, 0)));}`).join("\n")}
${S} .fm-card-price-old{opacity:max(.75, var(--fg-faint, 0)) !important;}
`;
const TEMPLATE_BASE_CSS = `${FAINT_FLOOR_CSS}
${S} :where(a,button,input,select,textarea,[tabindex]):focus-visible{outline:2px solid var(--rp-focus);outline-offset:2px;}
${S} ::selection{background:var(--accent);color:var(--on-accent);}
${S} h1,${S} h2,${S} h3{text-wrap:balance;}
${S} .fm-card-price-old{opacity:max(.75, var(--fg-faint, 0)) !important;}
${S} .fm-newsletter-btn{border:var(--template-btn-border) !important;box-shadow:var(--template-btn-shadow) !important;}
${S} .fm-search-input{font-family:var(--body-font,inherit) !important;text-transform:none;letter-spacing:0;font-size:clamp(16px,1.6vw,22px);padding:.55rem .9rem;}
@media (pointer:coarse){${S} .custom-btn{min-height:44px;}}
@media (prefers-reduced-motion:reduce){${S} *{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important;}}
`;

/**
 * Marquee: ruled masthead, a wall of bare covers, round stickers, hard offset shadows on buttons. Black ink on white
 * paper with one loud sticker colour (the badge colour). Outlines and shadows follow Print style & template details.
 */
const OUTLINE_M = v("outline", "var(--rp-outline)");
const OUTLINE_W_M = v("outline-w", "var(--rp-outline-w)");
const SHADOW_M = v("shadow", "var(--rp-shadow-color)");
const SHADOW_X_M = v("shadow-x", "var(--rp-shadow-x)");
export const MARQUEE_CSS = `
${S} h1,${S} h2,${S} h3{text-transform:${v("heading-case", "uppercase")};line-height:.95;letter-spacing:-.005em;font-weight:var(--rp-heading-weight,900);}
${S} header[data-section="navigation"]{background-color:var(--bg-color);}
${S} .fm-ref-masthead{text-transform:uppercase;line-height:.82;letter-spacing:-.01em;font-weight:var(--rp-heading-weight,900);}
${S} .fm-ref-catbar{text-transform:uppercase;letter-spacing:.09em;font-size:.78rem;font-weight:800;}
${S} .fm-ref-catbar a[aria-current]{box-shadow:inset 0 calc(-1 * ${v("rule-w", "4px")}) 0 var(--accent);padding-bottom:3px;}
${S} .fm-card{transition:none;}
${S} .fm-card:hover{translate:0 0;}
${S} .fm-card .fm-photo-frame{border:${v("frame-w", OUTLINE_W_M)} solid ${OUTLINE_M};border-radius:${v("photo-radius", "0px")} !important;margin-bottom:.6rem;box-shadow:none;}
${S} .fm-card:hover .fm-photo-frame{box-shadow:${SHADOW_X_M} ${SHADOW_X_M} 0 ${SHADOW_M};transition:box-shadow .12s ease;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3{top:.5rem;left:auto;right:.5rem;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3 > span{display:grid;place-items:center;width:3.4rem;height:3.4rem;border-radius:50% !important;border:${OUTLINE_W_M} solid ${OUTLINE_M} !important;text-align:center;line-height:1.05;font-size:.58rem;font-weight:900;letter-spacing:.04em;padding:0;transform:rotate(10deg);}
${S} .fm-card [data-studio-label="Card title & price"]{border-top:0 !important;padding-top:0;}
${S} .fm-card-title{text-transform:${v("title-case", "uppercase")};font-size:.8rem;font-weight:800;letter-spacing:.05em;line-height:1.2;}
${S} .fm-card-price-tag{border:0 !important;padding:0 !important;font-size:.8rem;}
${BTN}{--template-btn-border:${OUTLINE_W_M} solid ${OUTLINE_M};border:var(--template-btn-border);border-radius:var(--own-corner,${v("btn-radius", "0px")}) !important;text-transform:${v("btn-case", "uppercase")};letter-spacing:.1em;font-weight:800;--template-btn-shadow:${BTN_SHADOW(v("shadow-x", "5px"), v("shadow-x", "5px"), SHADOW_M)};box-shadow:var(--template-btn-shadow);transition:translate .1s ease,box-shadow .1s ease;}
${BTN_HOVER}{translate:2px 2px;--template-btn-shadow:${BTN_SHADOW(`max(0px, ${v("shadow-x", "5px")} - 2px)`, `max(0px, ${v("shadow-x", "5px")} - 2px)`, SHADOW_M)};box-shadow:var(--template-btn-shadow);}
${BTN_ACTIVE}{translate:5px 5px;--template-btn-shadow:${BTN_SHADOW("0px", "0px", SHADOW_M)};box-shadow:var(--template-btn-shadow);}
${S} input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),${S} select,${S} textarea{border-radius:${v("btn-radius", "0px")} !important;}
${S} [class*="rounded-"]:not([class*="rounded-full"]):not([style*="border-radius"]){border-radius:${v("corner", "0px")} !important;}
${S} :is(button,a,label).rounded-full:not([style*="border-radius"]){border-radius:${v("btn-radius", "0px")} !important;}
${S} .glass-card{backdrop-filter:none;border:${OUTLINE_W_M} solid ${OUTLINE_M} !important;border-radius:${v("corner", "0px")};background:var(--surface-2,var(--surface));}
${S} [data-store-region="newsletterPanel"]{border-top:${v("rule-w", "6px")} solid ${OUTLINE_M};}
${S} footer[data-fm-footer]{border-top:${v("rule-w", "6px")} solid ${OUTLINE_M};}
${S} .fm-footer-brand span{text-transform:uppercase;font-weight:var(--rp-heading-weight,900);letter-spacing:-.005em;}
${S} .fm-footer-heading{font-weight:800;letter-spacing:.14em;}
${S} .fm-announce{text-transform:uppercase;}
`;

/**
 * Shelf: soft rounded covers, pill buttons and pill filters, a warm hero band that the first row of books overlaps.
 * The overlap itself is the home layout's own Scoped CSS on its book grid section, so the press can remove it.
 */
const HAIR_S = "rgba(var(--fg-rgb),.16)";
export const SHELF_CSS = `
${S} h1,${S} h2,${S} h3{line-height:1.02;letter-spacing:0;font-weight:var(--rp-heading-weight,400);}
${S} header[data-section="navigation"]{background-color:var(--bg-color);}
${S} header[data-section="navigation"] [class*="opacity-"]${OWN_DIM},${S} a[class*="hover:!opacity-100"]${OWN_DIM}{opacity:1 !important;}
${S} a[aria-current]{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:6px;}
${S} .fm-card .fm-photo-frame{border-radius:${v("photo-radius", "6px 12px 12px 6px")} !important;box-shadow:0 14px 24px -16px rgba(var(--fg-rgb),.55);transition:translate .25s ease,box-shadow .25s ease;}
${S} .fm-card:hover .fm-photo-frame{translate:0 -4px;box-shadow:0 20px 28px -16px rgba(var(--fg-rgb),.6);}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3{top:.6rem;left:.6rem;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3 > span{border-radius:999px !important;border:0 !important;padding:.2rem .7rem;font-size:.62rem;letter-spacing:.04em;}
${S} .fm-card-title{font-family:var(--heading-font);font-weight:400;font-size:1.05rem;line-height:1.15;letter-spacing:0;text-transform:${v("title-case", "none")} !important;}
${S} .fm-card-price-tag{border:0 !important;padding:0 !important;font-size:.85rem;font-weight:500;}
${BTN}{border-radius:var(--own-corner,${v("btn-radius", "999px")}) !important;--template-btn-border:${v("outline-w", "2px")} solid ${v("outline", "transparent")};border:var(--template-btn-border);font-weight:700;letter-spacing:.01em;text-transform:${v("btn-case", "none")};--template-btn-shadow:${NO_BTN_SHADOW(v("shadow", "rgb(var(--fg-rgb))"))};box-shadow:var(--template-btn-shadow);transition:translate .15s ease,background-color .15s ease;}
${BTN_HOVER}{translate:0 -2px;}
${S} :is(button,a).rounded-full{border-radius:999px;}
${S} [data-store-region="catalogSearch"],${S} [data-store-region="catalogSort"],${S} [data-store-region="catalogStock"],${S} [data-store-region="catalogSale"]{border-radius:${v("btn-radius", "999px")} !important;}
${S} [data-store-region^="catalog"] :is(button,select),${S} button[data-store-region^="catalog"],${S} select[data-store-region^="catalog"]{color:rgba(var(--fg-rgb),.82);}
${S} .glass-card{border-radius:calc(${v("corner", "12px")} + 6px);}
${S} [data-store-region="newsletterPanel"]{background-color:var(--surface);}
${S} footer[data-fm-footer]{border-top:${v("rule-w", "0px")} solid ${HAIR_S};}
${S} .fm-footer-brand span{font-family:var(--heading-font);font-weight:400;}
${S} .fm-footer-heading{font-weight:700;letter-spacing:.06em;}
`;

/**
 * Atlas: a clean catalogue for shops with many different products. Hairline frames, small square tags, tabular
 * prices and quiet square buttons; the page stays out of the way of the photos.
 */
const HAIR_A = "rgba(var(--fg-rgb),.16)";
export const ATLAS_CSS = `
${S} h1,${S} h2,${S} h3{line-height:1.08;letter-spacing:-.01em;font-weight:var(--rp-heading-weight,600);}
${S} header[data-section="navigation"] [class*="opacity-"]${OWN_DIM},${S} a[class*="hover:!opacity-100"]${OWN_DIM}{opacity:1 !important;}
${S} [data-store-region^="catalog"] :is(button,select),${S} button[data-store-region^="catalog"],${S} select[data-store-region^="catalog"]{color:rgba(var(--fg-rgb),.82);}
${S} header[data-section="navigation"]{background-color:var(--bg-color);border-bottom:${v("rule-w", "1px")} solid ${HAIR_A};}
${S} .fm-ref-catbar{text-transform:uppercase;letter-spacing:.1em;font-size:.72rem;font-weight:600;}
${S} .fm-ref-catbar a[aria-current]{box-shadow:inset 0 calc(-2 * ${v("rule-w", "1px")}) 0 var(--accent);padding-bottom:3px;}
${S} .fm-card .fm-photo-frame{border:${v("frame-w", "1px")} solid ${v("outline", HAIR_A)};border-radius:${v("photo-radius", "2px")} !important;background-color:var(--surface);box-shadow:none;transition:border-color .15s ease;}
${S} .fm-card:hover .fm-photo-frame{border-color:var(--accent);}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3{top:.5rem;left:.5rem;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3 > span{border-radius:${v("corner", "2px")} !important;border:0 !important;padding:.18rem .5rem;font-size:.6rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;}
${S} .fm-card-title{font-size:.86rem;font-weight:600;line-height:1.25;letter-spacing:0;text-transform:${v("title-case", "none")} !important;}
${S} .fm-card-price-tag{border:0 !important;padding:0 !important;font-size:.82rem;font-variant-numeric:tabular-nums;}
${BTN}{--template-btn-border:${v("outline-w", "1px")} solid ${v("outline", "transparent")};border:var(--template-btn-border);border-radius:var(--own-corner,${v("btn-radius", "2px")}) !important;text-transform:${v("btn-case", "uppercase")};letter-spacing:.08em;font-size:.78rem;font-weight:600;--template-btn-shadow:${NO_BTN_SHADOW(v("shadow", "rgb(var(--fg-rgb))"))};box-shadow:var(--template-btn-shadow);transition:background-color .15s ease,color .15s ease;}
${S} input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),${S} select,${S} textarea{border-radius:${v("btn-radius", "2px")} !important;}
${S} [class*="rounded-"]:not([class*="rounded-full"]):not([style*="border-radius"]){border-radius:${v("corner", "2px")} !important;}
${S} .glass-card{backdrop-filter:none;border:${v("outline-w", "1px")} solid ${v("outline", HAIR_A)};border-radius:${v("corner", "2px")};background:var(--surface);}
${S} [data-store-region="newsletterPanel"]{border-top:${v("rule-w", "1px")} solid ${HAIR_A};}
${S} footer[data-fm-footer]{border-top:${v("rule-w", "1px")} solid ${HAIR_A};}
${S} .fm-footer-brand span{font-weight:var(--rp-heading-weight,600);letter-spacing:-.01em;}
${S} .fm-footer-heading{font-weight:600;letter-spacing:.12em;font-size:.72rem;}
${S} .fm-announce{text-transform:uppercase;letter-spacing:.1em;}
`;

/**
 * Mosaic: every product sits on a coloured tile, and the tiles cycle through the palette (accent, second accent,
 * warning, favourite). Chunky keycap buttons, heavy rules, rounded but not soft.
 */
const INK = v("outline", "rgb(var(--fg-rgb))");
export const MOSAIC_CSS = `
${S} h1,${S} h2,${S} h3{line-height:.98;letter-spacing:-.015em;font-weight:var(--rp-heading-weight,800);}
${S} header[data-section="navigation"] [class*="opacity-"]${OWN_DIM},${S} a[class*="hover:!opacity-100"]${OWN_DIM}{opacity:1 !important;}
${S} [data-store-region^="catalog"] :is(button,select),${S} button[data-store-region^="catalog"],${S} select[data-store-region^="catalog"]{color:rgba(var(--fg-rgb),.82);}
${S} header[data-section="navigation"]{background-color:var(--bg-color);border-bottom:${v("rule-w", "3px")} solid ${INK};}
${S} .fm-ref-catbar{font-weight:800;letter-spacing:.04em;}
${S} .fm-ref-catbar a[aria-current]{box-shadow:inset 0 calc(-4 / 3 * ${v("rule-w", "3px")}) 0 var(--accent);padding-bottom:3px;}
${S} .fm-card{--tile:var(--accent);}
${S} .fm-card:nth-child(4n+2){--tile:var(--accent-2);}
${S} .fm-card:nth-child(4n+3){--tile:var(--warning);}
${S} .fm-card:nth-child(4n+4){--tile:var(--favorite);}
${S} .fm-card .fm-photo-frame{border:${v("frame-w", ".7rem")} solid var(--tile);border-radius:${v("photo-radius", "14px")} !important;background-color:var(--tile);box-shadow:none;transition:rotate .2s ease,scale .2s ease;}
${S} .fm-card:hover .fm-photo-frame{rotate:-1.2deg;scale:1.03;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3{top:.4rem;left:.4rem;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3 > span{border-radius:999px !important;border:${v("outline-w", "2px")} solid ${INK} !important;padding:.15rem .6rem;font-size:.62rem;font-weight:800;letter-spacing:.04em;}
${S} .fm-card-title{font-family:var(--heading-font);font-size:1rem;font-weight:800;line-height:1.1;letter-spacing:-.005em;text-transform:${v("title-case", "none")} !important;}
${S} .fm-card-price-tag{border:0 !important;padding:0 !important;font-size:.85rem;font-weight:700;}
${BTN}{--template-btn-border:${v("outline-w", "2px")} solid ${INK};border:var(--template-btn-border);border-radius:var(--own-corner,${v("btn-radius", "12px")}) !important;font-weight:800;letter-spacing:.02em;text-transform:${v("btn-case", "none")};--template-btn-shadow:${BTN_SHADOW("0px", v("shadow-x", "4px"), v("shadow", INK))};box-shadow:var(--template-btn-shadow);transition:translate .1s ease,box-shadow .1s ease;}
${BTN_HOVER}{translate:0 2px;--template-btn-shadow:${BTN_SHADOW("0px", `calc(${v("shadow-x", "4px")} / 2)`, v("shadow", INK))};box-shadow:var(--template-btn-shadow);}
${BTN_ACTIVE}{translate:0 4px;--template-btn-shadow:${BTN_SHADOW("0px", "0px", v("shadow", INK))};box-shadow:var(--template-btn-shadow);}
${S} input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),${S} select,${S} textarea{border-radius:calc(${v("btn-radius", "12px")} * 5 / 6) !important;}
${S} .glass-card{backdrop-filter:none;border:${v("outline-w", "2px")} solid ${INK};border-radius:calc(${v("corner", "14px")} + 2px);background:var(--surface);}
${S} [data-store-region="newsletterPanel"]{border-top:${v("rule-w", "3px")} solid ${INK};}
${S} footer[data-fm-footer]{border-top:${v("rule-w", "3px")} solid ${INK};}
${S} .fm-footer-brand span{font-weight:var(--rp-heading-weight,800);letter-spacing:-.015em;}
${S} .fm-footer-heading{font-weight:800;letter-spacing:.08em;}
@media (prefers-reduced-motion:reduce){${S} .fm-card:hover .fm-photo-frame{rotate:0deg;scale:1;}}
`;

/**
 * Arch: photos with an arched top, centred serif titles, thin pill buttons and a footer that rises in an arch.
 * Calm and earthy; suits jewellery, ceramics and anything handmade.
 */
const HAIR_R = "rgba(var(--fg-rgb),.2)";
export const ARCH_CSS = `
${S} h1,${S} h2,${S} h3{line-height:1.05;letter-spacing:0;font-weight:var(--rp-heading-weight,500);}
${S} header[data-section="navigation"] [class*="opacity-"]${OWN_DIM},${S} a[class*="hover:!opacity-100"]${OWN_DIM}{opacity:1 !important;}
${S} [data-store-region^="catalog"] :is(button,select),${S} button[data-store-region^="catalog"],${S} select[data-store-region^="catalog"]{color:rgba(var(--fg-rgb),.82);}
${S} header[data-section="navigation"]{background-color:var(--bg-color);border-bottom:${v("rule-w", "1px")} solid ${HAIR_R};}
${S} a[aria-current]{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:6px;}
${S} .fm-card .fm-photo-frame{border-radius:${v("photo-radius", "999px 999px 0 0 / 55% 55% 0 0")} !important;box-shadow:none;transition:translate .25s ease;}
${S} .fm-card:hover .fm-photo-frame{translate:0 -4px;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3{top:auto;bottom:.6rem;left:50%;translate:-50% 0;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3 > span{border-radius:999px !important;border:0 !important;padding:.2rem .8rem;font-size:.62rem;letter-spacing:.1em;text-transform:uppercase;}
${S} .fm-card [data-studio-label="Card title & price"]{text-align:center;}
${S} .fm-card-title{font-family:var(--heading-font);font-size:1.2rem;font-weight:500;line-height:1.1;letter-spacing:0;text-transform:${v("title-case", "none")} !important;}
${S} .fm-card-price-tag{border:0 !important;padding:0 !important;font-size:.8rem;letter-spacing:.08em;}
${BTN}{--template-btn-border:${v("outline-w", "1px")} solid ${v("outline", "transparent")};border:var(--template-btn-border);border-radius:var(--own-corner,${v("btn-radius", "999px")}) !important;text-transform:${v("btn-case", "uppercase")};letter-spacing:.14em;font-size:.74rem;font-weight:600;--template-btn-shadow:${NO_BTN_SHADOW(v("shadow", "rgb(var(--fg-rgb))"))};box-shadow:var(--template-btn-shadow);transition:translate .15s ease,background-color .15s ease;}
${BTN_HOVER}{translate:0 -2px;}
${S} :is(button,a).rounded-full{border-radius:999px;}
${S} input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),${S} select{border-radius:${v("btn-radius", "999px")} !important;}
${S} textarea{border-radius:min(${v("btn-radius", "999px")}, 20px) !important;}
${S} .glass-card{backdrop-filter:none;border:${v("outline-w", "1px")} solid ${v("outline", HAIR_R)};border-radius:calc(${v("corner", "0px")} + 24px);background:var(--surface);}
${S} [data-store-region="newsletterPanel"]{background-color:var(--surface);}
${S} footer[data-fm-footer]{border-top:${v("rule-w", "0px")} solid ${HAIR_R};border-radius:${v("footer-curve", "56px")} ${v("footer-curve", "56px")} 0 0;}
${S} .fm-footer-brand span{font-family:var(--heading-font);font-weight:500;}
${S} .fm-footer-heading{font-weight:600;letter-spacing:.16em;font-size:.72rem;}
`;

/**
 * Market stall: a hand-made fair table. Cards are white stickers with a thick outline and a hard shadow, tilted a
 * little each way; prices are black tags; buttons are chunky and press down. Loud, friendly, for zines, comics and merch.
 */
const INK_K = v("outline", "rgb(var(--fg-rgb))");
const SHADOW_K = v("shadow", "rgb(var(--fg-rgb))");
const W_K = v("outline-w", "3px");
const TILT = v("tilt", "1.2deg");
// Cards and panels cast a shadow half again as long as the buttons' (6px to 4px untouched).
const CARD_X = `calc(${v("shadow-x", "4px")} * 1.5)`;
export const MARKET_CSS = `
${S} h1,${S} h2,${S} h3{text-transform:${v("heading-case", "uppercase")};line-height:.92;letter-spacing:-.015em;font-weight:var(--rp-heading-weight,400);}
${S} header[data-section="navigation"] [class*="opacity-"]${OWN_DIM},${S} a[class*="hover:!opacity-100"]${OWN_DIM}{opacity:1 !important;}
${S} [data-store-region^="catalog"] :is(button:not(.fm-active),select),${S} button[data-store-region^="catalog"]:not(.fm-active),${S} select[data-store-region^="catalog"]{color:rgba(var(--fg-rgb),.86);}
${S} header[data-section="navigation"]{background-color:var(--bg-color);border-bottom:${v("rule-w", "4px")} solid ${INK_K};}
${S} .fm-ref-catbar{text-transform:uppercase;letter-spacing:.04em;font-weight:800;}
${S} .fm-ref-catbar a[aria-current]{background:rgb(var(--fg-rgb));color:var(--bg-color);padding:.1rem .6rem;}
${S} .fm-card{background:var(--surface);border:${W_K} solid ${INK_K};border-radius:calc(${v("corner", "6px")} + 4px);box-shadow:${CARD_X} ${CARD_X} 0 ${SHADOW_K};padding:.6rem;rotate:calc(${TILT} * -1);transition:rotate .15s ease,translate .15s ease,box-shadow .15s ease;}
${S} .fm-card:nth-child(even){rotate:calc(${TILT} * 5 / 6);}
${S} .fm-card:nth-child(3n){rotate:calc(${TILT} * -1 / 3);}
${S} .fm-card:hover{rotate:0deg;translate:-2px -3px;box-shadow:calc(${CARD_X} + 3px) calc(${CARD_X} + 3px) 0 ${SHADOW_K};}
${S} .fm-card .fm-photo-frame{border:${v("frame-w", W_K)} solid ${INK_K};border-radius:${v("photo-radius", "6px")} !important;box-shadow:none;margin-bottom:.6rem;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3{top:.5rem;left:.5rem;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3 > span{border-radius:999px !important;border:${v("outline-w", "2px")} solid ${INK_K} !important;padding:.15rem .6rem;font-size:.62rem;font-weight:800;letter-spacing:.04em;transform:rotate(-4deg);}
${S} .fm-card-title{font-family:var(--heading-font);font-size:1rem;font-weight:400;line-height:1;letter-spacing:-.005em;text-transform:${v("title-case", "uppercase")} !important;}
${S} .fm-card-price{background:rgb(var(--fg-rgb));color:var(--bg-color);padding:.12rem .5rem;font-size:.8rem;font-weight:700;border:0 !important;}
${BTN}{--template-btn-border:${W_K} solid ${INK_K};border:var(--template-btn-border);border-radius:var(--own-corner,${v("btn-radius", "10px")}) !important;text-transform:${v("btn-case", "uppercase")};font-weight:800;letter-spacing:.04em;--template-btn-shadow:${BTN_SHADOW(v("shadow-x", "4px"), v("shadow-x", "4px"), SHADOW_K)};box-shadow:var(--template-btn-shadow);transition:translate .1s ease,box-shadow .1s ease;}
${BTN_HOVER}{translate:2px 2px;--template-btn-shadow:${BTN_SHADOW(`calc(${v("shadow-x", "4px")} / 2)`, `calc(${v("shadow-x", "4px")} / 2)`, SHADOW_K)};box-shadow:var(--template-btn-shadow);}
${BTN_ACTIVE}{translate:4px 4px;--template-btn-shadow:${BTN_SHADOW("0px", "0px", SHADOW_K)};box-shadow:var(--template-btn-shadow);}
${S} input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),${S} select,${S} textarea{border-radius:calc(${v("btn-radius", "10px")} * .8) !important;border-width:2px;}
${S} .glass-card{backdrop-filter:none;border:${W_K} solid ${INK_K};border-radius:calc(${v("corner", "6px")} + 6px);background:var(--surface);box-shadow:calc(${CARD_X} - 1px) calc(${CARD_X} - 1px) 0 ${SHADOW_K};}
${S} [data-store-region="newsletterPanel"]{border-top:${v("rule-w", "4px")} solid ${INK_K};}
${S} footer[data-fm-footer]{border-top:${v("rule-w", "4px")} solid ${INK_K};}
${S} .fm-footer-brand span{text-transform:uppercase;font-weight:var(--rp-heading-weight,400);}
${S} .fm-footer-heading{font-weight:800;letter-spacing:.1em;}
${S} .fm-announce{text-transform:uppercase;letter-spacing:.06em;}
@media (prefers-reduced-motion:reduce){${S} .fm-card,${S} .fm-card:hover{rotate:0deg;translate:0 0;}}
`;

/**
 * Index: the catalogue as a table. In the shop's product list every product is one ruled row: a small cover, a bold
 * title, the price at the right edge. Quiet hairlines, square corners, black and white with one highlight colour.
 * Only the main product list becomes rows; the home page's own sections keep their grids.
 */
const INK_I = v("outline", "rgb(var(--fg-rgb))");
export const INDEX_CSS = `
${S} h1,${S} h2,${S} h3{line-height:1;letter-spacing:-.02em;font-weight:var(--rp-heading-weight,700);}
${S} header[data-section="navigation"] [class*="opacity-"]${OWN_DIM},${S} a[class*="hover:!opacity-100"]${OWN_DIM}{opacity:1 !important;}
${S} [data-store-region^="catalog"] :is(button:not(.fm-active),select),${S} button[data-store-region^="catalog"]:not(.fm-active),${S} select[data-store-region^="catalog"]{color:rgba(var(--fg-rgb),.86);}
${S} header[data-section="navigation"]{background-color:var(--bg-color);border-bottom:${v("rule-w", "2px")} solid ${INK_I};}
${S} .fm-ref-catbar{text-transform:uppercase;letter-spacing:.08em;font-size:.74rem;font-weight:600;}
${S} .fm-ref-catbar a[aria-current]{background:rgb(var(--fg-rgb));color:var(--bg-color);padding:.1rem .5rem;}
${S} [data-studio-label="Product grid"]{display:block !important;border-top:${v("rule-w", "2px")} solid ${INK_I};}
${S} [data-studio-label="Product grid"] > .fm-card{display:block;border:0;border-bottom:calc(${v("rule-w", "2px")} / 2) solid ${INK_I};padding:.7rem .25rem;background:transparent;transition:background-color .12s ease;}
${S} [data-studio-label="Product grid"] > .fm-card:hover{background:var(--accent-2);}
${S} [data-studio-label="Product grid"] > .fm-card > a{display:grid;grid-template-columns:3.4rem minmax(0,1fr);gap:1rem;align-items:center;}
${S} [data-studio-label="Product grid"] > .fm-card .fm-photo-frame{width:3.4rem;margin:0 !important;border:${v("frame-w", "1px")} solid ${INK_I};border-radius:${v("photo-radius", "0px")} !important;box-shadow:none;}
${S} [data-studio-label="Product grid"] > .fm-card .fm-photo-frame > div.absolute{display:none;}
${S} [data-studio-label="Product grid"] > .fm-card [data-studio-label="Card title & price"]{border-top:0 !important;padding:0;}
${S} [data-studio-label="Product grid"] > .fm-card .fm-card-meta{align-items:center;}
${S} .fm-card .fm-photo-frame{border-radius:${v("photo-radius", "0px")} !important;}
${S} .fm-card-title{font-size:1.15rem !important;font-weight:700;line-height:1.1;letter-spacing:-.01em;text-transform:${v("title-case", "none")} !important;}
${S} .fm-card-price{font-variant-numeric:tabular-nums;font-size:.95rem !important;font-weight:600;border:0 !important;padding:0 !important;}
${S} [data-studio-label="Product grid"] > .fm-card :is(.fm-card-creator,.fm-card-formats,.fm-card-rating){font-size:.72rem;}
${BTN}{--template-btn-border:${v("outline-w", "2px")} solid ${INK_I};border:var(--template-btn-border);border-radius:var(--own-corner,${v("btn-radius", "0px")}) !important;text-transform:${v("btn-case", "uppercase")};letter-spacing:.08em;font-size:.74rem;font-weight:700;--template-btn-shadow:${NO_BTN_SHADOW(v("shadow", INK_I))};box-shadow:var(--template-btn-shadow);transition:background-color .12s ease,color .12s ease;}
${S} input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),${S} select,${S} textarea{border-radius:${v("btn-radius", "0px")} !important;border-width:1px;}
${S} [class*="rounded-"]:not([class*="rounded-full"]):not([style*="border-radius"]){border-radius:${v("corner", "0px")} !important;}
${S} .glass-card{backdrop-filter:none;border:calc(${v("outline-w", "2px")} / 2) solid ${INK_I};border-radius:${v("corner", "0px")};background:var(--surface);}
${S} [data-store-region="newsletterPanel"]{border-top:${v("rule-w", "2px")} solid ${INK_I};}
${S} footer[data-fm-footer]{border-top:${v("rule-w", "2px")} solid ${INK_I};}
${S} .fm-footer-heading{font-weight:700;letter-spacing:.1em;font-size:.72rem;}
${S} .fm-announce{text-transform:uppercase;letter-spacing:.08em;}
`;


/**
 * The ten looks added on 10 November 2026 (Folio, Lantern, Gutter, Signal, Kiln, Almanac, Console, Picnic, Cutout,
 * Reel). They share one builder so every shape a Studio control owns reads its knob the same way; each look passes only
 * its own defaults. `rows` turns the shop's product list into numbered ruled rows (Signal, Almanac).
 */
type LookDefaults = {
  hLine?: string; hSpace?: string; hWeight?: string; hCase?: string;
  navRule?: string; navLine?: string;
  photoRadius?: string; frameW?: string; frameLine?: string; photoShadow?: string; hoverPhoto?: string;
  cardBox?: string; cardPad?: string; cardRadius?: string; cardShadow?: string; cardBorder?: string; cardHover?: string; tilt?: string;
  titleCase?: string; titleCss?: string; priceCss?: string; centred?: boolean;
  btnRadius: string; btnCase: string; btnCss?: string; btnW?: string; btnLine?: string; btnShadow?: "hard" | "drop" | "none"; btnX?: string; btnY?: string; btnShadowColour?: string; btnHover?: string;
  glassRadius?: string; glassW?: string; glassLine?: string; glassShadow?: string; glassBg?: string;
  corner: string; inputRadius?: string;
  footRule?: string; footLine?: string; footCurve?: string;
  rows?: { columns: string; gap?: string; hover?: string; line?: string };
  extra?: string;
};
const lookCss = (o: LookDefaults) => {
  const hair = "rgba(var(--fg-rgb),.2)";
  const line = o.navLine ?? hair, rule = o.navRule ?? "1px";
  const sh = v("shadow", o.btnShadowColour ?? "rgb(var(--fg-rgb))");
  const x = v("shadow-x", o.btnX ?? "4px"), y = v("shadow-x", o.btnY ?? o.btnX ?? "4px");
  const shadow = o.btnShadow === "hard" ? BTN_SHADOW(x, y, sh) : o.btnShadow === "drop" ? BTN_SHADOW("0px", y, sh) : NO_BTN_SHADOW(sh);
  const press = o.btnShadow === "hard" ? `${BTN_HOVER}{translate:2px 2px;--template-btn-shadow:${BTN_SHADOW(`calc(${x} / 2)`, `calc(${y} / 2)`, sh)};box-shadow:var(--template-btn-shadow);}
${BTN_ACTIVE}{translate:4px 4px;--template-btn-shadow:${BTN_SHADOW("0px", "0px", sh)};box-shadow:var(--template-btn-shadow);}`
    : o.btnShadow === "drop" ? `${BTN_HOVER}{translate:0 2px;--template-btn-shadow:${BTN_SHADOW("0px", `calc(${y} - 2px)`, sh)};box-shadow:var(--template-btn-shadow);}
${BTN_ACTIVE}{translate:0 ${y};--template-btn-shadow:${BTN_SHADOW("0px", "0px", sh)};box-shadow:var(--template-btn-shadow);}`
    : `${BTN_HOVER}{translate:0 -1px;}`;
  const R = o.rows;
  const grid = '[data-studio-label="Product grid"]';
  return `
${S} h1,${S} h2,${S} h3{text-transform:${v("heading-case", o.hCase ?? "none")};line-height:${o.hLine ?? "1.02"};letter-spacing:${o.hSpace ?? "-.01em"};font-weight:var(--rp-heading-weight,${o.hWeight ?? "600"});}
${S} header[data-section="navigation"] [class*="opacity-"]${OWN_DIM},${S} a[class*="hover:!opacity-100"]${OWN_DIM}{opacity:1 !important;}
${S} [data-store-region^="catalog"] :is(button:not(.fm-active),select),${S} button[data-store-region^="catalog"]:not(.fm-active),${S} select[data-store-region^="catalog"]{color:rgba(var(--fg-rgb),.86);}
${S} header[data-section="navigation"]{background-color:var(--bg-color);border-bottom:${v("rule-w", rule)} solid ${line};}
${S} .fm-ref-catbar{text-transform:uppercase;letter-spacing:.1em;font-size:.74rem;font-weight:600;}
${S} .fm-ref-catbar a[aria-current]{box-shadow:inset 0 calc(-2 * ${v("rule-w", "1px")}) 0 var(--accent);padding-bottom:3px;}
${S} .fm-card{${o.cardBox ? `background:${o.cardBox};` : ""}border:${o.cardBorder ?? "0"};border-radius:${v("corner", o.cardRadius ?? "0px")};${o.cardShadow ? `box-shadow:${o.cardShadow};` : ""}${o.cardPad ? `padding:${o.cardPad};` : ""}${o.centred ? "text-align:center;" : ""}${o.tilt ? `rotate:calc(${v("tilt", o.tilt)} * -1);` : ""}transition:translate .2s ease,rotate .15s ease,box-shadow .2s ease;}
${o.tilt ? `${S} .fm-card:nth-child(even){rotate:calc(${v("tilt", o.tilt)} * 5 / 6);}` : ""}
${S} .fm-card:hover{${o.tilt ? "rotate:0deg;" : ""}${o.cardHover ?? "translate:0 -4px;"}}
${S} .fm-card .fm-photo-frame{border:${v("frame-w", o.frameW ?? "0px")} solid ${o.frameLine ?? v("outline", hair)};border-radius:${v("photo-radius", o.photoRadius ?? "0px")} !important;${o.photoShadow ? `box-shadow:${o.photoShadow};` : "box-shadow:none;"}transition:scale .3s ease,translate .25s ease;}
${o.hoverPhoto ? `${S} .fm-card:hover .fm-photo-frame{${o.hoverPhoto}}` : ""}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3{top:.5rem;left:.5rem;}
${S} .fm-card .fm-photo-frame > div.absolute.top-3.left-3 > span{border-radius:${v("corner", "999px")} !important;border:0 !important;padding:.18rem .6rem;font-size:.62rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;}
${S} .fm-card-title{font-family:var(--heading-font);font-size:1.05rem;line-height:1.15;text-transform:${v("title-case", o.titleCase ?? "none")} !important;${o.titleCss ?? ""}}
${S} .fm-card-price-tag{border:0 !important;padding:0 !important;font-size:.85rem;font-variant-numeric:tabular-nums;${o.priceCss ?? ""}}
${BTN}{--template-btn-border:${v("outline-w", o.btnW ?? "1px")} solid ${v("outline", o.btnLine ?? "transparent")};border:var(--template-btn-border);border-radius:var(--own-corner,${v("btn-radius", o.btnRadius)}) !important;text-transform:${v("btn-case", o.btnCase)};font-weight:700;letter-spacing:.06em;${o.btnCss ?? ""}--template-btn-shadow:${shadow};box-shadow:var(--template-btn-shadow);transition:translate .12s ease,box-shadow .12s ease,background-color .15s ease;}
${press}
${S} input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),${S} select{border-radius:${v("btn-radius", o.inputRadius ?? o.btnRadius)} !important;}
${S} textarea{border-radius:min(${v("btn-radius", o.inputRadius ?? o.btnRadius)}, 20px) !important;}
${S} [class*="rounded-"]:not([class*="rounded-full"]):not([style*="border-radius"]){border-radius:${v("corner", o.corner)} !important;}
${S} :is(button,a).rounded-full:not([style*="border-radius"]){border-radius:${v("btn-radius", o.btnRadius)} !important;}
${S} .glass-card{backdrop-filter:none;border:${v("outline-w", o.glassW ?? "1px")} solid ${v("outline", o.glassLine ?? hair)};border-radius:${v("corner", o.glassRadius ?? o.corner)};background:${o.glassBg ?? "var(--surface)"};${o.glassShadow ? `box-shadow:${o.glassShadow};` : ""}}
${S} [data-store-region="newsletterPanel"]{border-top:${v("rule-w", o.footRule ?? rule)} solid ${o.footLine ?? line};}
${S} footer[data-fm-footer]{border-top:${v("rule-w", o.footRule ?? "0px")} solid ${o.footLine ?? line};border-radius:${v("footer-curve", o.footCurve ?? "0px")} ${v("footer-curve", o.footCurve ?? "0px")} 0 0;}
${S} .fm-footer-brand span{font-family:var(--heading-font);font-weight:var(--rp-heading-weight,${o.hWeight ?? "600"});}
${S} .fm-footer-heading{font-weight:700;letter-spacing:.12em;font-size:.72rem;}
${S} .fm-announce{text-transform:uppercase;letter-spacing:.08em;}
${R ? `${S} ${grid}{counter-reset:row;display:block !important;border-top:${v("rule-w", "2px")} solid ${v("outline", "rgb(var(--fg-rgb))")};}
${S} ${grid} > .fm-card{counter-increment:row;display:grid;grid-template-columns:${R.columns};gap:${R.gap ?? "1rem"};align-items:center;border:0;border-bottom:calc(${v("rule-w", "2px")} / 2) ${R.line ?? "solid"} ${v("outline", "rgb(var(--fg-rgb))")};padding:.7rem .25rem;background:transparent;}
${S} ${grid} > .fm-card::before{content:counter(row, decimal-leading-zero);font-family:var(--heading-font);font-size:.85rem;font-variant-numeric:tabular-nums;color:var(--accent);}
${S} ${grid} > .fm-card:hover{background:${R.hover ?? "var(--surface)"};translate:0 0;}
${S} ${grid} > .fm-card > a{display:grid;grid-template-columns:3.6rem minmax(0,1fr);gap:1rem;align-items:center;}
${S} ${grid} > .fm-card .fm-photo-frame{width:3.6rem;margin:0 !important;}
${S} ${grid} > .fm-card .fm-photo-frame > div.absolute{display:none;}
${S} ${grid} > .fm-card [data-studio-label="Card title & price"]{border-top:0 !important;padding:0;}
${S} ${grid} > .fm-card .fm-card-meta{align-items:center;}` : ""}
${o.extra ?? ""}
@media (prefers-reduced-motion:reduce){${S} .fm-card,${S} .fm-card:hover,${S} .fm-card .fm-photo-frame{rotate:0deg;translate:0 0;scale:1;}}
`;
};
const HAIR_N = "rgba(var(--fg-rgb),.2)";
const K = (n: string, f: string) => v(n, f);
const SOFT = `0 ${K("shadow-x", "14px")} 24px -16px rgba(var(--fg-rgb),.55)`;
export const FOLIO_CSS = lookCss({
  hLine: "1.0", hWeight: "500", cardPad: "0", photoRadius: "0px",
  photoShadow: `${K("shadow-x", "8px")} ${K("shadow-x", "8px")} 0 ${K("shadow", "rgba(var(--fg-rgb),.15)")}`,
  titleCss: "font-weight:500;font-size:1.2rem;letter-spacing:0;", btnRadius: "0px", btnCase: "uppercase", btnCss: "letter-spacing:.14em;font-size:.78rem;", corner: "0px",
  footLine: HAIR_N,
});
export const LANTERN_CSS = lookCss({
  hWeight: "400", hLine: "1.05", hSpace: "0",
  cardBox: "var(--surface)", cardPad: ".7rem", cardRadius: "18px", cardBorder: `${K("outline-w", "1px")} solid ${K("outline", HAIR_N)}`, cardShadow: SOFT,
  photoRadius: "12px", titleCss: "font-weight:400;font-size:1.1rem;letter-spacing:0;",
  btnRadius: "999px", btnCase: "none", btnCss: "letter-spacing:.02em;", corner: "18px", glassRadius: "18px", footLine: HAIR_N,
});
export const GUTTER_CSS = lookCss({
  hWeight: "400", hCase: "uppercase", hLine: ".95", hSpace: "-.005em",
  navRule: "4px", navLine: K("outline", "rgb(var(--fg-rgb))"),
  cardBox: "var(--surface)", cardPad: ".6rem", cardRadius: "0px", cardBorder: `${K("outline-w", "4px")} solid ${K("outline", "rgb(var(--fg-rgb))")}`,
  cardShadow: `${K("shadow-x", "5px")} ${K("shadow-x", "5px")} 0 ${K("shadow", "rgb(var(--fg-rgb))")}`,
  cardHover: `translate:-2px -3px;box-shadow:calc(${K("shadow-x", "5px")} + 3px) calc(${K("shadow-x", "5px")} + 3px) 0 ${K("shadow", "rgb(var(--fg-rgb))")};`,
  frameW: "3px", frameLine: K("outline", "rgb(var(--fg-rgb))"),
  titleCase: "uppercase", titleCss: "font-weight:400;font-size:1rem;line-height:1;",
  priceCss: "background:rgb(var(--fg-rgb));color:var(--bg-color);padding:.12rem .5rem !important;font-weight:800;display:inline-block;",
  btnRadius: "0px", btnCase: "uppercase", btnW: "3px", btnLine: K("outline", "rgb(var(--fg-rgb))"), btnShadow: "hard", btnX: "5px", btnCss: "font-weight:800;letter-spacing:.04em;",
  corner: "0px", glassW: "4px", glassLine: K("outline", "rgb(var(--fg-rgb))"), glassShadow: `${K("shadow-x", "5px")} ${K("shadow-x", "5px")} 0 ${K("shadow", "rgb(var(--fg-rgb))")}`,
  footRule: "4px", footLine: K("outline", "rgb(var(--fg-rgb))"),
});
export const SIGNAL_CSS = lookCss({
  hWeight: "700", hLine: ".95", hSpace: "-.03em", navRule: "2px", navLine: K("outline", "rgb(var(--fg-rgb))"),
  titleCss: "font-size:1.3rem !important;font-weight:700;letter-spacing:-.02em;", priceCss: "font-weight:700;",
  btnRadius: "0px", btnCase: "uppercase", btnCss: "letter-spacing:.08em;", corner: "0px", footRule: "2px", footLine: K("outline", "rgb(var(--fg-rgb))"),
  rows: { columns: "2.6rem minmax(0,1fr)", hover: "rgba(var(--fg-rgb),.05)" },
});
export const KILN_CSS = lookCss({
  hWeight: "800", hLine: "1", hSpace: "-.02em", centred: true,
  photoRadius: "50%", photoShadow: `${K("shadow-x", "0px")} ${K("shadow-x", "0px")} 0 ${K("shadow", "rgba(var(--fg-rgb),.12)")}`,
  titleCss: "font-weight:800;font-size:1.05rem;", btnRadius: "999px", btnCase: "none", btnCss: "letter-spacing:.02em;", corner: "20px", glassRadius: "24px",
  footLine: HAIR_N, footCurve: "0px",
});
export const ALMANAC_CSS = lookCss({
  hWeight: "600", hLine: "1.1", hSpace: "0", navRule: "2px", navLine: K("outline", "rgb(var(--fg-rgb))"),
  titleCss: "font-size:1.05rem;font-weight:700;", priceCss: "font-family:var(--heading-font);font-weight:600;",
  btnRadius: "0px", btnCase: "uppercase", btnW: "2px", btnLine: K("outline", "rgb(var(--fg-rgb))"), btnCss: "font-family:var(--heading-font);letter-spacing:.1em;font-size:.74rem;",
  corner: "0px", glassW: "2px", glassLine: K("outline", "rgb(var(--fg-rgb))"), footRule: "2px", footLine: K("outline", "rgb(var(--fg-rgb))"),
  rows: { columns: "2.4rem minmax(0,1fr)", line: "dotted", hover: "var(--surface)" },
});
export const CONSOLE_CSS = lookCss({
  hWeight: "700", hLine: "1.15", hSpace: "0", navLine: HAIR_N,
  cardBorder: `${K("outline-w", "1px")} solid ${K("outline", HAIR_N)}`, cardPad: ".6rem", cardBox: "var(--surface)", cardHover: "translate:0 0;",
  titleCss: "font-size:.95rem;font-weight:700;", btnRadius: "0px", btnCase: "none", btnW: "1px", btnLine: K("outline", "var(--accent)"), btnCss: "letter-spacing:0;font-weight:400;",
  corner: "0px", footLine: HAIR_N,
});
export const PICNIC_CSS = lookCss({
  hWeight: "600", hLine: "1.05", hSpace: "0", centred: true,
  cardBox: "var(--surface)", cardPad: ".8rem", cardRadius: "24px", cardBorder: `${K("outline-w", "0px")} solid ${K("outline", HAIR_N)}`, cardShadow: SOFT,
  photoRadius: "18px", titleCss: "font-weight:700;font-size:1.05rem;", btnRadius: "999px", btnCase: "none", btnShadow: "drop", btnY: "5px",
  btnShadowColour: "rgba(var(--fg-rgb),.25)", btnCss: "font-weight:800;letter-spacing:.01em;", corner: "24px", glassRadius: "24px", footLine: HAIR_N, footCurve: "32px",
});
export const CUTOUT_CSS = lookCss({
  hWeight: "400", hCase: "uppercase", hLine: ".92", hSpace: "-.01em",
  navRule: "3px", navLine: K("outline", "rgb(var(--fg-rgb))"), tilt: "1.5deg",
  cardPad: ".4rem", photoRadius: "0px", photoShadow: `0 ${K("shadow-x", "6px")} ${K("shadow-x", "6px")} -2px ${K("shadow", "rgba(var(--fg-rgb),.3)")}`,
  titleCase: "uppercase", titleCss: "font-weight:400;font-size:1rem;line-height:1;",
  priceCss: "background:rgb(var(--fg-rgb));color:var(--bg-color);padding:.12rem .5rem !important;font-weight:700;display:inline-block;",
  btnRadius: "0px", btnCase: "uppercase", btnCss: "letter-spacing:.06em;font-weight:800;", corner: "0px", footRule: "3px", footLine: K("outline", "rgb(var(--fg-rgb))"),
});
export const REEL_CSS = lookCss({
  hWeight: "700", hCase: "uppercase", hLine: ".95", hSpace: ".01em", navLine: HAIR_N,
  hoverPhoto: "scale:1.04;", cardHover: "translate:0 0;",
  titleCase: "uppercase", titleCss: "font-size:1rem;font-weight:700;letter-spacing:.04em;",
  btnRadius: "0px", btnCase: "uppercase", btnCss: "letter-spacing:.12em;", corner: "0px", footLine: HAIR_N,
});

const HAIR_U = "rgba(var(--fg-rgb),.14)";
/** Aurel (24 November 2026, the owner's Figma "Aurel" design): a thin still banner, a centred spaced wordmark, small capital
 * links, untinted 4:5 photos numbered 01, 02… in the corner, a wide first product, underlined text-link buttons. */
export const AUREL_CSS = lookCss({
  hWeight: "500", hLine: ".9", hSpace: "-.04em", navLine: `color-mix(in srgb, var(--accent) 20%, transparent)`,
  titleCss: "font-weight:500;font-size:1.35rem;letter-spacing:-.01em;", priceCss: "font-size:.8rem;letter-spacing:.04em;",
  btnRadius: "0px", btnCase: "uppercase", btnCss: "letter-spacing:.12em;font-size:.72rem;font-weight:600;", corner: "0px", footLine: HAIR_U,
  extra: `
${S} .fm-announce{font-size:9px;font-weight:400 !important;letter-spacing:.1em;padding-top:.45rem !important;padding-bottom:.45rem !important;}
${S} header[data-section="navigation"] .fm-logo{font-family:var(--heading-font);font-weight:500 !important;letter-spacing:.22em !important;text-transform:uppercase;}
@media (max-width:767px){${S} header[data-section="navigation"] .fm-logo{letter-spacing:.12em !important;}}
${S} header[data-section="navigation"] .fm-hdr-cart{background:transparent !important;color:inherit !important;box-shadow:none;padding-left:0;padding-right:0;font-size:10px;letter-spacing:.08em;text-transform:uppercase;}
${S} header[data-section="navigation"] nav a,${S} header[data-section="navigation"] nav button{font-size:10px;letter-spacing:.08em;text-transform:uppercase;}
${S} .fm-card .fm-photo-frame img{filter:none;}
${S} :is([data-studio-label="Product grid"],[class*="showcase-grid-"]){counter-reset:aurel;}
${S} [class*="showcase-grid-"] > * > .fm-card{counter-increment:aurel;}
${S} [class*="showcase-grid-"] > * > .fm-card > div:first-child::after{content:counter(aurel, decimal-leading-zero);position:absolute;left:14px;bottom:12px;font-size:10px;letter-spacing:.08em;color:rgb(var(--fg-rgb));z-index:2;}
${S} [data-studio-label="Product grid"] > .fm-card{counter-increment:aurel;}
${S} [data-studio-label="Product grid"] > .fm-card .fm-photo-frame::after{content:counter(aurel, decimal-leading-zero);position:absolute;left:14px;bottom:12px;font-size:10px;letter-spacing:.08em;color:rgb(var(--fg-rgb));z-index:2;}
@media (min-width:1024px){${S} [data-studio-label="Product grid"] > .fm-card:first-child{grid-column:span 2;grid-row:span 2;}}
${S} .fm-card-meta{font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;}
${S} .fm-footer-brand > .fm-footer-name{font-size:23px;line-height:1;letter-spacing:0;text-transform:none;}
${S} .fm-footer-brand > .fm-footer-name span{font-weight:600;}
${S} footer[data-fm-footer] .fm-footer-main{align-items:baseline;}
`,
});

/** Slow Season (24 November 2026, the owner's Figma "Slow Season" design): a tight heavy wordmark, small links, numbered
 * product photos on a soft tile, a big footer name. */
export const SLOWSEASON_CSS = lookCss({
  hWeight: "600", hCase: "uppercase", hLine: ".82", hSpace: "-.06em", navLine: HAIR_U,
  titleCss: "font-weight:600;font-size:1rem;letter-spacing:-.02em;", priceCss: "font-size:.85rem;",
  btnRadius: "0px", btnCase: "uppercase", btnCss: "letter-spacing:.12em;font-size:.7rem;font-weight:500;", corner: "0px", footLine: HAIR_U,
  extra: `
${S} .fm-announce{font-size:10px;letter-spacing:.13em;}
${S} header[data-section="navigation"] .fm-logo{font-family:var(--heading-font);font-weight:700 !important;letter-spacing:-.06em !important;text-transform:uppercase;}
${S} header[data-section="navigation"] nav a,${S} header[data-section="navigation"] nav button{font-size:13px;letter-spacing:0;text-transform:none;}
${S} .fm-card .fm-photo-frame{background:var(--surface);}
${S} :is([data-studio-label="Product grid"],[class*="showcase-grid-"]){counter-reset:slow;}
${S} [class*="showcase-grid-"] > * > .fm-card{counter-increment:slow;}
${S} [class*="showcase-grid-"] > * > .fm-card > div:first-child::after{content:counter(slow, decimal-leading-zero);position:absolute;left:18px;top:16px;font-size:10px;letter-spacing:.08em;color:rgb(var(--fg-rgb));z-index:2;}
${S} [data-studio-label="Product grid"] > .fm-card{counter-increment:slow;}
${S} [data-studio-label="Product grid"] > .fm-card .fm-photo-frame::after{content:counter(slow, decimal-leading-zero);position:absolute;left:18px;top:16px;font-family:var(--heading-font);font-size:10px;font-weight:600;color:rgb(var(--fg-rgb));z-index:2;}
${S} .fm-footer-brand > p:first-of-type,${S} .fm-footer-brand > p:first-of-type span{color:inherit !important;}
${S} footer[data-fm-footer] > div:first-of-type{display:grid;grid-template-columns:minmax(0,1fr);gap:28px 48px;align-items:start;padding-top:var(--fm-footer-pad, 72px);}
${S} footer[data-fm-footer] :is(.fm-footer-main,.fm-footer-brand){display:contents;}
${S} .fm-footer-brand > *{margin:0;}
${S} .fm-footer-brand > .fm-footer-name{order:1;grid-column:1 / -1;padding-bottom:48px;margin-bottom:12px;border-bottom:1px solid color-mix(in srgb, currentColor 20%, transparent);text-align:left;line-height:.9;letter-spacing:0;}
${S} .fm-footer-brand > p:first-of-type,${S} .fm-footer-brand > p:first-of-type span{font-size:clamp(40px, 9vw, 150px);}
${S} .fm-footer-brand > p:first-of-type span{line-height:.9;letter-spacing:-.06em;text-transform:uppercase;}
${S} footer[data-fm-footer] .fm-footer-contact{order:2;display:block;padding:0;border:0;}
${S} footer[data-fm-footer] .fm-footer-contact .fm-footer-heading{display:none;}
${S} footer[data-fm-footer] .fm-footer-contact .fm-footer-contact-big{font-family:var(--body-font);font-size:inherit;line-height:1.7;letter-spacing:0;}
${S} footer[data-fm-footer] .fm-footer-contact .fm-footer-contact-big a{text-decoration:none;}
${S} .fm-footer-brand > [data-studio-label="Footer location"]{display:none;}
${S} .fm-footer-brand > p:not(.fm-footer-name),${S} .fm-footer-brand > p:not(.fm-footer-name) span{order:3;font-family:var(--body-font);font-weight:inherit;max-width:22rem;}
${S} .fm-footer-brand > .fm-footer-social{order:3;}
${S} footer[data-fm-footer] .fm-footer-groups{order:4;}
${S} .fm-footer-groups nav{min-width:10rem;}
${S} .fm-footer-heading{font-size:9px;font-weight:500;letter-spacing:.12em;}
${S} footer[data-fm-footer] :is(.fm-footer-legal,.fm-footer-bar){order:5;grid-column:1 / -1;}
${S} footer[data-fm-footer] .fm-footer-main + .fm-footer-rule{margin-top:calc(var(--fm-footer-pad, 72px) - 28px);}
@media (min-width:768px){${S} footer[data-fm-footer] > div:first-of-type{grid-template-columns:minmax(0,1fr) minmax(0,44rem);}
${S} footer[data-fm-footer] .fm-footer-contact{grid-column:1;grid-row:2;}
${S} .fm-footer-brand > p:not(.fm-footer-name),${S} .fm-footer-brand > .fm-footer-social{grid-column:1;}
${S} footer[data-fm-footer] .fm-footer-groups{grid-column:2;grid-row:2 / span 3;justify-self:stretch;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));row-gap:0;}}
`,
});

/** Catalogue (24 November 2026, the owner's Figma "Catalogue" design): a split opening inside a paper margin, an ink button
 * with an acid arrow, an acid caption tag, each product numbered "No. 001" on a paper tag, a staggered grid with ink rules. */
export const CATALOGUE_CSS = lookCss({
  hWeight: "400", hLine: ".83", hSpace: "-.06em", navLine: HAIR_N,
  titleCss: "font-weight:500;font-size:clamp(18px,1.8vw,26px);letter-spacing:-.01em;", priceCss: `font-family:var(--body-font);font-size:.72rem;`,
  btnRadius: "0px", btnCase: "none", btnCss: "font-size:.75rem;font-weight:600;", corner: "0px", footLine: HAIR_N,
  extra: `
${S} ::selection{background:var(--accent-2);color:rgb(var(--fg-rgb));}
${S} header[data-section="navigation"] .fm-logo{font-family:var(--body-font) !important;font-size:17px !important;font-weight:600 !important;letter-spacing:.2em !important;text-transform:uppercase;}
${S} header[data-section="navigation"] .fm-hdr-cart{background:transparent !important;color:inherit !important;box-shadow:none;padding-left:0;padding-right:0;font-size:13px;}
${S} header[data-section="navigation"] nav a,${S} header[data-section="navigation"] nav button{font-size:13px;letter-spacing:0;text-transform:none;}
${S} .fm-split{padding:6vw 3.2vw 3.2vw;gap:4.5vw;grid-template-columns:.86fr 1.14fr;min-height:calc(100svh - 76px);}
${S} .fm-split.fm-split-flip{grid-template-columns:1.14fr .86fr;}
${S} .fm-split-copy{padding:0;}
${S} .fm-split-eyebrow{font-family:var(--body-font);font-size:11px;letter-spacing:.15em;}
${S} .fm-split-title{margin:24px 0 0;font-size:var(--fm-split-title, clamp(64px, 7.2vw, 116px));}
${S} .fm-split-accent{font-style:italic;}
${S} .fm-split-body{font-family:var(--heading-font);font-size:21px;line-height:1.4;color:rgb(var(--fg-rgb));}
${S} .fm-split-link{width:auto;gap:48px;padding:14px 17px;border:0;background:var(--btn-bg, rgb(var(--fg-rgb)));color:var(--btn-text, var(--bg-color));font-size:12px;letter-spacing:0;text-transform:none;}
${S} .fm-split-link svg{color:var(--accent-2);}
${S} .fm-split-link:hover{color:var(--btn-text, var(--bg-color));gap:60px;}
${S} .fm-split-photo{min-height:580px;}
${S} .fm-split-caption{left:auto;right:18px;bottom:18px;padding:10px 12px;background:var(--accent-2);color:rgb(var(--fg-rgb));font-family:var(--body-font);letter-spacing:0;text-transform:none;}
${S} .fm-split-plus{display:none;}
${S} section:has(> .animate-marquee){padding-top:13px;padding-bottom:13px;font-family:var(--body-font);}
${S} :is([data-studio-label="Product grid"],[class*="showcase-grid-"]){counter-reset:cat;}
${S} [class*="showcase-grid-"] > * > .fm-card{counter-increment:cat;}
${S} [data-studio-label="Product grid"] > .fm-card{counter-increment:cat;}
${S} [class*="showcase-grid-"] > * > .fm-card > div:first-child::before,${S} [data-studio-label="Product grid"] > .fm-card .fm-photo-frame::before{content:counter(cat, decimal-leading-zero);position:absolute;left:12px;top:12px;z-index:2;padding:7px 9px;background:var(--bg-color);color:rgb(var(--fg-rgb));font-family:var(--body-font);font-size:9px;}
${S} [class*="showcase-grid-"] > * > .fm-card > div:first-child:has(.fm-soldout,.fm-card-tag)::before,${S} [data-studio-label="Product grid"] > .fm-card .fm-photo-frame:has(.fm-soldout,.fm-card-tag)::before{top:auto;bottom:12px;}
${S} [class*="showcase-grid-"] > * > .fm-card .fm-card-title::before,${S} [data-studio-label="Product grid"] > .fm-card .fm-card-title::before{content:none;}
${S} .fm-card .fm-photo-frame{background:var(--surface);}
${S} .fm-card .fm-photo-frame img{filter:none;}
${S} .fm-card-meta{font-size:11px;}
${S} .fm-card h3,${S} .fm-card [class*="title"]{font-family:var(--heading-font);}
@media (min-width:1024px){
${S} [class*="showcase-grid-"] > :nth-child(3n+2){margin-top:4vw;}
${S} [class*="showcase-grid-"] > :nth-child(3n){margin-top:8vw;}
${S} [data-studio-label="Product grid"] > .fm-card:nth-child(3n+2){margin-top:4vw;}
${S} [data-studio-label="Product grid"] > .fm-card:nth-child(3n){margin-top:8vw;}
}
@media (max-width:767px){${S} .fm-split,${S} .fm-split.fm-split-flip{padding:38px 20px 20px;gap:42px;grid-template-columns:1fr;}${S} .fm-split-photo{height:430px;min-height:0;}}
${S} .fm-footer-brand > p:first-of-type span{color:var(--accent-2);font-family:var(--heading-font);letter-spacing:-.04em;}
${S} .fm-footer-brand > p:first-of-type,${S} .fm-footer-brand > p:first-of-type span{font-size:clamp(38px,5vw,74px);}
${S} footer[data-fm-footer] > div:first-of-type{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:32px 24px;align-items:start;padding-top:var(--fm-footer-pad, 56px);}
${S} footer[data-fm-footer] :is(.fm-footer-main,.fm-footer-brand){display:contents;}
${S} .fm-footer-brand > *{margin:0;}
${S} .fm-footer-brand > .fm-footer-name{order:1;grid-column:1 / -1;text-align:left;line-height:.92;letter-spacing:0;text-transform:uppercase;}
${S} footer[data-fm-footer] .fm-footer-contact{order:2;display:block;padding:0;border:0;}
${S} footer[data-fm-footer] .fm-footer-contact .fm-footer-heading{display:none;}
${S} footer[data-fm-footer] .fm-footer-contact .fm-footer-contact-big{font-family:var(--body-font);font-size:inherit;line-height:1.7;letter-spacing:0;}
${S} footer[data-fm-footer] .fm-footer-contact .fm-footer-contact-big a{text-decoration:none;}
${S} .fm-footer-brand > [data-studio-label="Footer location"]{display:none;}
${S} footer[data-fm-footer] .fm-footer-groups{order:3;display:flex;flex-direction:column;gap:8px;}
${S} .fm-footer-groups .fm-footer-heading{display:none;}
@media (max-width:767px){${S} footer[data-fm-footer] .fm-footer-groups{gap:22px;}}
${S} .fm-footer-brand > p:has(> [data-studio-copy="footerAbout"]){order:4;grid-column:1 / -1;max-width:20rem;}
${S} .fm-footer-brand > p:has(> [data-studio-copy="footerAbout"]) span{font-size:17px;line-height:1.7;font-weight:400;}
${S} footer[data-fm-footer] :is(.fm-footer-legal,.fm-footer-bar){order:5;grid-column:1 / -1;}
${S} footer[data-fm-footer] .fm-footer-main + .fm-footer-rule{margin-top:var(--fm-footer-pad, 56px);}
@media (min-width:768px){${S} footer[data-fm-footer] > div:first-of-type{grid-template-columns:1.2fr 1fr 1fr 1fr;gap:30px;}
${S} .fm-footer-brand > .fm-footer-name{grid-column:auto;}
${S} .fm-footer-brand > p:has(> [data-studio-copy="footerAbout"]){grid-column:auto;}
${S} footer[data-fm-footer] .fm-footer-main + .fm-footer-rule{margin-top:max(var(--fm-footer-pad, 56px), 96px);}}
`,
});

/** Gallery (25 November 2026, round three phase 2): a big-photo shop with few products. Large untinted photos, quiet
 * spaced capitals, prices set small under the title, thin text-link buttons. */
export const GALLERY_CSS = lookCss({
  hWeight: "400", hLine: ".98", hSpace: "-.02em", navLine: K("outline", "rgba(var(--border-rgb),.7)"),
  hoverPhoto: "scale:1.015;", cardHover: "translate:0 0;",
  titleCss: "font-weight:400;font-size:1.3rem;letter-spacing:-.01em;", priceCss: "font-size:.8rem;font-variant-numeric:tabular-nums;",
  btnRadius: "0px", btnCase: "none", btnCss: "letter-spacing:0;font-size:.8rem;font-weight:500;", corner: "0px", footLine: HAIR_U, footRule: "1px",
  extra: `
${S} header[data-section="navigation"] .fm-logo{letter-spacing:-.01em !important;text-transform:none;font-weight:400 !important;}
${S} .fm-card .fm-photo-frame img{filter:none;}
${S} .fm-card-meta{font-size:.75rem;}
${S} .fm-eyebrow{letter-spacing:.16em;}
${S}.fm-bag .fm-bag-cta,${S}.fm-bag .fm-bag-upsell-btn{letter-spacing:0;}
${S} .fm-footer-brand [data-studio-copy="footerAbout"]{font-family:var(--body-font);font-weight:inherit;}
`,
});

/** Warehouse (25 November 2026): a large catalogue. Bold condensed capitals, a dense grid with hairline frames, square
 * price tags in the accent, flat square buttons. */
export const WAREHOUSE_CSS = lookCss({
  hWeight: "400", hCase: "uppercase", hLine: ".9", hSpace: "-.01em", navRule: "2px", navLine: K("outline", "rgb(var(--fg-rgb))"),
  frameW: "0px", frameLine: K("outline", "rgb(var(--fg-rgb))"), cardHover: "translate:0 -2px;",
  titleCase: "uppercase", titleCss: "font-family:var(--body-font);font-weight:600;letter-spacing:.02em;",
  priceCss: "font-weight:600;font-variant-numeric:tabular-nums;",
  btnRadius: "0px", btnCase: "uppercase", btnCss: "letter-spacing:.08em;font-weight:800;", corner: "0px", footRule: "2px", footLine: K("outline", "rgb(var(--fg-rgb))"),
  extra: `
${S} .fm-card .fm-photo-frame{background:var(--surface);}
${S} .fm-card .fm-photo-frame img{filter:none;}
${S} .fm-card-meta{font-size:.7rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;}
${S} header[data-section="navigation"] .fm-logo{text-transform:uppercase;letter-spacing:-.01em !important;}
${S} .fm-split-title{font-size:var(--fm-split-title, clamp(44px, 5.2vw, 84px));line-height:.92;letter-spacing:-.02em;}
@media (max-width:767px){${S} .fm-split-title{font-size:var(--fm-split-title-phone, 40px);}}
${S} .fm-split-eyebrow{font-size:13px;font-weight:600;letter-spacing:.08em;color:var(--accent);}
${S} .fm-split-copy{padding:clamp(48px,7vw,108px) 2.2vw 44px;}
${S} .fm-split-body{font-size:16px;line-height:1.55;color:rgba(var(--fg-rgb),.72);margin-bottom:24px;}
${S} .fm-showcase-head h2{font-size:clamp(30px,3.4vw,48px);line-height:1;}
${S} .fm-showcase-link{font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;}
${S} footer[data-fm-footer][data-footer-design] .fm-footer-giant{text-transform:${K("heading-case", "uppercase")};font-weight:var(--rp-heading-weight,800);letter-spacing:-.01em;}
${S} :is(input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),textarea,select){border:1px solid rgba(var(--fg-rgb),.35);background-color:var(--bg-color);}
@media (max-width:767px){${S} h1{font-size:clamp(34px, 11vw, 60px);line-height:.95;}}
${S} header[data-section="navigation"] nav a,${S} header[data-section="navigation"] nav button{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;}
`,
});

/** Larder (25 November 2026): food and drink. A warm serif, products on soft rounded tiles, rounded buttons. */
export const LARDER_CSS = lookCss({
  hWeight: "400", hLine: "1.04", hSpace: "-.015em", navLine: HAIR_U,
  photoRadius: "14px", cardHover: "translate:0 -3px;",
  titleCss: "font-family:var(--body-font, inherit);font-size:.92rem;font-weight:600;letter-spacing:0;", priceCss: "font-weight:600;color:var(--accent);",
  btnRadius: "999px", btnCase: "none", btnCss: "letter-spacing:.01em;font-weight:600;", corner: "14px", inputRadius: "12px", footLine: HAIR_U,
  // Berry Market (30 November 2026): photos without a frame, plain question rows with a + mark, a calmer opening title.
  extra: `
${S} .fm-card .fm-photo-frame img{filter:none;}
${S} .fm-card .fm-photo-frame{padding:0;background:transparent;}
${S} .fm-eyebrow{letter-spacing:.12em;}
${S} .fm-split-title{line-height:1.04;letter-spacing:-.015em;}
${S} .fm-faq-list details[class][id]{background:transparent !important;border:0 !important;border-bottom:1px solid rgba(var(--border-rgb),.9) !important;border-radius:0 !important;padding:20px 0 !important;}
${S} .fm-faq-list summary{list-style:none;display:block;padding-right:40px;font-weight:600;background-image:linear-gradient(var(--accent),var(--accent)),linear-gradient(var(--accent),var(--accent));background-repeat:no-repeat;background-size:14px 1.5px,1.5px 14px;background-position:right 4px center,right 10.25px center;}
${S} .fm-faq-list summary::-webkit-details-marker{display:none;}
${S} .fm-faq-list summary::marker{content:none;}
${S} .fm-faq-list details[open] summary{background-size:14px 1.5px,0 0;}
${S} header[data-section="navigation"] nav a,${S} header[data-section="navigation"] nav button{font-size:14px;letter-spacing:0;text-transform:none;}
${S} [data-studio-label="Search, sort & stock bar"] > div > div *{text-transform:none;letter-spacing:0;font-size:14px;}
${S} [data-store-region="notFoundCode"]{font-family:var(--body-font, inherit) !important;font-size:12px !important;font-weight:600 !important;letter-spacing:.16em;opacity:1 !important;color:var(--accent);}
${S} [data-store-region="notFoundHeading"]{font-size:clamp(40px, 5vw, 64px);line-height:1.04;letter-spacing:-.015em;}
${S} [data-store-region="notFoundProducts"] .fm-card > span:first-child{border-radius:${v("photo-radius", "14px")};}
${S} [data-store-region="notFoundProducts"] .fm-card-price{color:var(--accent);font-weight:600;opacity:1;}
${S} [data-studio-label="Category chips"] > *{text-transform:none;letter-spacing:0;font-size:14px;font-weight:500;padding:9px 18px;border-color:rgba(var(--border-rgb),1);}
${S} [data-studio-label="Category chips"] > button:first-child{text-transform:lowercase;}
${S} [data-studio-label="Category chips"] > button:first-child::first-letter{text-transform:uppercase;}
${S} [data-studio-label="Category chips"] > [aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--btn-text, var(--bg-color));}
${S} [data-studio-label="Search, sort & stock bar"] > div{border-top:0;border-bottom:0;}
${S} [data-studio-label="Search, sort & stock bar"] button,${S} [data-studio-label="Search, sort & stock bar"] select{text-transform:none;letter-spacing:0;font-size:14px;font-weight:500;}
${S} [data-studio-label="Search, sort & stock bar"] > div > button:first-child{padding:0 18px;border:1px solid rgb(var(--fg-rgb));border-radius:999px;}
${S} .fm-pdp-crumb{border-bottom:0 !important;}
${S} .fm-pdp-crumb,${S} .fm-pdp-crumb *{text-transform:none !important;letter-spacing:0 !important;font-size:13px !important;}
@media (max-width:767px){${S} div:has(> .fm-card-title + .fm-card-price-wrap){flex-direction:column;align-items:flex-start;gap:2px;}}
`,
});

/** Salon (25 November 2026): appointments. A light serif, airy spacing, pill buttons, soft photo corners. */
export const SALON_CSS = lookCss({
  hWeight: "500", hLine: "1", hSpace: "-.01em", navLine: "transparent",
  photoRadius: "18px", cardHover: "translate:0 0;", hoverPhoto: "scale:1.02;",
  titleCss: "font-size:1.3rem;font-weight:500;", priceCss: "font-size:.85rem;letter-spacing:.04em;",
  btnRadius: "999px", btnCase: "uppercase", btnCss: "letter-spacing:.14em;font-size:.72rem;font-weight:600;", corner: "18px", inputRadius: "8px", footLine: HAIR_U,
  extra: `
${S} .fm-card .fm-photo-frame img{filter:none;}
${S} .fm-eyebrow{letter-spacing:.16em;}
${S} header[data-section="navigation"] .fm-logo{font-style:italic;font-weight:500 !important;letter-spacing:-.01em !important;}
${S} header[data-section="navigation"] nav a,${S} header[data-section="navigation"] nav button{font-size:12px;letter-spacing:.12em;text-transform:uppercase;}
`,
});

/** Workshop (25 November 2026): classes. Geometric display type, rounded cards on the surface, chunky buttons with a
 * small drop shadow. */
export const WORKSHOP_CSS = lookCss({
  hWeight: "700", hLine: ".95", hSpace: "-.03em", navLine: HAIR_N,
  frameW: "2px", frameLine: K("outline", "rgb(var(--fg-rgb))"),
  cardBox: "var(--surface)", cardPad: ".6rem", cardRadius: "16px", photoRadius: "12px",
  titleCss: "font-size:1.1rem;font-weight:700;", priceCss: "font-weight:600;",
  btnRadius: "14px", btnCase: "none", btnShadow: "drop", btnX: "3px", btnCss: "font-weight:700;letter-spacing:0;", corner: "16px", inputRadius: "12px",
  glassRadius: "16px", footCurve: "24px", footLine: HAIR_N,
  extra: `
${S} section[data-section="big-intro"]{padding-top:1.75rem !important;padding-bottom:1.25rem !important;}
${S} .fm-card .fm-photo-frame img{filter:none;}
${S} .fm-card-meta{font-weight:700;letter-spacing:.04em;}
${S} header[data-section="navigation"] nav a,${S} header[data-section="navigation"] nav button{font-weight:700;}
${S} .fm-split-title{font-size:var(--fm-split-title, clamp(44px, 5.4vw, 88px));line-height:.95;letter-spacing:-.03em;}
@media (max-width:767px){${S} .fm-split-title{font-size:var(--fm-split-title-phone, 42px);}}
`,
});

/** Commission (25 November 2026; Walnut Portfolio, 2 December 2026): made to order. A book serif with italics, rounded photos and round buttons. */
export const COMMISSION_CSS = lookCss({
  hWeight: "400", hLine: "1.02", hSpace: "-.015em", navLine: HAIR_N,
  photoRadius: "12px", cardHover: "translate:0 0;", hoverPhoto: "scale:1.03;",
  titleCss: "font-size:1.3rem;font-weight:400;font-style:italic;", priceCss: "font-size:.85rem;font-variant-numeric:tabular-nums;",
  btnRadius: "999px", btnCase: "none", btnCss: "letter-spacing:0;font-size:.9rem;font-weight:600;", corner: "12px", inputRadius: "10px", footLine: HAIR_N,
  extra: `
${S} .fm-card .fm-photo-frame img{filter:none;}
${S} .fm-split-title{letter-spacing:-.025em;line-height:1;}
${S} header[data-section="navigation"] .fm-logo{letter-spacing:-.01em !important;font-weight:400 !important;}
${S} header[data-section="navigation"] nav a,${S} header[data-section="navigation"] nav button{font-size:14px;letter-spacing:0;text-transform:none;}
`,
});

/** Each template's own stylesheet, by id. A template missing here fails the coverage test. */
export const TEMPLATE_CSS: Record<TemplateStyleId, string> = {
  marquee: MARQUEE_CSS, shelf: SHELF_CSS, atlas: ATLAS_CSS, mosaic: MOSAIC_CSS, arch: ARCH_CSS, market: MARKET_CSS, index: INDEX_CSS,
  folio: FOLIO_CSS, lantern: LANTERN_CSS, gutter: GUTTER_CSS, signal: SIGNAL_CSS, kiln: KILN_CSS, almanac: ALMANAC_CSS, console: CONSOLE_CSS,
  picnic: PICNIC_CSS, cutout: CUTOUT_CSS, reel: REEL_CSS, aurel: AUREL_CSS, slowseason: SLOWSEASON_CSS, catalogue: CATALOGUE_CSS,
  gallery: GALLERY_CSS, warehouse: WAREHOUSE_CSS, larder: LARDER_CSS, salon: SALON_CSS, workshop: WORKSHOP_CSS, commission: COMMISSION_CSS,
};

/** Which template a design draws, or "" for any other look. */
export function templateStyleId(design: StorefrontTokenInput | null | undefined): TemplateStyleId | "" {
  const s = design?.themeStyle;
  return (TEMPLATE_STYLE_IDS as readonly string[]).includes(s) ? (s as TemplateStyleId) : "";
}

/** Framed cards in the Riso Press look: the outline and the hard shadow its other boxes have (Style › Riso Press). */
const RISO_FRAMED_CARDS_CSS = "[data-fm-store][data-fm-store] .fm-card{border:var(--rp-outline-w) solid var(--rp-outline);box-shadow:var(--rp-shadow-x) var(--rp-shadow-x) 0 var(--rp-shadow-color);}";

/** The stylesheet of the design's print style: Riso, one of the templates, or nothing for the standard look. */
export function themeStyleCss(design: StorefrontTokenInput | null | undefined): string {
  const d = design || {};
  if (d.themeStyle === "riso") return RISO_STOREFRONT_CSS + risoGrainCss(d) + (cardDesign(d) === "framed" ? RISO_FRAMED_CARDS_CSS : "");
  const id = templateStyleId(d);
  // The press's own settings come last, so a changed control always wins over the template's look.
  if (id) return TEMPLATE_BASE_CSS + TEMPLATE_CSS[id] + templateKnobCss(d);
  // The Standard style (starter websites, older looks) still gets the shared readable floor for faint words.
  return d.themeStyle === "default" ? FAINT_FLOOR_CSS : "";
}
