// The shop's own drawing (24 December 2026): one picture, uploaded once in Studio › Look › Your drawing, that can sit in the
// corner of the footer, on the page a wrong link opens and in the full-screen phone menu. With "Draw it in one colour" it
// takes the colour of the words around it, so one picture works on every background. Decoration only: screen readers skip it.
import type { CSSProperties } from "react";

export const shopDrawingUrl = (d: any): string => String(d?.shopDrawingUrl || "").trim();
export type DrawingPlace = "footerDrawing" | "notFoundDrawing" | "phoneMenuDrawing";
/** Whether the drawing shows in this place: a picture is there and its switch is on. */
export const drawingIn = (d: any, place: DrawingPlace): boolean => Boolean(shopDrawingUrl(d)) && d?.[place] === true;
export const footerDrawingSize = (d: any): number => {
  const n = Number(d?.footerDrawingSize);
  return Number.isFinite(n) && n > 0 ? Math.max(160, Math.min(1000, n)) : 560;
};

/** Look › Your drawing › "Drawing colour": the colour a one-colour drawing takes everywhere; empty = the words beside it. */
export const drawingColour = (d: any): string => {
  const colour = String(d?.shopDrawingColor || "").trim();
  return d?.shopDrawingOneColour === true && colour && !/[;{}<>]/.test(colour) ? colour : "";
};

export function ShopDrawing({ design, className = "", eager = false, style }: { design: any; className?: string; /** On screen as the page opens. */ eager?: boolean; style?: CSSProperties }) {
  const url = shopDrawingUrl(design);
  if (!url) return null;
  const one = design?.shopDrawingOneColour === true;
  return (
    <span aria-hidden="true" data-one-colour={one ? "" : undefined} data-studio-target="style:drawing" data-studio-label="Your drawing"
      className={`fm-drawing ${className}`} style={{ ...(one ? { ["--fm-drawing" as any]: `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")` } : {}), ...style, ...(drawingColour(design) ? { color: drawingColour(design) } : {}) }}>
      <img src={url} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
    </span>
  );
}
