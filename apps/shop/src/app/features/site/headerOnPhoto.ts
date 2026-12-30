// "On your opening photo" (Header and menu, 24 December 2026): the home page's header lies over the first photo, in light
// or dark words, until the page scrolls. One rule for the header, the panel and the tests.
import { groupSections } from "./sectionGroups";

export type HeaderOnPhoto = "" | "light" | "dark";
export const headerOnPhoto = (design: any): HeaderOnPhoto => (design?.headerOnPhoto === "light" || design?.headerOnPhoto === "dark" ? design.headerOnPhoto : "");

/** The home page's opening when it is a photo that runs under the header; null for anything else (or with a part above it). */
export function openingPhoto(design: any): any | null {
  const first = (design?.heroPage?.sections || []).find((s: any) => s && s.visible !== false), s = first?.settings || {};
  if (!first || groupSections(design, "headerSections").length) return null;
  const lit = first.type === "PhotoOpeningSection" ? !!s.imageUrl && s.layout !== "words" && s.layout !== "drawing"
    : first.type === "ImageBannerSection" ? !!s.imageUrl
    : first.type === "SplitOpeningSection" ? !!s.imageUrl && s.layout === "image-top"
    // A colour band runs under the header like a photo does (features/site/bandLayout.ts).
    // So does the picture half of "Half and half" (halfLayout.ts); the header's other half lies over the page.
    : first.type === "MulticolumnSection" ? s.cardStyle === "halves" && !!s.imageUrl
    : first.type === "ProductShowcaseGridSection" ? s.gridStyle === "band" || s.gridStyle === "halves" && !!s.leadImageUrl
    : (first.type === "SlideshowSection" || first.type === "VideoHeroSection") && s.wordsLook === "photo";
  return lit ? first : null;
}
