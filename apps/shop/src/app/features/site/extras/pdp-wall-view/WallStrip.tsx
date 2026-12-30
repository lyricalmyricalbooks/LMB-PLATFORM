// The button under Add to bag that opens "See it on your wall". It loads by itself, only on a product that has it, and the
// full-screen view loads on the first press.
import { lazy, Suspense, useState } from "react";
import { getCopy } from "../../storeCopy";
import { regionProps } from "../../storefrontRegions";
import { smallPhotoUrl } from "../../photoSources";
import { PAINTS, Room } from "./rooms";
import { frameOf, sizeText, wallSize, type WallView } from "./wall";
import "./wall.css";

const WallViewer = lazy(() => import("./WallViewer"));

export interface WallChoice { name: string; label: string; now: string; values: { value: string; label: string; out?: boolean }[]; pick: (value: string) => void }
export interface WallStripProps {
  design: any;
  product: any;
  view: WallView;
  unit: "cm" | "in";
  country: string;
  picks: Record<string, string>;
  variant: any;
  choices: WallChoice[];
  /** The page's own Add to bag: its words, its look, and whether it went in (false sends the shopper back to the page). */
  buy: { label: string; price?: string; off?: boolean; added?: boolean; add: () => boolean; look: { className: string; style: any } };
}

export default function WallStrip(p: WallStripProps) {
  const [open, setOpen] = useState(false);
  const size = wallSize(p.view, p.picks, p.variant);
  if (!size && !open) return null;
  const photo = (p.product.photos || []).find((x: any) => x?.url === p.view.photo);
  const art = size && { src: smallPhotoUrl(photo, 480), crop: p.view.crop, ratio: p.view.ratio, w: size.w, h: size.h, frame: frameOf(p.picks, p.variant?.name) };
  return <>
    {size && art && <button type="button" {...regionProps("productWallView")} className="wv-strip" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <span className="wv-strip-pic"><Room room="sofa" paint={PAINTS[0]} art={art} close /></span>
      <span className="wv-strip-say"><strong>{getCopy(p.design, "pdpWallButton")}</strong><small>{getCopy(p.design, "pdpWallButtonLine", { size: sizeText(size, p.unit) })}</small></span>
    </button>}
    {open && <Suspense fallback={null}><WallViewer {...p} onClose={() => setOpen(false)} /></Suspense>}
  </>;
}
