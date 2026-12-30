// The drawings a shop card can wear, in the Colophon tile style, or the shop's own picture.
import type { ReactNode } from "react";
import { CARD_PICTURES, type CardPicture as Drawn } from "../../../../shared/shopCard";

const pot = (x: number, w: number, h: number, c: string, band: string, lip = 5) => <g transform={`translate(${x} 128)`}><path d={`M${-w / 2} ${-h + 6}q0-6 6-6h${w - 12}q6 0 6 6v${h - 22}q0 16-16 16h${-(w - 32)}q-16 0-16-16z`} fill={c} /><rect x={-w / 2} y={-h * 0.62} width={w} height={h * 0.2} fill={band} /><rect x={-w / 2 - 2} y={-h} width={w + 4} height={lip} rx={lip / 2} fill={band} /></g>;
const DRAWINGS: Record<Drawn, ReactNode> = {
  shelf: <><rect width="375" height="150" fill="#f6c79c" /><circle cx="292" cy="62" r="40" fill="#fbe3b8" /><rect y="128" width="375" height="22" fill="#a9552f" />
    {pot(62, 62, 62, "#fff6e6", "#2f6b57")}<g><path d="M62 66C58 40 40 30 26 30c0 16 14 32 36 36zM63 66c0-28 10-46 30-52 4 24-8 44-30 52z" fill="#2f6b57" /></g>
    {pot(142, 74, 40, "#c2532c", "#e98a54")}{pot(226, 46, 86, "#24405e", "#6f9dc4")}{pot(296, 66, 50, "#fff6e6", "#c2532c")}<path d="M329 88h8a12 12 0 010 24h-8" fill="none" stroke="#fff6e6" strokeWidth="7" /></>,
  leaves: <><rect width="375" height="150" fill="#2f6b57" />{[[30, 160, -24], [100, 168, 4], [180, 162, -12], [262, 170, 14], [342, 160, -6]].map(([x, y, r], i) => <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}><path d="M0 0V-140" stroke="#174236" strokeWidth="3" />{[-20, -42, -64, -86, -108, -126].map((k, n) => { const w = 44 - n * 6; return <g key={k} fill={i % 2 ? "#8cc7a0" : "#4f9478"}><path d={`M0 ${k}q${-w * 0.5}-20 ${-w}-14q6 18 ${w} 14z`} /><path d={`M0 ${k}q${w * 0.5}-20 ${w}-14q-6 18 ${-w} 14z`} /></g>; })}</g>)}</>,
  waves: <><rect width="375" height="150" fill="#f3e6cf" /><path d="M0 0h375v52c-18 30-34 30-50 8-14-18-30-10-42 14-14 28-34 24-46-2-12-24-30-24-46 6-16 30-36 26-50-4-12-24-30-20-44 4-16 28-36 22-50-2C32 54 14 56 0 74z" fill="#24405e" /><path d="M0 0h375v24c-26 20-48 6-72 6-30 0-44 22-76 14-28-8-44-20-74-10-34 10-56 14-88 2C42 28 18 30 0 40z" fill="#6f9dc4" /></>,
  tiles: <><rect width="375" height="150" fill="#f4d98b" />{Array.from({ length: 24 }, (_, i) => { const x = (i % 8) * 50 - 12, y = Math.floor(i / 8) * 50, c = ["#c2532c", "#1f4a3c", "#fff6e6"][(i + Math.floor(i / 8)) % 3]; return <g key={i}><path d={`M${x} ${y}h50a50 50 0 01-50 50z`} fill={c} /></g>; })}</>,
};

const drawn = (name: string): name is Drawn => (CARD_PICTURES as readonly string[]).includes(name);

export function CardPicture({ name, className }: { name: string; className?: string }) {
  if (!drawn(name)) return <img className={className} src={name} alt="" decoding="async" style={{ objectFit: "cover" }} />;
  return <svg className={className} viewBox="0 0 375 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{DRAWINGS[name]}</svg>;
}
