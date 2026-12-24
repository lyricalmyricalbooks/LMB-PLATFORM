// The words on the Points page, kept apart from the page so they can be checked on their own.
import { bonusTimes, type BonusWeek, type LoyaltySettings } from "../../../shared/loyalty";
import { MONEY_SIGN } from "../moneySign";
import type { PointsPerson } from "./pointsApi";

export const money = (cents: number) => `${MONEY_SIGN}${(cents / 100).toLocaleString("en-CA", cents % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : undefined)}`;
export const pts = (n: number) => `${n.toLocaleString("en-CA")} point${n === 1 ? "" : "s"}`;
export const howLong = (days: number) => (days === 365 ? "a year" : `${days} days`);

/** What someone spends to reach a reward, in whole dollars; 0 when spending earns nothing. */
export const spendFor = (s: LoyaltySettings) => (s.perDollar > 0 ? Math.ceil(s.rewardPoints / s.perDollar) : 0);

export function headline(s: LoyaltySettings): string {
  const off = `${money(s.rewardMinor)} off`;
  if (s.perDollar > 0) return `Spend ${money(spendFor(s) * 100)}, get ${off}`;
  return s.perVisit > 0 ? `${Math.ceil(s.rewardPoints / s.perVisit)} visits, then ${off}` : "Nothing earns points yet";
}

export function earnLine(s: LoyaltySettings): string {
  const each = s.perDollar > 0 ? `${pts(s.perDollar)} for each ${MONEY_SIGN}1` : "";
  const visit = s.perVisit > 0 ? `${pts(s.perVisit)} for each visit` : "";
  if (!each) return visit || "Choose what earns points";
  if (visit) return `${each}, and ${visit}`;
  return `${each}${s.onOrders ? ", online or at the till" : " of a booking"}`;
}

const day = (iso: string, withMonth: boolean) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", day: "numeric", ...(withMonth ? { month: "short" } : {}) }).replace(".", "");
export const weekDates = (w: Pick<BonusWeek, "from" | "to">) => (w.from === w.to ? day(w.from, true) : `${day(w.from, true)} to ${day(w.to, w.from.slice(0, 7) !== w.to.slice(0, 7))}`);

/** The bonus week that is on or comes next, for its tile. */
export function nextBonus(s: LoyaltySettings, today: string): { times: number; dates: string; on: boolean } | null {
  const w = s.bonusWeeks.find((x) => x.to >= today);
  return w ? { times: w.times, dates: weekDates(w), on: w.from <= today && bonusTimes(s, today) > 1 } : null;
}

export const boughtWords = (n: number) => (n <= 0 ? "" : n === 1 ? "Bought once" : n === 2 ? "Bought twice" : `Bought ${n} times`);

/** How far to the next reward, and what is left in words: money while spending is the way there, points otherwise. */
export function toGo(s: LoyaltySettings, p: PointsPerson): { share: number; left: string } {
  const have = Math.min(p.points, s.rewardPoints), left = s.rewardPoints - have;
  return { share: Math.round((have / s.rewardPoints) * 100), left: left <= 0 ? "Reward next" : s.perDollar > 0 ? `${money(Math.ceil(left / s.perDollar) * 100)} to go` : `${pts(left)} to go` };
}

export const matches = (p: PointsPerson, text: string) => { const q = text.trim().toLowerCase(); return !q || p.name.toLowerCase().includes(q) || p.email.includes(q); };
