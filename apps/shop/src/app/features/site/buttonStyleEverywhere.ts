// Look › Buttons › Style reaches every button (26 December 2026). Until now it was drawn on the product page, in the header
// and in the newsletter box only: the buttons in a page's sections stayed filled, and "Soft" was drawn as an outline. A
// website made before that keeps its look; picking a style in the designer (admin/studio/lastPick.ts) turns this on
// (`buttonStyleEverywhere`). A section's own button style or colour still wins. Pure.
const IN_SECTIONS = "[data-fm-store] [data-section-id]";
/** Buttons that take the website's button colour in their own style, and the ones styled by class. */
const TINTED = `${IN_SECTIONS} [style*="background-color: var(--btn-bg"]`;
const FILLED = [".fm-split-btn:not(.fm-split-btn-ghost)", ".fm-mc-lead-btn", ".fm-banner-card-btn", ".fm-contact-send", ".fm-po-btn:not(.fm-po-btn-ghost)", ".fm-duo-btn", ".fm-page-btn", ".fm-cl-open-btn"];
const CLASSES = FILLED.map(c => `${IN_SECTIONS} ${c}:not([style*="background"])`).join(",");
/** The filled ones, a part's own colour included, but not one the part drew as an outline or a link. */
const SHADED = FILLED.map(c => `${IN_SECTIONS} ${c}:not([style*="background-color: transparent"])`).join(",");
/** A part whose own Style is Solid stays filled on an outlined or soft website: SectionComponents' `btnS` marks its button. */
const OWN_SOLID = '[style*="--own-solid"]';
const each = (list: string, more: string) => list.split(/,(?=\[data-fm-store)/).map(s => s + more).join(",");
const SOFT = "color-mix(in srgb,currentColor 14%,transparent)";

export function buttonStyleEverywhereCss(d: any): string {
  const style = d?.buttonStyle;
  if (d?.buttonStyleEverywhere !== true || (style !== "outline" && style !== "soft")) return "";
  const soft = style === "soft", face = soft ? SOFT : "transparent";
  // The words follow the section they stand in, so an outline on a dark photo or a coloured band can always be read.
  return `${each(TINTED, `:not(${OWN_SOLID})`)}{--btn-bg:${face};--btn-text:currentColor;border:1px solid ${soft ? "transparent" : "currentColor"};}`
    + `${each(CLASSES, `:not(${OWN_SOLID})`)}{background:${face};color:inherit;border:1px solid ${soft ? "transparent" : "currentColor"};}`;
}

/** Every button a section draws by its own class, the second ones beside them included. */
const ALL = [".fm-split-btn", ".fm-mc-lead-btn", ".fm-mc-split-btn", ".fm-banner-card-btn", ".fm-contact-send", ".fm-po-btn", ".fm-duo-btn", ".fm-page-btn", ".fm-cl-open-btn", ".fm-cl-open-btn2", ".fm-iwt-cta-btn"]
  .map(c => `${IN_SECTIONS} ${c}`).join(",");

/**
 * The same for All capitals and Shadow. A part's own Letters choice (`--own-case`) wins, and a starter that draws its own
 * button shadow (`--template-btn-shadow`) keeps that one. Only filled buttons get a shadow: it would show through the others.
 */
export function buttonDetailsEverywhereCss(d: any): string {
  const caps = d?.buttonUppercase, shadow = d?.buttonShadow;
  const letters = d?.buttonUppercaseEverywhere === true && typeof caps === "boolean" ? `${TINTED},${ALL}{text-transform:var(--own-case,${caps ? "uppercase" : "none"});}` : "";
  const filled = (d?.buttonStyle || "solid") === "solid" || d?.buttonStyleEverywhere !== true;
  const drop = (on: boolean) => `{box-shadow:var(--template-btn-shadow,${on ? "0 10px 22px -8px rgba(0,0,0,.45)" : "none"});}`, all = `${TINTED},${SHADED}`;
  const depth = d?.buttonShadowEverywhere === true && typeof shadow === "boolean"
    ? all + drop(shadow && filled) + (shadow && !filled ? each(all, OWN_SOLID) + drop(true) : "") : "";
  return letters + depth;
}

const isSoft = (d: any) => d?.buttonStyleEverywhere === true && d?.buttonStyle === "soft";
/** What a button that isn't filled is drawn on: nothing, or Soft's light tint of its own words. */
export const openFace = (d: any): string => (isSoft(d) ? SOFT : "transparent");
/** The line around a button that isn't filled: Soft has none. */
export const openEdge = (d: any, colour: string): string => `1px solid ${isSoft(d) ? "transparent" : colour}`;
