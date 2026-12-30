// The shop card as a customer holds it: the shop's name and colour, a picture, what is on it and the code the till scans.
// Drawn from its own width (container units), so it is the same card at any size: the account, the thank-you page and the
// admin's preview (admin/shopcard/ShopCardPage.tsx).
import { useEffect, useState, type CSSProperties } from "react";
import { cardInk, type ShopCard } from "../../../../shared/shopCard";
import { CardPicture } from "./CardPicture";
import "./shopPass.css";

export type PassLine = { label: string; value: string };

/** A scan code, black on white whatever the website's colours are: a scanner needs the contrast. */
export function ScanCode({ text, label, className }: { text: string; label: string; className?: string }) {
  const [code, setCode] = useState<{ path: string; size: number } | null>(null);
  useEffect(() => {
    let live = true;
    void import("qrcode-generator").then(({ default: qrcode }) => {
      if (!live) return;
      const made = qrcode(0, "M");
      made.addData(text);
      made.make();
      const size = made.getModuleCount();
      let path = "";
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (made.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
      setCode({ path, size });
    }).catch(() => { /* the card still says who they are; the till can find them by name */ });
    return () => { live = false; };
  }, [text]);
  const size = code?.size || 25;
  return (
    <svg className={className} viewBox={`-2 -2 ${size + 4} ${size + 4}`} role="img" aria-label={label} shapeRendering="crispEdges" data-clarity-mask="true">
      <rect x="-2" y="-2" width={size + 4} height={size + 4} fill="white" />{code && <path d={code.path} fill="black" />}
    </svg>
  );
}

export function ShopPass({ look, shop, icon, top, lines, code, codeLabel = "", style }: {
  look: Pick<ShopCard, "colour" | "picture">; shop: string; /** The shop's own small picture; without one, its first letter. */ icon?: string;
  /** The figure in the corner: their points. */ top?: PassLine | null; /** Up to three things under the picture. */ lines: PassLine[];
  code?: string; codeLabel?: string; style?: CSSProperties;
}) {
  const ink = cardInk(look.colour);
  return (
    <div className="shop-pass" style={{ background: look.colour, color: ink, ...style }}>
      <div className="shop-pass-top">
        {icon ? <img src={icon} alt="" /> : <i aria-hidden="true" style={{ background: ink, color: look.colour }}>{shop.trim().charAt(0).toUpperCase()}</i>}
        <b>{shop}</b>
        {top && <span><small>{top.label}</small>{top.value}</span>}
      </div>
      <CardPicture name={look.picture} className="shop-pass-picture" />
      <dl>{lines.slice(0, 3).map((line) => <div key={line.label}><dt>{line.label}</dt><dd data-clarity-mask="true">{line.value}</dd></div>)}</dl>
      <div className="shop-pass-code">{code ? <ScanCode text={code} label={codeLabel} /> : <span aria-hidden="true" />}</div>
    </div>
  );
}
