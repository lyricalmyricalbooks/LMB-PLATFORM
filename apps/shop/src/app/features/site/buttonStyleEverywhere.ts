// Look › Buttons › Style reaches every button (26 December 2026). Until now it was drawn on the product page, in the header
// and in the newsletter box only: the buttons in a page's sections stayed filled, and "Soft" was drawn as an outline. A
// website made before that keeps its look; picking a style in the designer (admin/studio/lastPick.ts) turns this on
// (`buttonStyleEverywhere`). A section's own button style or colour still wins. Pure.
const IN_SECTIONS = "[data-fm-store] [data-section-id]";
/** Buttons that take the website's button colour in their own style, and the ones styled by class. */
const TINTED = `${IN_SECTIONS} [style*="background-color: var(--btn-bg"]`;
const CLASSES = [".fm-split-btn:not(.fm-split-btn-ghost)", ".fm-mc-lead-btn", ".fm-banner-card-btn", ".fm-contact-send", ".fm-po-btn:not(.fm-po-btn-ghost)", ".fm-duo-btn", ".fm-page-btn", ".fm-cl-open-btn"]
  .map(c => `${IN_SECTIONS} ${c}:not([style*="background"])`).join(",");
const SOFT = "color-mix(in srgb,currentColor 14%,transparent)";

export function buttonStyleEverywhereCss(d: any): string {
  const style = d?.buttonStyle;
  if (d?.buttonStyleEverywhere !== true || (style !== "outline" && style !== "soft")) return "";
  const soft = style === "soft", face = soft ? SOFT : "transparent";
  // The words follow the section they stand in, so an outline on a dark photo or a coloured band can always be read.
  return `${TINTED}{--btn-bg:${face};--btn-text:currentColor;border:1px solid ${soft ? "transparent" : "currentColor"};}`
    + `${CLASSES}{background:${face};color:inherit;border:1px solid ${soft ? "transparent" : "currentColor"};}`;
}

const isSoft = (d: any) => d?.buttonStyleEverywhere === true && d?.buttonStyle === "soft";
/** What a button that isn't filled is drawn on: nothing, or Soft's light tint of its own words. */
export const openFace = (d: any): string => (isSoft(d) ? SOFT : "transparent");
/** The line around a button that isn't filled: Soft has none. */
export const openEdge = (d: any, colour: string): string => `1px solid ${isSoft(d) ? "transparent" : colour}`;
