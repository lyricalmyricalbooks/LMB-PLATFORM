import { useId } from "react";

const INK = "var(--rp-on-tile)", WHITE = "var(--rp-surface)", MINT = "var(--rp-tile-mint)", SKY = "var(--rp-tile-sky)", APRICOT = "var(--rp-tile-apricot)", LILAC = "var(--rp-tile-lilac)";

/**
 * Colophon's own shopfront (site/pages/scenes.js) with this shop's name on its sign: the one sign-up puts up piece by
 * piece (join/front.js). `open` has its door ajar and people on their way in.
 */
export function ShopFront({ name, services, open = false, wide = false }: { name: string; services: boolean; open?: boolean; wide?: boolean }) {
  const id = useId();
  const shown = name || "Your shop", size = Math.min(19, (190 / Math.max(7, shown.length)) * 1.75);
  return (
    <svg className="rp-front" viewBox={wide ? "0 20 640 250" : "372 16 268 254"} role="img" aria-labelledby={id} focusable="false">
      <title id={id}>{open ? `${shown}, with its door open` : shown}</title>
      <rect x={wide ? -2000 : -900} y="252" width={wide ? 5000 : 2400} height="10" fill={INK} />
      <rect x="408" y="92" width="206" height="160" rx="18" fill={WHITE} />
      <rect x="428" y="152" width="88" height="68" rx="12" fill={SKY} />
      {services
        ? <><path d="M452 206v-28a14 14 0 0128 0v28z" fill={INK} /><circle cx="466" cy="181" r="7" fill={APRICOT} /><rect x="490" y="184" width="14" height="25" rx="5" fill={LILAC} /></>
        : <><rect x="444" y="182" width="27" height="27" rx="7" fill={WHITE} /><rect x="444" y="191" width="27" height="7" fill={APRICOT} /><path d="M471 188h4a7 7 0 010 14h-4" fill="none" stroke={INK} strokeWidth="5" /><rect x="486" y="176" width="22" height="33" rx="6" fill={LILAC} /></>}
      <rect x="428" y="209" width="88" height="11" rx="5" fill={INK} />
      <path d="M534 252v-68a28 28 0 0156 0v68z" fill={open ? INK : MINT} />
      {open ? <path d="M534 252v-68q0-17 14-22v90z" fill={MINT} /> : <circle cx="578" cy="212" r="4.5" fill={INK} />}
      {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${396 + i * 46} 82h46v36a23 19 0 01-46 0z`} fill={i % 2 ? LILAC : INK} />)}
      <rect x="396" y="78" width="230" height="16" rx="8" fill={INK} />
      <rect x="452" y="69" width="8" height="10" fill={INK} /><rect x="562" y="69" width="8" height="10" fill={INK} />
      <rect x="418" y="30" width="186" height="40" rx="12" fill={WHITE} />
      <text x="511" y={50 + size * 0.35} textAnchor="middle" fontWeight="700" fontSize={size.toFixed(1)} letterSpacing="-.4" fill={INK}>{shown}</text>
      {wide && ([[INK, INK], [WHITE, WHITE], [INK, LILAC]] as const).map(([head, body], i) => (
        <g key={i} className="rp-front-walk" transform={`translate(${70 + i * 92} 0)`}><circle cx="0" cy="184" r="14" fill={head} /><path d="M-23 252v-6a23 34 0 0146 0v6z" fill={body} /></g>
      ))}
    </svg>
  );
}
