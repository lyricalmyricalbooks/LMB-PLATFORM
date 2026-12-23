/**
 * The small pictures that fill a tile's quiet corner (second polish pass, 23 December 2026). Julian: "colophon bento like
 * illustrations", so each one is a little bento of its own: flat rounded blocks on one grid, in the tile palette and ink,
 * the way the real screens are built. No outlines, shading, perspective or realistic objects. A picture is decoration: it
 * says what the tile is about, never a number. `BoardTile art="coins"` puts one at the tile's foot, where it gives way to
 * words when the tile is full (board.css, `.rp-tileart`).
 */
import type { ReactNode } from "react";

/* Blocks: p = the main block (white on a coloured tile, the tile's own colour on a white one), q = the companion colour,
   i = ink. Marks on top: x = on ink, y = ink on a light block (as strokes: xs, ys). */
const box = (c: string, x: number, y: number, w: number, h: number, r = 10) => <rect key={`${c}${x}-${y}`} className={c} x={x} y={y} width={w} height={h} rx={Math.min(r, w / 2, h / 2)} />;
const dot = (c: string, x: number, y: number, r: number) => <circle key={`${c}${x}-${y}`} className={c} cx={x} cy={y} r={r} />;
/** A person as two shapes, cut by the block they stand in. */
const person = (c: string, x: number, y: number, s: number) => <g key={`${x}-${y}`}>{dot(c, x, y, 9 * s)}<path className={c} d={`M${x - 17 * s} ${y + 31 * s}a${17 * s} ${17 * s} 0 01${34 * s} 0z`} /></g>;

const ART = {
  coins: <>{box("i", 0, 0, 82, 100, 14)}{[[12, 60], [28, 46], [44, 54]].map(([x, y]) => box("xx", x, y, 11, 88 - y, 5))}{box("xq", 60, 24, 11, 64, 5)}{box("p", 88, 0, 52, 47, 14)}{dot("y", 114, 23.5, 12)}{box("q", 88, 53, 52, 47, 14)}<path className="ys" d="M103 83l22-14M125 69h-10M125 69v10" /></>,
  card: <>{box("p", 34, 0, 106, 66, 14)}{box("q", 34, 14, 106, 13, 0)}{box("i", 0, 30, 108, 70, 14)}{box("xq", 13, 44, 22, 16, 5)}{box("xx", 13, 80, 34, 7, 4)}{dot("xq", 90, 82, 8)}{dot("xx", 79, 82, 8)}</>,
  bank: <>{box("p", 0, 0, 140, 100, 14)}<path className="y" d="M22 40a48 28 0 0196 0z" />{[24, 50, 76, 102].map((x, n) => box(n === 3 ? "q" : "y", x, 47, 14, 30, 5))}{box("y", 18, 83, 104, 7, 4)}</>,
  parcel: <>{box("p", 0, 16, 84, 84, 14)}{box("i", 34, 16, 16, 40, 0)}{box("y", 12, 80, 24, 7, 4)}{box("q", 90, 50, 50, 50, 12)}{box("i", 110, 50, 10, 23, 0)}{box("i", 90, 0, 50, 44, 12)}<path className="xs" d="M105 22l7 7 13-14" /></>,
  truck: <>{box("p", 0, 14, 84, 58, 12)}{box("y", 12, 28, 34, 7, 4)}{box("y", 12, 42, 20, 7, 4)}<path className="i" d="M90 26h22a28 28 0 0128 28v8a10 10 0 01-10 10H90z" /><path className="xq" d="M101 36h10a17 17 0 0116 14h-26z" />{[30, 110].map((x) => <g key={x}>{dot("q", x, 78, 16)}{dot("y", x, 78, 6)}</g>)}</>,
  calendar: <>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => box(n === 6 ? "i" : n === 3 || n === 9 ? "q" : "p", (n % 4) * 36, Math.floor(n / 4) * 35, 31, 30, 9))}<path className="xs" d="M80 50l5 5 9-10" /></>,
  clock: <>{dot("i", 48, 50, 48)}<path className="xs" d="M48 24v26l17 11" />{dot("xq", 48, 50, 5)}{box("p", 102, 2, 38, 28, 10)}{box("q", 102, 36, 38, 28, 10)}{box("p", 102, 70, 38, 28, 10)}</>,
  tickets: <><path className="p" d="M12 12h82v76H12A12 12 0 010 76V62a12 12 0 000-24V24a12 12 0 0112-12z" /><path className="i" d="M100 12h28a12 12 0 0112 12v14a12 12 0 000 24v14a12 12 0 01-12 12h-28z" />{box("y", 24, 28, 46, 9, 5)}{box("y", 24, 44, 30, 7, 4)}{box("q", 24, 62, 26, 14, 7)}{dot("xq", 114, 50, 7)}</>,
  letter: <>{box("p", 0, 10, 124, 90, 14)}<path className="q" d="M14 10h96a14 14 0 0112 7L70 58a13 13 0 01-16 0L2 17a14 14 0 0112-7z" />{box("y", 14, 80, 30, 8, 4)}{dot("i", 122, 18, 18)}<path className="xs" d="M114 18l6 6 10-11" /></>,
  people: <>{box("p", 0, 22, 42, 78, 12)}{person("y", 21, 56, 1)}{box("i", 48, 0, 44, 100, 12)}{person("xq", 70, 42, 1.12)}{box("xx", 57, 84, 26, 7, 4)}{box("q", 98, 22, 42, 78, 12)}{person("y", 119, 56, 1)}</>,
  gift: <>{box("p", 20, 28, 47, 26, 8)}{box("p", 73, 28, 47, 26, 8)}{box("i", 26, 60, 41, 40, 8)}{box("q", 73, 60, 41, 40, 8)}<path className="i" d="M67 23H48a11.500 11.500 0 010-23h7a12 12 0 0112 12z" /><path className="q" d="M73 23h19a11.500 11.500 0 000-23h-7a12 12 0 00-12 12z" /></>,
  receipt: <>{box("q", 68, 0, 72, 60, 14)}{box("y", 98, 14, 28, 7, 4)}{box("y", 98, 28, 18, 7, 4)}<path className="p" d="M12 8h64a12 12 0 0112 12v80l-11-9-11 9-11-9-11 9-11-9-11 9-11-9-11 9V20A12 12 0 0112 8z" />{[24, 38, 52].map((y, n) => <g key={y}>{box("y", 14, y, [34, 26, 30][n], 7, 4)}{box("y", 62, y, 12, 7, 4)}</g>)}{box("i", 96, 66, 44, 34, 12)}<path className="xs" d="M109 83l7 7 12-13" /></>,
  shield: <><path className="i" d="M12 0h62a12 12 0 0112 12v45a43 43 0 01-86 0V12A12 12 0 0112 0z" /><path className="xs xl" d="M26 48l13 13 22-26" />{box("p", 92, 0, 48, 47, 12)}{[106, 116, 126].map((x) => dot("y", x, 23.5, 3.500))}{box("q", 92, 53, 48, 47, 12)}{box("y", 105, 73, 22, 7, 4)}</>,
  key: <>{box("i", 0, 0, 74, 100, 14)}{dot("xq", 37, 32, 17)}{dot("i", 37, 32, 7)}{box("xq", 32, 46, 10, 42, 4)}{box("xq", 40, 64, 13, 8, 3)}{box("xq", 40, 78, 13, 8, 3)}{box("p", 80, 0, 60, 47, 14)}{box("y", 92, 14, 36, 7, 4)}{box("y", 92, 27, 22, 7, 4)}{box("q", 80, 53, 60, 47, 14)}<path className="ys" d="M96 77h27M115 68l9 9-9 9" /></>,
  store: <>{box("p", 6, 40, 128, 60, 12)}{box("q", 18, 58, 54, 30, 8)}<path className="i" d="M84 100V66a16 16 0 0132 0v34z" />{[0, 1, 2, 3].map((n) => <path key={n} className={n % 2 ? "q" : "i"} d={`M${n * 35} ${n === 0 ? 12 : 0}${n === 0 ? "a12 12 0 0112-12h23" : n === 3 ? "h23a12 12 0 0112 12" : "h35"}v${n === 3 ? 22 : 34}a17.500 14 0 01-35 0z`} />)}</>,
  shelf: <>{box("i", 0, 6, 20, 40, 6)}{box("p", 25, 0, 26, 46, 6)}{box("q", 56, 14, 38, 32, 8)}{dot("p", 121, 27, 19)}{box("p", 0, 54, 52, 40, 8)}{box("i", 57, 62, 32, 32, 8)}{box("q", 94, 54, 18, 40, 6)}{box("p", 117, 60, 23, 34, 6)}{box("y", 12, 70, 28, 7, 4)}</>,
  tag: <><path className="p" d="M12 8h50a14 14 0 0110 4l26 30a12 12 0 010 16L72 88a14 14 0 01-10 4H12A12 12 0 010 80V20A12 12 0 0112 8z" />{dot("y", 76, 50, 7)}{box("y", 14, 36, 36, 8, 4)}{box("y", 14, 52, 24, 8, 4)}{box("i", 92, 54, 48, 46, 14)}<path className="xs" d="M107 87l18-20" />{dot("xq", 107, 68, 5)}{dot("xq", 125, 86, 5)}{box("q", 104, 8, 36, 40, 12)}</>,
  globe: <>{box("p", 0, 0, 140, 100, 14)}{[13, 23, 33].map((x) => dot("y", x, 12, 3))}{box("i", 10, 24, 72, 66, 10)}{box("xx", 20, 60, 40, 8, 4)}{box("xq", 20, 74, 24, 8, 4)}{box("q", 88, 24, 42, 30, 10)}{box("q", 88, 60, 42, 30, 10)}</>,
  chat: <><path className="p" d="M14 0h70a14 14 0 0114 14v22a14 14 0 01-14 14H0V14A14 14 0 0114 0z" />{box("y", 16, 15, 58, 7, 4)}{box("y", 16, 28, 36, 7, 4)}<path className="i" d="M54 56h72a14 14 0 0114 14v30H54a14 14 0 01-14-14V70a14 14 0 0114-14z" />{[72, 90, 108].map((x, n) => dot(n === 1 ? "xq" : "xx", x, 78, 5))}{dot("q", 121, 25, 19)}</>,
  star: <>{box("i", 0, 0, 84, 100, 14)}<path className="xq" strokeLinejoin="round" d="M42 20l9 20 21 2-16 14 5 21-19-11-19 11 5-21-16-14 21-2z" />{[0, 1, 2, 3].map((n) => box(n === 0 ? "q" : "p", 90, n * 26, [50, 38, 24, 14][n], 20, 8))}</>,
  list: <>{[0, 1, 2].map((n) => <g key={n}>{box(n === 1 ? "q" : "p", 0, n * 35, 140, 30, 10)}{n < 2 ? dot("i", 18, n * 35 + 15, 9) : box("y", 11, n * 35 + 12, 14, 6, 3)}{n < 2 && <path className="xs xt" d={`M13.500 ${n * 35 + 15}l3 3.500 6-6.500`} />}{box("y", 38, n * 35 + 11.500, [64, 44, 54][n], 7, 4)}</g>)}</>,
  bag: <>{box("p", 0, 18, 84, 82, 14)}<path className="ys" d="M26 42V30a16 16 0 0132 0v12" />{box("i", 90, 0, 50, 47, 12)}<path className="xs" d="M115 14v19M105.500 23.500h19" />{box("q", 90, 53, 50, 47, 12)}{box("y", 102, 73, 26, 7, 4)}</>,
  returns: <>{box("i", 0, 0, 82, 100, 14)}<path className="xs xl" d="M24 34h20a16 16 0 010 34H28M34 22L22 34l12 12" />{box("p", 88, 0, 52, 52, 12)}{box("i", 109, 0, 10, 24, 0)}{box("q", 88, 58, 52, 42, 12)}{box("y", 101, 75, 26, 7, 4)}</>,
  sheet: <>{box("i", 0, 0, 140, 22, 8)}{box("xx", 11, 8, 30, 6, 3)}{[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => box((r === 1 && c === 2) || (r === 2 && c === 1) ? "q" : "p", [0, 57, 101][c], 27 + r * 25, [52, 39, 39][c], 21, 6)))}{[34.500, 59.500, 84.500].map((y, n) => box("y", 11, y, [28, 20, 32][n], 6, 3))}</>,
  link: <>{box("p", 0, 18, 58, 64, 14)}{dot("y", 29, 50, 12)}{box("i", 82, 18, 58, 64, 14)}{dot("xq", 111, 50, 12)}{box("q", 44, 42, 52, 16, 8)}</>,
  chair: <>{box("p", 30, 0, 80, 48, 14)}{box("y", 46, 16, 48, 7, 4)}{box("i", 16, 54, 108, 18, 9)}{box("q", 28, 78, 14, 22, 5)}{box("q", 98, 78, 14, 22, 5)}</>,
} satisfies Record<string, ReactNode>;

export type TileArtName = keyof typeof ART;
export const TILE_ART = Object.keys(ART) as TileArtName[];

/** `corner` pins it to the bottom right of a tile that lays itself out (the tile needs position: relative). */
export function TileArt({ name, corner }: { name: TileArtName; corner?: boolean }) {
  return <svg className="rp-tileart" data-corner={corner || undefined} viewBox="0 0 140 100" aria-hidden="true" focusable="false">{ART[name]}</svg>;
}
