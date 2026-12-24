/**
 * Things a shop might sell, drawn for the empty pages (24 December 2026). Julian: "these ai generated photos gotta be
 * replaced with bento colophon illustrations". So a drawing is never a photo, ours or the shop's: flat rounded blocks in
 * the tile palette and ink, like the tile pictures (tileArt.tsx), and goods from many kinds of shop, not one.
 * Blocks: p = paper, q = the companion colour, i = ink. `s` marks are lines in ink. Colours live in frame.css.
 */
import type { ReactNode } from "react";

const box = (c: string, x: number, y: number, w: number, h: number, r = 4) => <rect className={c} x={x} y={y} width={w} height={h} rx={Math.min(r, w / 2, h / 2)} />;
const dot = (c: string, x: number, y: number, r: number) => <circle className={c} cx={x} cy={y} r={r} />;

const GOODS = {
  mug: <><path className="s" d="M42 26h4a8 8 0 010 16h-4" />{box("p", 12, 16, 32, 34, 9)}{box("q", 12, 29, 32, 9, 0)}</>,
  tee: <><path className="p" d="M22 13h20l13 8a3 3 0 011 4l-4 8a3 3 0 01-4 1l-2-1v15a4 4 0 01-4 4H22a4 4 0 01-4-4V33l-2 1a3 3 0 01-4-1l-4-8a3 3 0 011-4z" /><path className="i" d="M24 13h16a8 8 0 01-16 0z" />{box("q", 26, 31, 12, 12, 4)}</>,
  frame: <>{box("i", 12, 9, 40, 46, 5)}{box("p", 17, 14, 30, 36, 2)}{dot("q", 38, 24, 5)}<path className="i" d="M21 46v-6a9 9 0 0118 0v6z" /></>,
  bag: <><path className="s" d="M23 26v-6a9 9 0 0118 0v6" />{box("p", 12, 24, 40, 30, 7)}{box("q", 12, 42, 40, 12, 7)}{box("q", 12, 42, 40, 6, 0)}</>,
  candle: <><path className="q" d="M32 8c5 6 6 8 6 11a6 6 0 01-12 0c0-3 1-5 6-11z" />{box("i", 30.500, 22, 3, 8, 1)}{box("p", 16, 28, 32, 27, 7)}{box("i", 22, 37, 20, 9, 3)}</>,
  plant: <><path className="i" d="M31 34C17 34 12 26 12 14c13 0 19 7 19 20z" /><path className="q" d="M33 34c0-11 6-17 18-17 0 11-6 17-18 17z" />{box("p", 17, 34, 30, 7, 3)}<path className="p" d="M20 43h24l-3 10a4 4 0 01-4 3H27a4 4 0 01-4-3z" /></>,
  lamp: <><path className="q" d="M24 9h16a3 3 0 013 2l7 17a3 3 0 01-3 4H17a3 3 0 01-3-4l7-17a3 3 0 013-2z" />{box("i", 30, 32, 4, 18, 0)}{box("p", 19, 48, 26, 7, 3.500)}</>,
  jar: <>{box("i", 18, 9, 28, 9, 4)}{box("p", 14, 20, 36, 35, 9)}{box("q", 14, 29, 36, 15, 0)}{box("i", 25, 34, 14, 5, 2.500)}</>,
  notebook: <>{box("p", 14, 9, 36, 46, 6)}<path className="i" d="M20 9h4v46h-4a6 6 0 01-6-6V15a6 6 0 016-6z" />{box("q", 30, 18, 14, 11, 3)}</>,
  pin: <>{dot("i", 32, 32, 23)}{dot("p", 32, 32, 18)}{dot("q", 32, 26, 6)}<path className="i" d="M21 35h22a11 11 0 01-22 0z" /></>,
  stickers: <><g transform="rotate(-9 24 27)">{box("i", 10, 12, 28, 28, 8)}</g>{dot("q", 42, 24, 13)}{box("p", 22, 30, 28, 24, 8)}<path className="s" d="M30 42l5 5 9-10" /></>,
} satisfies Record<string, ReactNode>;

export type GoodsName = keyof typeof GOODS;
export const GOODS_ART = Object.keys(GOODS) as GoodsName[];

/** Three drawings that go together. The page's title picks the set, so a page always shows the same one. */
const SETS: [GoodsName, GoodsName, GoodsName][] = [["mug", "plant", "tee"], ["candle", "frame", "bag"], ["lamp", "jar", "notebook"], ["tee", "candle", "stickers"], ["frame", "mug", "lamp"]];
export const goodsFor = (title: string) => SETS[[...title].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9973, 7) % SETS.length];

export function GoodsArt({ name }: { name: GoodsName }) {
  return <svg className="rp-goods" viewBox="0 0 64 64" aria-hidden="true" focusable="false">{GOODS[name]}</svg>;
}
