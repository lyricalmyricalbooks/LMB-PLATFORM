// Finishing touches (designer stage 9, 24 December 2026): the edge a part ends on, the shape of its photos and a photo
// that hangs over the next part. All CSS, scoped to `#section-<id>`, and nothing at all until one is picked.
// - An edge is cut out of the part itself (a mask) and the next part moves up under it, so the next part's own colour or
//   photo shows through and nobody has to match two colours by hand.
// - The next part gets the room it loses back as a clear border, which its own background runs under.
import type { OptionItem } from "./sectionStyleHelpers";
import { PHONE_MAX } from "../features/site/breakpoints";

export const EDGE_SHAPES: OptionItem[] = [
  { value: "", label: "Straight" },
  { value: "line", label: "Line" },
  { value: "curve", label: "Curve" },
  { value: "slope", label: "Slope" },
  { value: "wave", label: "Wave" },
];
export const PHOTO_FRAMES: OptionItem[] = [
  { value: "", label: "As it is" },
  { value: "square", label: "Square" },
  { value: "rounded", label: "Rounded" },
  { value: "arch", label: "Arch" },
  { value: "oval", label: "Oval" },
];
export const PHOTO_HANGS: OptionItem[] = [
  { value: "", label: "No" },
  { value: "little", label: "A little" },
  { value: "more", label: "More" },
];

/** What is left of the part's last strip, in a box of 1440 by 100. Also drawn on the designer's own tiles. */
export const EDGE_PATHS: Record<string, string> = {
  curve: "M0 0H1440Q720 200 0 0Z",
  slope: "M0 0H1440L0 100Z",
  wave: "M0 0H1440V60C1200 0 960 100 720 50C480 0 240 100 0 40Z",
};
const EDGE_ROOM = "clamp(28px,4.5vw,72px)";
const HANG_PX: Record<string, number> = { little: 56, more: 120 };
const FRAME_CSS: Record<string, string> = {
  square: "border-radius:0", rounded: "border-radius:24px", arch: "border-radius:999px 999px 0 0", oval: "border-radius:50%",
};

/** Kinds of part whose photos sit in a frame of their own (`data-photo-frame`), so a shape shows. */
export const FRAMED_PHOTO_TYPES = new Set(["ImageWithTextSection", "MulticolumnSection", "TeamSection", "GallerySection"]);
/** The layouts whose photo stands free on the part's own colour, so it can hang over the next part. */
const HANGING_DESIGNS = new Set(["", "quote", "over"]);
export const canHang = (type: string, s: any): boolean => type === "ImageWithTextSection" && HANGING_DESIGNS.has(s?.design || "");
export const hasFramedPhoto = (type: string, s: any): boolean => type === "ImageWithTextSection" ? canHang(type, s) : FRAMED_PHOTO_TYPES.has(type);

/** CSS for one part's finishing touches; "" when none is picked. */
export function finishingCss(sectionId: string, type: string, s: any): string {
  const root = "#section-" + String(sectionId).replace(/[^a-zA-Z0-9_-]/g, "");
  let css = "";
  const path = EDGE_PATHS[s?.edgeShape];
  if (s?.edgeShape === "line") css += `${root}{border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent)}`;
  if (path) {
    const svg = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 100' preserveAspectRatio='none'%3E%3Cpath d='${path}'/%3E%3C/svg%3E")`;
    const mask = `linear-gradient(black 0 0) top/100% calc(100% - ${EDGE_ROOM} + 1px) no-repeat,${svg} bottom/100% ${EDGE_ROOM} no-repeat`;
    css += `${root} [data-studio-spacing]{border-bottom:calc(${EDGE_ROOM} / 2) solid transparent}`
      + `${root}{z-index:1;margin-bottom:calc(-1 * ${EDGE_ROOM});-webkit-mask:${mask};mask:${mask}}`
      + `${root} + * [data-studio-spacing]{border-top:${EDGE_ROOM} solid transparent}`
      // The page's last part ends on the footer, which sits outside the page's own clipped box.
      + `main:has(${root}:last-child){overflow-x:clip;overflow-y:visible}main:has(${root}:last-child) ~ footer{border-top:${EDGE_ROOM} solid transparent}`;
  }
  const frame = hasFramedPhoto(type, s) ? FRAME_CSS[s?.photoFrame] : undefined;
  if (frame) {
    css += `${root} [data-photo-frame]{${frame};overflow:hidden}`;
    if (s.photoFrame === "arch" || s.photoFrame === "oval") css += `${root} [data-photo-frame="tall"]{aspect-ratio:4/5}`;
  }
  const hang = canHang(type, s) && !path ? HANG_PX[s?.photoHang] : 0;
  // The last part of a page has nothing to hang over. On phones the photo sits above the words, so it stays put.
  if (hang) {
    const own = `${root}:not(:last-child)`;
    css += `@media (min-width:${PHONE_MAX + 1}px){${own}{z-index:1}${own} [data-studio-spacing]{padding-bottom:0!important}`
      + `${own} [data-photo-frame]{align-self:end;margin-bottom:-${hang}px;z-index:1}${own} [data-photo-frame]:not(.fm-iwt-o-photo) ~ *{padding-bottom:72px}`
      + `${own} + * [data-studio-spacing],${own} + :not(:has([data-studio-spacing])){border-top:${hang}px solid transparent}}`;
  }
  return css;
}
