// The sample rooms of "See it on your wall", drawn to scale: one unit is one centimetre, x = 0 is the middle and y = 0 is
// where the wall meets the floor. Drawings, not photos, so they stay small and match no shop's look by accident.
// Colours are a picture's own, each a `--wv-…` token with its drawn default.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { FLOOR, FRAME_WIDTH, hang, type Crop, type Frame, type RoomId } from "./wall";

export const ROOM_IDS: RoomId[] = ["sofa", "desk", "bed", "hall"];
/** The wall colours, in the order of the words in Text & labels (`pdpWallPaints`). The last is dark: marks on it are white. */
export const PAINTS = ["var(--wv-sky,#cbe1f5)", "var(--wv-white,#f7f5f0)", "var(--wv-peach,#fbdcc6)", "var(--wv-mint,#c6e8d7)", "var(--wv-butter,#fbe6b2)", "var(--wv-navy,#24455f)"];
const DARK = PAINTS[5];
const FRAME_INK: Record<Exclude<Frame, "">, string> = { oak: "var(--wv-oak,#c98b55)", black: "var(--wv-ink,#1f1e1b)", white: "var(--wv-frame-white,#fbfaf6)", walnut: "var(--wv-walnut,#6b4630)", gold: "var(--wv-gold,#c9a24b)", silver: "var(--wv-silver,#b9bcc0)" };
const INK = "var(--wv-ink,#1f1e1b)", OAK = "var(--wv-oak,#c98b55)", OAK2 = "var(--wv-c3,#a96f3d)", LEAF = "var(--wv-c4,#2f7d57)", LEAF2 = "var(--wv-c5,#4f9d74)";
const R = (x: number, y: number, w: number, h: number, f: string, r = 3) => <rect x={x} y={y} width={w} height={h} rx={r} fill={f} />;
const Plant = ({ x, s = 1 }: { x: number; s?: number }) => <g transform={`translate(${x} 0) scale(${s})`}>
  {[-52, -26, 0, 26, 52].map((turn, i) => <path key={turn} d="M0-30C-17-52-13-88 0-108 13-88 17-52 0-30z" transform={`rotate(${turn} 0 -30)`} fill={i % 2 ? LEAF2 : LEAF} />)}
  <path d="M-19-36h38l-5 32h-28z" fill="var(--wv-c6,#d9683f)" />{R(-22, -40, 44, 8, "var(--wv-c7,#c2562f)", 3)}<path d="M-12-4l-3 6M12-4l3 6" stroke={OAK2} strokeWidth="4" strokeLinecap="round" /></g>;

const FURNITURE: Record<RoomId, ReactNode> = {
  sofa: <>
    <ellipse cx="0" cy="17" rx="150" ry="13" fill="var(--wv-c8,#f6efe1)" />
    {R(-88, -6, 7, 14, OAK2, 2)}{R(81, -6, 7, 14, OAK2, 2)}
    {R(-84, -82, 168, 58, "var(--wv-c9,#3c63ae)", 14)}{R(-80, -78, 52, 46, "var(--wv-c10,#4d78c6)", 9)}{R(-26, -78, 52, 46, "var(--wv-c10,#4d78c6)", 9)}{R(28, -78, 52, 46, "var(--wv-c10,#4d78c6)", 9)}
    {R(-82, -44, 164, 20, "var(--wv-c11,#5b87d4)", 8)}{R(-84, -26, 168, 24, "var(--wv-c9,#3c63ae)", 7)}
    {R(-100, -60, 26, 58, "var(--wv-c12,#34589c)", 12)}{R(74, -60, 26, 58, "var(--wv-c12,#34589c)", 12)}
    <rect x="-66" y="-68" width="30" height="30" rx="6" fill="var(--wv-c13,#ffcb9f)" transform="rotate(-8 -51 -53)" />
    <Plant x={-134} />
    {R(130, -152, 4, 154, INK, 2)}<ellipse cx="132" cy="3" rx="20" ry="4" fill={INK} /><path d="M106-138a26 26 0 0152 0z" fill="var(--wv-c14,#ffcf5c)" />
  </>,
  desk: <>
    {R(-70, -76, 140, 6, OAK)}{R(-64, -70, 6, 74, OAK2, 2)}{R(58, -70, 6, 74, OAK2, 2)}{R(18, -70, 40, 20, "var(--wv-c15,#dba36f)", 2)}<circle cx="38" cy="-60" r="2.400" fill={INK} />
    {R(-26, -104, 44, 27, INK, 3)}{R(-32, -78, 56, 3, "var(--wv-c16,#8c8a84)", 1)}
    {R(-60, -92, 6, 16, "var(--wv-c6,#d9683f)", 1)}{R(-53, -96, 7, 20, "var(--wv-c17,#efc7f8)", 1)}{R(-45, -90, 5, 14, "var(--wv-c4,#2f7d57)", 1)}
    {R(50, -110, 3, 34, INK, 1)}{R(42, -78, 19, 3, INK, 1)}<path d="M36-108a15 15 0 0131 0z" fill="var(--wv-c14,#ffcf5c)" />
    <path d="M-20 4v-40M20 4v-40" stroke={INK} strokeWidth="5" strokeLinecap="round" />{R(-25, -46, 50, 8, "var(--wv-c6,#d9683f)", 4)}<path d="M-20-44v-36a20 20 0 0140 0v36" fill="none" stroke={INK} strokeWidth="5" />
    <Plant x={112} s={0.9} />
  </>,
  bed: <>
    {R(-84, -106, 168, 104, OAK, 10)}{R(-80, -48, 160, 44, "var(--wv-c18,#f8f5ee)", 8)}
    {R(-72, -76, 66, 34, "var(--wv-paper,#fff)", 12)}{R(6, -76, 66, 34, "var(--wv-paper,#fff)", 12)}<path d="M-84-38a12 12 0 0112-10H72a12 12 0 0112 10V0H-84z" fill="var(--wv-c20,#7fb7e4)" />{R(-84, -38, 168, 12, "var(--wv-c21,#a9d2f1)", 5)}
    {R(-78, -2, 7, 8, OAK2, 2)}{R(71, -2, 7, 8, OAK2, 2)}
    {R(94, -52, 44, 50, "var(--wv-c15,#dba36f)", 4)}<circle cx="116" cy="-36" r="2.600" fill={INK} /><circle cx="116" cy="-16" r="2.600" fill={INK} />{R(94, -28, 44, 2, OAK2, 0)}{R(114, -76, 4, 24, INK, 1)}<path d="M100-74a16 16 0 0132 0z" fill="var(--wv-c14,#ffcf5c)" />
    {R(-138, -52, 44, 50, "var(--wv-c15,#dba36f)", 4)}<circle cx="-116" cy="-36" r="2.600" fill={INK} /><circle cx="-116" cy="-16" r="2.600" fill={INK} />{R(-138, -28, 44, 2, OAK2, 0)}{R(-128, -58, 24, 6, "var(--wv-c6,#d9683f)", 1)}{R(-126, -64, 20, 6, "var(--wv-c17,#efc7f8)", 1)}
  </>,
  hall: <>
    {R(-146, -207, 92, 209, "var(--wv-paper,#fff)", 2)}{R(-140, -203, 80, 203, "var(--wv-c22,#efe9dc)", 1)}{R(-131, -192, 62, 78, "var(--wv-c23,#e0d8c6)", 3)}{R(-131, -104, 62, 92, "var(--wv-c23,#e0d8c6)", 3)}<circle cx="-68" cy="-98" r="3.400" fill={INK} />
    {R(-24, -48, 120, 8, OAK, 3)}{R(-16, -40, 7, 42, OAK2, 2)}{R(81, -40, 7, 42, OAK2, 2)}{R(-12, -18, 96, 5, OAK2, 2)}
    <path d="M2-18v-8q0-4 5-4h6l12 7q3 2 3 5z" fill="var(--wv-c6,#d9683f)" /><path d="M32-18v-8q0-4 5-4h6l12 7q3 2 3 5z" fill="var(--wv-c6,#d9683f)" />
    {R(58, -60, 32, 12, "var(--wv-c13,#ffcb9f)", 6)}<Plant x={128} s={0.85} />
  </>,
};

/** The picture itself: the marked part of the product's photo at w × h, in its frame, with a soft shadow. */
export function Art({ src, crop, ratio, w, h, frame, soft }: { src: string; crop: Crop; ratio: number; w: number; h: number; frame: Frame; soft?: boolean }) {
  const id = useId().replace(/:/g, ""), f = frame ? FRAME_WIDTH : 0;
  // Fills w × h without squashing: whichever side the marked part is short on is trimmed evenly.
  const iw = Math.max(w / crop.w, (h / crop.h) * ratio), ih = iw / ratio;
  return <g>
    <defs><clipPath id={`${id}c`}><rect x={-w / 2} y={-h / 2} width={w} height={h} /></clipPath><filter id={`${id}s`} x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation={soft ? 2.6 : 1.4} /></filter></defs>
    <rect x={-w / 2 - f + (soft ? 2.5 : 1)} y={-h / 2 - f + (soft ? 4 : 2)} width={w + 2 * f} height={h + 2 * f} fill={INK} opacity={soft ? 0.42 : 0.22} filter={`url(#${id}s)`} />
    {frame && <rect x={-w / 2 - f} y={-h / 2 - f} width={w + 2 * f} height={h + 2 * f} fill={FRAME_INK[frame]} rx=".5" />}
    <g clipPath={`url(#${id}c)`}><image href={src} x={-(crop.x + crop.w / 2) * iw} y={-(crop.y + crop.h / 2) * ih} width={iw} height={ih} preserveAspectRatio="none" /></g>
    {frame && <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="none" stroke={INK} strokeOpacity=".2" strokeWidth=".5" />}
  </g>;
}

export function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null), [box, set] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => set({ w: el.clientWidth, h: el.clientHeight });
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box] as const;
}

/** Width and height beside the picture. `px` is how many screen pixels one centimetre takes, so the words stay one size. `room` is how much
 *  there is to its left and right, in centimetres from its middle: the height goes on the left when the right has no space. */
export function Measure({ w, h, px, frame, words, dark, room }: { w: number; h: number; px: number; frame: Frame; words: [string, string]; dark?: boolean; room?: [number, number] }) {
  const f = frame ? FRAME_WIDTH : 0, L = -w / 2 - f, R2 = w / 2 + f, T = -h / 2 - f, B = h / 2 + f, g = 11 / px, t = 5 / px, fs = 14 / px;
  const need = R2 + g + (words[1].length * 3.8 + 17) / px, left = !!room && room[1] < need && room[0] > room[1], X = left ? L - g : R2 + g;
  const chip = (x: number, y: number, say: string) => {
    const wd = (say.length * 7.6 + 18) / px, hh = 25 / px;
    return <g><rect x={x - wd / 2} y={y - hh / 2} width={wd} height={hh} rx={hh / 2} fill={INK} /><text x={x} y={y + fs * 0.35} fontSize={fs} textAnchor="middle" fill="var(--wv-paper,#fff)" fontWeight="600" fontFamily="var(--body-font,system-ui,sans-serif)">{say}</text></g>;
  };
  return <g stroke={dark ? "var(--wv-paper,#fff)" : INK} strokeWidth={1.5 / px} fill="none" pointerEvents="none">
    <path d={`M${L} ${B + g - t}v${2 * t}M${L} ${B + g}H${R2}M${R2} ${B + g - t}v${2 * t}`} /><path d={`M${X - t} ${T}h${2 * t}M${X} ${T}V${B}M${X - t} ${B}h${2 * t}`} />
    <g stroke="none">{chip(0, B + g, words[0])}{chip(X + (left ? -8 : 8) / px, 0, words[1])}</g>
  </g>;
}

export type Hung = { src: string; crop: Crop; ratio: number; w: number; h: number; frame: Frame };
/** One room with the picture on its wall. `close` moves in on the picture, for the small one on the button. */
export function Room({ room, paint, art, words, close }: { room: RoomId; paint: string; art?: Hung; words?: [string, string]; close?: boolean }) {
  const [ref, box] = useBox<HTMLDivElement>();
  const shape = box.h ? box.w / box.h : 1.4, at = hang(room, art?.w || 40, art?.h || 40, shape);
  const vh = close ? Math.max(122, (art?.h || 40) * 1.7, ((art?.w || 40) * 1.3) / shape) : at.span, vw = vh * shape, px = box.h / vh || 1, drop = close ? Math.min(0, vh - FLOOR - at.y - (art?.h || 40) / 2 - 22) : 0;
  return <div ref={ref} className="wv-room" style={{ background: paint }}>
    {box.h > 0 && <svg width={box.w} height={box.h} viewBox={`${-vw / 2} ${FLOOR - vh + drop} ${vw} ${vh}`} aria-hidden="true">
      <rect x={-vw} y="0" width={vw * 2} height="80" fill={`color-mix(in srgb, ${paint} 80%, var(--wv-floor,#8a5a2c))`} /><rect x={-vw} y="-7" width={vw * 2} height="7" fill="var(--wv-paper,#fff)" opacity=".55" />
      {FURNITURE[room]}
      {art && <g transform={`translate(${at.x} ${-at.y})`}><Art {...art} />{words && <Measure w={art.w} h={art.h} px={px} frame={art.frame} words={words} dark={paint === DARK} room={[vw / 2 + at.x, vw / 2 - at.x]} />}</g>}
    </svg>}
  </div>;
}
