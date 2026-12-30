// Tax & Bookkeeping › Expenses › Big purchases (round two, 24 December 2026): a kiln, a computer, a van. In the books the
// whole price counts on the day it was paid, like any cost. On the income tax return it is claimed instead by the tax office's own rule,
// all at once or a part each year, so this works out each year's part and what is left. The Tax centre keeps it on the
// expense itself: `capital: true` and `big: { kind, name, part, way, rate, first, claimed }`.
//
// Rules checked 24 December 2026.
// Canada: most things bought new to you on or after 15 September 2026 can be claimed whole in their first year (the
// Productivity Mega Deduction, draft law of 15 September 2026; cars and vans mostly not), but never past the year's income
// from the shop. Before that a part of what is left each year: 20% (class 8, equipment and furniture), 55% (class 50,
// computers), 30% (class 10, vehicles), one and a half times that in the first year from 2025, the plain rate in 2024, one
// and a half times again from 21 November 2018 to 2023 and half before. Computers: whole from 16 April 2024 to the end of 2026.
// US: Section 179 and 100% bonus depreciation (bought after 19 January 2025) let most of it go in the first year.
// The owner can always pick another way or type what they really claimed.
import { roundCents as cents } from "@stockroom/money.js";
import { SHOP_CURRENCY } from "../moneySign";

type Row = Record<string, any>;
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

export type BigKind = "equipment" | "computer" | "vehicle" | "other";
/** once: whole in the first year. rest: a percent of what is left each year. even: the same each year for some years. */
export type BigWay = "once" | "rest" | "even";
export type BigPurchase = { kind: BigKind; name: string; /** The part used for the shop, 1 to 100. */ part: number; way: BigWay; /** Percent a year (rest) or years (even). */ rate: number; /** First year's percent (rest). */ first: number;
  /** What the owner really claimed, by year, where it differs. */ claimed: Record<string, number> };

export const BIG_KINDS: Array<{ value: BigKind; label: string }> = [
  { value: "equipment", label: "Equipment, tools or furniture" }, { value: "computer", label: "Computer or phone" },
  { value: "vehicle", label: "Car or van" }, { value: "other", label: "Something else" },
];
const RATE: Record<BigKind, number> = { equipment: 20, computer: 55, vehicle: 30, other: 20 };

/** The usual way to claim a thing of this kind bought on this day. */
export function usualWay(kind: BigKind, date: string, country: "CA" | "US" = SHOP_CURRENCY === "USD" ? "US" : "CA"): { way: BigWay; rate: number; first: number; why: string } {
  const rate = RATE[kind];
  if (country === "US") return { way: "once", rate, first: 100, why: "Most things for a business can be claimed whole in the year you start using them." };
  if (kind === "computer" && date >= "2024-04-16" && date <= "2026-12-31") return { way: "once", rate, first: 100, why: "Computers bought from April 16, 2024 to the end of 2026 can be claimed whole in their first year." };
  if (kind !== "vehicle" && date >= "2026-09-15") return { way: "once", rate, first: 100, why: "Announced in September 2026: things bought from September 15, 2026 can be claimed whole in their first year. It can't make a loss. Check it is law before you send your return." };
  const first = date >= "2025-01-01" || (date >= "2018-11-21" && date < "2024-01-01") ? rate * 1.5 : date >= "2024-01-01" ? rate : rate / 2;
  return { way: "rest", rate, first, why: `The tax office lets you claim ${first}% in the first year, then ${rate}% of what is left each year.` };
}

const WAYS: BigWay[] = ["once", "rest", "even"];
/** A cost's big purchase details, or null when it is an ordinary cost. One marked before this page had details gets the usual ones. */
export function bigOf(e: Row | null | undefined): BigPurchase | null {
  if (!e || e.capital !== true) return null;
  const b: Row = e.big && typeof e.big === "object" ? e.big : {};
  const kind: BigKind = BIG_KINDS.some((k) => k.value === b.kind) ? b.kind : "equipment";
  const usual = usualWay(kind, String(e.date || ""));
  const way: BigWay = WAYS.includes(b.way) ? b.way : usual.way;
  return { kind, name: String(b.name || ""), part: num(b.part) > 0 ? Math.min(100, num(b.part)) : 100, way, rate: num(b.rate) > 0 ? num(b.rate) : usual.rate,
    first: num(b.first) > 0 ? Math.min(100, num(b.first)) : way === "rest" && num(b.rate) > 0 ? num(b.rate) : usual.first,
    claimed: Object.fromEntries(Object.entries((b.claimed || {}) as Row).filter(([y, n]) => /^\d{4}$/.test(y) && n !== null && n !== "" && Number.isFinite(Number(n))).map(([y, n]) => [y, Number(n)])) };
}

export type BigYear = { year: string; claim: number; left: number; /** The owner's own figure. */ typed: boolean };
/** Year by year from the day it was bought to `upto`: what is claimed and what is left after. `cost`: the price without tax that came back. */
export function bigYears(big: BigPurchase, cost: number, date: string, upto: string): BigYear[] {
  const from = Number(date.slice(0, 4)), to = Number(upto);
  if (!from || to < from) return [];
  const whole = cents(cost * (big.part / 100));
  let left = whole;
  const out: BigYear[] = [];
  for (let y = from; y <= to; y += 1) {
    const typed = big.claimed[String(y)];
    const usual = big.way === "once" ? left : big.way === "even" ? (y - from < big.rate - 1 ? whole / big.rate : left) : y === from ? whole * (big.first / 100) : left * (big.rate / 100);
    const claim = cents(Math.min(left, Math.max(0, typed ?? usual)));
    left = cents(left - claim);
    out.push({ year: String(y), claim, left, typed: typed !== undefined });
  }
  return out;
}

export type BigRow = { id: string; desc: string; date: string; price: number; cost: number; noRate: boolean; big: BigPurchase; claim: number; left: number; years: BigYear[] };
/** Every big purchase still in use by `year`, newest first, with that year's claim. */
export function bigRows(tc: Row | null, year: string): { rows: BigRow[]; claim: number; left: number } {
  const rows: BigRow[] = [];
  for (const e of (Array.isArray(tc?.businessExpenses) ? tc!.businessExpenses : []) as Row[]) {
    const big = e?.voided ? null : bigOf(e);
    const date = String(e?.date || "").slice(0, 10);
    if (!big || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.slice(0, 4) > year) continue;
    const noRate = e.baseAmount == null && !!e.currency && e.currency !== (tc?.settings?.baseCurrency || SHOP_CURRENCY);
    const price = noRate ? 0 : num(e.baseAmount ?? e.amount), amount = num(e.origAmount ?? e.amount);
    // The sales tax a registered shop typed in comes back through its sales tax return, so it isn't part of the cost.
    const cost = cents(price - (amount > 0 ? (num(e.taxPaid) / amount) * price : 0));
    const years = bigYears(big, cost, date, year), last = years[years.length - 1];
    rows.push({ id: String(e.id), desc: String(e.desc || "A big purchase"), date, price, cost, noRate, big, claim: last?.claim || 0, left: last?.left || 0, years });
  }
  rows.sort((a, b) => b.date.localeCompare(a.date));
  return { rows, claim: cents(rows.reduce((n, r) => n + r.claim, 0)), left: cents(rows.reduce((n, r) => n + r.left, 0)) };
}

/** The Tax centre with one cost marked as a big purchase (its details with it), or as an ordinary cost again (`null`). */
export function markBig(tc: Row | null, id: unknown, big: BigPurchase | null): Row {
  const list: Row[] = Array.isArray(tc?.businessExpenses) ? tc!.businessExpenses : [];
  if (!list.some((e) => String(e?.id) === String(id))) return tc || {};
  return { ...(tc || {}), businessExpenses: list.map((e) => {
    if (String(e?.id) !== String(id)) return e;
    const { capital: _c, big: _b, ...rest } = e;
    return big ? { ...rest, capital: true, big: { ...big, name: big.kind === "other" ? big.name.trim() : "" } } : rest;
  }) };
}
