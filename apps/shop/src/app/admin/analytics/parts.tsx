// Small pieces the Analytics tabs share: how a number, its change and a wide tile are written.
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { shopMoney } from "../../../shared/shopCurrency";
import { MONEY_SIGN, SHOP_CURRENCY } from "../moneySign";
import { change, type Pair } from "./analyticsModel";

export const fmt = (n: number) => n.toLocaleString("en-CA");
export const pct = (n: number | null) => (n === null ? "—" : `${n < 10 && n > 0 ? n.toFixed(1) : Math.round(n)}%`);
export const money = (n: number) => shopMoney(n, SHOP_CURRENCY);
/** A big amount without its cents, which nobody reads at that size. */
export const moneyRound = (n: number) => (Math.abs(n) >= 1000 ? `${n < 0 ? "-" : ""}${MONEY_SIGN}${fmt(Math.round(Math.abs(n)))}` : money(n));
/** "CA$1.2k" beside a chart's lines. */
export const moneyAxis = (n: number) => `${MONEY_SIGN.replace(/^[A-Z]+(?=\W)/, "")}${n >= 1000 ? `${Math.round(n / 100) / 10}k` : Math.round(n * 100) / 100}`;
export const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${moneyRound(Math.abs(n))}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

/** "+12% vs the 30 days before", or "None in the 30 days before either". */
export function against(pair: Pair, before: string): string {
  const d = change(pair);
  return d ? `${d} vs ${before}` : `None ${inBefore(before)} either`;
}
/** "in the 30 days before", "on the same days last year", and "yesterday" as it is. */
export const inBefore = (before: string) => (/^the (\d+ )?(days|months)/.test(before) ? `in ${before}` : /^the same days/.test(before) ? `on ${before}` : before);

/** The change as an arrow and a figure. */
export function Change({ pair }: { pair: Pair }) {
  const d = change(pair);
  if (!d) return null;
  const way = pair.cur > pair.prev ? "up" : pair.cur < pair.prev ? "down" : undefined;
  return <span className="an-change" data-way={way}>{way === "up" && pair.prev > 0 ? <ArrowUp size={13} strokeWidth={2.6} aria-hidden /> : way === "down" ? <ArrowDown size={13} strokeWidth={2.6} aria-hidden /> : null}{way && pair.prev > 0 && <span className="rp-sr-only">{way} </span>}{d.replace(/^[+−]/, "")}</span>;
}

/** Tiles side by side on a laptop, one under another on a phone. `cut`: how the row is shared out. */
export function Tiles({ cut, label, children }: { cut: "7-5" | "5-7" | "6-6" | "4-4-4" | "12"; label: string; children: ReactNode }) {
  return <section className="an-tiles" data-cut={cut} aria-label={label}>{children}</section>;
}
