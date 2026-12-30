// Which tax office a tax belongs to, and how much of a sale it was charged on. Pure. The money pages show each sale once
// under its first tax; a return needs more: the money behind every rate (an order can hold books at 5% and mugs at 13%),
// delivery included where it was taxed, and the office a rate the owner named in their own words goes to. The rate and the
// place come from the order's saved "Why this tax?" lines (shared/taxShipping.ts); older orders have only the name.
import { regionsFor } from "../../../shared/postalRegion";
import { CA_PROVINCIAL } from "../../../shared/salesTaxSetup";
import { suggestedTaxBookName } from "../../../shared/taxBooks";
import type { TaxedPart } from "../../../shared/bookkeeping";

const CA_REGIONS = regionsFor("Canada") || [], US_REGIONS = regionsFor("United States") || [];
const find = (regions: readonly (readonly [string, string])[], place: string) => {
  const p = place.trim().toLowerCase();
  return p ? regions.find(([code, name]) => code.toLowerCase() === p || name.toLowerCase() === p) : undefined;
};
const PROVINCIAL_BY_NAME: Record<string, keyof typeof CA_PROVINCIAL> = { "pst bc": "BC", "pst sk": "SK", "rst mb": "MB", qst: "QC" };
export const HST_RATE: Record<string, number> = { ON: 13, NS: 14, NB: 15, NL: 15, PE: 15 };

/** One rate line's tax split between offices: CRA's part (GST/HST) and a province's part. Names as taxBooks.ts gives them. */
export function splitRateLine(name: string): { cra: number; province?: keyof typeof CA_PROVINCIAL; rate: number } {
  const n = name.trim().toLowerCase();
  if (n === "gst") return { cra: 1, rate: 5 };
  const hst = /^hst ([a-z]{2})$/.exec(n);
  if (hst) return { cra: 1, rate: HST_RATE[hst[1].toUpperCase()] || 13 };
  if (PROVINCIAL_BY_NAME[n]) return { cra: 0, province: PROVINCIAL_BY_NAME[n], rate: CA_PROVINCIAL[PROVINCIAL_BY_NAME[n]].rate };
  const both = /^gst \+ (.+)$/.exec(n);
  if (both && PROVINCIAL_BY_NAME[both[1]]) {
    const code = PROVINCIAL_BY_NAME[both[1]];
    const total = 5 + CA_PROVINCIAL[code].rate;
    return { cra: 5 / total, province: code, rate: total };
  }
  return { cra: 1, rate: 0 };
}

/** The US state a rate line belongs to ("Sales tax Texas" or "Sales tax TX" → TX), or "". */
export function stateOfLine(name: string): string {
  const m = /^sales tax (.+)$/i.exec(name.trim());
  return m ? find(US_REGIONS, m[1])?.[0] || "" : "";
}

/** The name the returns know a tax by: its own when they know it, else the one its rate and place would have been given. */
export function officeName({ name, rate, place }: Pick<TaxedPart, "name" | "rate" | "place">): string {
  if (splitRateLine(name).rate || stateOfLine(name) || !rate || !place) return name;
  const state = find(US_REGIONS, place), province = find(CA_REGIONS, place);
  if (province) return suggestedTaxBookName({ country: "Canada", region: province[1], rate });
  if (state) return `Sales tax ${state[1]}`;
  return /^ca(nada)?$/i.test(place.trim()) && rate === 5 ? "GST" : name;
}

export type TaxedMoney = { name: string; taxCents: number; /** The money it was charged on, before tax. */ baseCents: number };

/**
 * The money behind each tax of one sale (or one refund). `total` is what the sale came to before tax, delivery included.
 * A tax ÷ its rate is only good to a few cents, so when the parts add up to the whole sale they share it exactly; a part
 * well under it means some of the sale carried no tax; more than it means two taxes on the same goods (GST and PST).
 */
export function taxedMoney(parts: readonly TaxedPart[], total: number): TaxedMoney[] {
  const rows = parts.filter((p) => p.cents).map((p) => {
    const name = officeName(p), rate = p.rate || splitRateLine(name).rate;
    return { name, taxCents: p.cents, base: rate ? (p.cents * 100) / rate : total, slack: rate ? 100 / rate : 0 };
  });
  const sum = rows.reduce((n, r) => n + r.base, 0), slack = rows.reduce((n, r) => n + r.slack, 1);
  const whole = sum > 0 && Math.abs(sum - total) <= slack;
  const out = rows.map((r) => ({ name: r.name, taxCents: r.taxCents, baseCents: Math.round(whole ? (r.base * total) / sum : Math.min(r.base, total)) }));
  if (whole) out.reduce((big, r) => (r.baseCents > big.baseCents ? r : big)).baseCents += total - out.reduce((n, r) => n + r.baseCents, 0);
  return out;
}

/** Adds up the same tax over many sales. */
export function addTaxed(into: Map<string, TaxedMoney>, rows: readonly TaxedMoney[], sign = 1): void {
  for (const r of rows) {
    const seen = into.get(r.name) || { name: r.name, taxCents: 0, baseCents: 0 };
    seen.taxCents += sign * r.taxCents;
    seen.baseCents += sign * r.baseCents;
    into.set(r.name, seen);
  }
}
