// Tax & Bookkeeping › Expenses › Part of your home (round two, 24 December 2026): the share of a home's costs that belongs to
// the shop. Asked once a year: the room's size, the home's size, whether the room is only the shop's, and the home's yearly
// costs. Only for the income tax return (Canada: T2125 line 9945; US: Schedule C line 30), so the books' profit never moves.
// The Tax centre keeps it in `homeYears` by year.
// Canada: work space over the whole home, by area or rooms; a room also lived in counts for the hours it is worked in
// (hours a week over 168). US: the same share, or the simple way, US$5 for each square foot up to 300, and the room must be
// only the shop's. Neither may turn the year into a loss; the part left out waits for next year (not in the US simple way).
// Checked 24 December 2026.
import { roundCents as cents } from "@stockroom/money.js";
import { SHOP_CURRENCY } from "../moneySign";

type Row = Record<string, any>;
const num = (v: unknown) => { const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/,/g, "")); return Number.isFinite(n) && n > 0 ? n : 0; };

export type HomeUnit = "rooms" | "sqft" | "sqm";
export type HomeCosts = { rent: number; power: number; insurance: number; tax: number; upkeep: number; other: number };
export type HomeYear = { way: "share" | "simple"; unit: HomeUnit; room: number; home: number; /** Hours a week the shop uses it; 0 = the room is only the shop's. */ hours: number; months: number; costs: HomeCosts; otherName: string };

export const HOME_UNITS: Array<{ value: HomeUnit; label: string }> = [{ value: "rooms", label: "Rooms" }, { value: "sqft", label: "Square feet" }, { value: "sqm", label: "Square metres" }];
export const HOME_COSTS: Array<{ id: keyof HomeCosts; label: string; hint?: string }> = [
  { id: "rent", label: "Rent, or the interest on your mortgage", hint: "Only the interest, not what pays the mortgage down." },
  { id: "power", label: "Heat, power, water and internet" }, { id: "insurance", label: "Home insurance" },
  { id: "tax", label: "Property tax" }, { id: "upkeep", label: "Repairs and cleaning" }, { id: "other", label: "Something else" },
];
const SIMPLE_RATE = 5, SIMPLE_MOST = 300, SQFT_PER_SQM = 10.7639;
export const US_HOME = SHOP_CURRENCY === "USD";
const UNIT_WORDS: Record<HomeUnit, string> = { rooms: "rooms", sqft: "sq ft", sqm: "m²" };

export function homeOf(tc: Row | null, year: string): HomeYear | null {
  const h = tc?.homeYears?.[year];
  if (!h || typeof h !== "object") return null;
  const unit: HomeUnit = HOME_UNITS.some((u) => u.value === h.unit) ? h.unit : "rooms";
  const costs = Object.fromEntries(HOME_COSTS.map(({ id }) => [id, num(h.costs?.[id])])) as HomeCosts;
  const home: HomeYear = { way: h.way === "simple" ? "simple" : "share", unit, room: num(h.room), home: num(h.home), hours: Math.min(168, num(h.hours)), months: Math.min(12, num(h.months) || 12), costs, otherName: String(h.otherName || "") };
  return home.room ? home : null;
}

export type HomeClaim = { claim: number; /** The part of the home's costs that counts, 0 to 1. */ share: number; costs: number; words: string };
export function homeClaim(h: HomeYear): HomeClaim {
  const costs = cents(Object.values(h.costs).reduce((n, c) => n + c, 0)), part = h.months / 12;
  if (h.way === "simple") {
    const feet = Math.min(SIMPLE_MOST, h.unit === "sqm" ? h.room * SQFT_PER_SQM : h.room);
    return { claim: cents(feet * SIMPLE_RATE * part), share: 0, costs, words: `${Math.round(feet)} square feet at US$5 each` };
  }
  const space = h.home > 0 ? Math.min(1, h.room / h.home) : 0;
  const share = space * (h.hours > 0 ? h.hours / 168 : 1);
  const pct = Math.round(space * 1000) / 10;
  const room = h.unit === "rooms" ? `${h.room} of ${h.home} ${UNIT_WORDS.rooms}` : `${h.room} of ${h.home} ${UNIT_WORDS[h.unit]}`;
  return { claim: cents(costs * share * part), share, costs, words: `${room}, ${pct}% of your home${h.hours ? ` for ${h.hours} hours a week` : ""}` };
}

/** What still has to be typed, or "". */
export function homeProblem(h: HomeYear): string {
  if (!h.room) return h.unit === "rooms" ? "Say how many rooms the shop uses." : "Type the size of the room the shop uses.";
  if (h.way === "simple") return h.unit === "rooms" ? "The simple way needs the size in square feet or metres." : "";
  if (!h.home) return h.unit === "rooms" ? "Say how many rooms your home has. Leave out bathrooms and halls." : "Type the size of your whole home.";
  if (h.room > h.home) return "The room can't be bigger than the home.";
  if (!Object.values(h.costs).some((c) => c > 0)) return "Type at least one of your home's yearly costs.";
  return "";
}

export const saveHome = (tc: Row | null, year: string, h: HomeYear | null): Row => ({ ...(tc || {}), homeYears: { ...(tc?.homeYears || {}), [year]: h } });
