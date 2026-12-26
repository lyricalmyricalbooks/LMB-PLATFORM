// A built-in page's own look (Studio › click the page › Layout, Look and Colours, 24 December 2026). These keys live on
// the page itself (`accountPage`, `page404`…), never on the shop, so they reach only that page:
//   pageLook          "" follows the shop (`utilityPagesDesign`); "lines" | "soft" | "quiet" | "open" for this page alone
//   pageSchemeId      a colour set for what sits between the header and the footer; "scheme-yours" uses pageOwnColours
//   pagePhotoPlace    "" | "right" | "left" beside a short page's words, "top" above a page that lists things, or
//                     "behind" the words of the missing page
//   pagePhotoUrl (with its library record beside it, mediaRef.ts), pagePhotoAlt
// Nothing set draws the page exactly as before.
import { OWN_SCHEME_ID, SOFT_SCHEME_ID, contrastRatio, findScheme, ownScheme, readableOn, resolveScheme, schemeList, schemeVars, softScheme, type FullScheme } from "./colorSchemes";

export type PageKind = "" | "soft" | "quiet" | "open";
const kind = (v: unknown): PageKind => (v === "soft" || v === "quiet" || v === "open" ? v : "");
/** The look of search, menus, pop-ups and other things that open over any page: the shop's. */
export const siteKind = (design: any): PageKind => kind(design?.utilityPagesDesign);
/** The look of the page being drawn: its own, else the shop's. */
export const pageKind = (design: any): PageKind => (design?.pageLook ? kind(design.pageLook) : siteKind(design));

/** The colours picked for this page, or null (= the shop's). `design` is the page's own, after resolveSurfaceDesign. */
export function pageScheme(design: any): FullScheme | null {
  const id = design?.pageSchemeId;
  if (!id || id === "scheme-default") return null;
  if (id === OWN_SCHEME_ID) return ownScheme(design.pageOwnColours);
  if (id === SOFT_SCHEME_ID) return softScheme(design);
  const found = findScheme(schemeList(design), id);
  return found ? resolveScheme(found) : null;
}

/** Everything between the shop's header and footer (StoreChrome) in the page's own colours. */
export function pageSchemeCss(design: any): string {
  const s = pageScheme(design);
  return s ? `[data-page-content][data-page-content] > :not(style,link,script){${schemeVars(s)}background-color:var(--bg-color);color:var(--text-color);}` : "";
}

const inColours = (design: any, s: FullScheme): any => ({
  ...design, backgroundColor: s.background, textColor: s.text, primaryColor: s.accent, surfaceColor: s.surface, surfaceRaisedColor: s.surface,
  mutedTextColor: s.muted, borderColor: s.border, buttonColor: s.buttonBg, buttonTextColor: s.buttonText, checkoutBgColor: s.background,
});

/**
 * Checkout has no shop header around it and draws dark and light pages differently, so there the colours become the design's
 * own. A checkout background the page's words can't be read on brings words that can (a dark blue page gets light words).
 */
export function withPageColours(design: any): any {
  const s = pageScheme(design);
  if (s) return { ...inColours(design, s), checkoutAccentColor: undefined };
  const background = String(design?.checkoutBgColor || ""), ratio = background ? contrastRatio(String(design?.textColor || ""), background) : null;
  const own = ratio !== null && ratio < 3 ? ownScheme({ background, text: readableOn(background), button: design.buttonColor }) : null;
  if (!own) return design;
  const accent = design.checkoutAccentColor && (contrastRatio(String(design.checkoutAccentColor), background) ?? 0) >= 3 ? design.checkoutAccentColor : undefined;
  return { ...inColours(design, own), checkoutAccentColor: accent };
}

export type PagePhoto = { place: "right" | "left" | "top" | "behind"; url: string; alt: string; media?: unknown; position?: string };
export function pagePhoto(design: any): PagePhoto | null {
  const place = design?.pagePhotoPlace, url = String(design?.pagePhotoUrl || "");
  if (!url || (place !== "right" && place !== "left" && place !== "top" && place !== "behind")) return null;
  const x = Number(design.pagePhotoUrl__focalX ?? 50), y = Number(design.pagePhotoUrl__focalY ?? 50);
  return { place, url, alt: String(design.pagePhotoAlt || ""), media: design.pagePhotoUrl__media, position: x === 50 && y === 50 ? undefined : `${x}% ${y}%` };
}
/** A photo above a list belongs to the list, not to the event, class or booking opened from it. */
const PLAIN_QUERY = /^(preview|utm_\w+|fbclid|gclid|lang|ref|template|bookings|tag)$/;
export const showsTopPhoto = (search: string): boolean => [...new URLSearchParams(search).keys()].every(k => PLAIN_QUERY.test(k));
