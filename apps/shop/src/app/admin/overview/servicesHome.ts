// Home for a services shop (services plan, phase 1): the day is its appointments, not parcels and stock. Pure rules for
// homeBookings.ts, over the bookings Home follows (two weeks back, to catch what was never marked paid, and a week on).
import { addDays, balanceDue, dayOf, feeChargeable, moneyKept, moneyTaken, tipTaken } from "../../../shared/bookingTimes";
import type { Booking } from "../bookingsApi";

/** How far back and ahead Home reads bookings. */
export const HOME_BOOKINGS_BACK_DAYS = 14;
export const HOME_BOOKINGS_AHEAD_DAYS = 8;
/** Bars on the Today tile: today and the six days after it. */
export const HOME_BAR_DAYS = 7;

const on = (b: Booking) => b.status === "confirmed";

export type ServicesDay = {
  /** Today's appointments still on, earliest first (finished ones included: the day at a glance). */
  today: Booking[];
  /** The appointment under way or next today, or null. */
  next: Booking | null;
  /** After today, earliest first. */
  upcoming: Booking[];
  /** Appointments per day, today first. */
  bars: number[];
  /** Today and the six days after: how many, hours booked, and money already taken. */
  week: { count: number; hours: number; takenMinor: number };
  /** Finished, to be paid at the shop, and never marked paid: the owner's to-do. */
  unpaid: Booking[];
  /** What today's appointments brought in (kept after refunds, fees in) and the tips on top (services plan, phase 6). */
  taken: { keptMinor: number; tipsMinor: number; currency: string };
  /** Missed or shop-cancelled bookings whose fee can still be charged to the saved card, newest first. */
  fees: Booking[];
};

export function servicesDay(rows: readonly Booking[], nowMs: number, zone: string): ServicesDay {
  const live = rows.filter(on).sort((a, b) => a.start.localeCompare(b.start));
  const todayKey = dayOf(nowMs, zone);
  const dayKey = (b: Booking) => dayOf(Date.parse(b.start), zone);
  const today = live.filter((b) => dayKey(b) === todayKey);
  const days = Array.from({ length: HOME_BAR_DAYS }, (_, i) => addDays(todayKey, i));
  const inWeek = live.filter((b) => days.includes(dayKey(b)));
  return {
    today,
    next: today.find((b) => Date.parse(b.end) > nowMs) || null,
    upcoming: live.filter((b) => dayKey(b) > todayKey),
    bars: days.map((d) => inWeek.filter((b) => dayKey(b) === d).length),
    week: {
      count: inWeek.length,
      hours: Math.round(inWeek.reduce((n, b) => n + b.minutes, 0) / 6) / 10,
      takenMinor: inWeek.reduce((n, b) => n + moneyTaken(b), 0),
    },
    unpaid: live.filter((b) => (b.payment === "atShop" || b.payment === "deposit") && !b.noShow && balanceDue(b) > 0 && Date.parse(b.end) <= nowMs),
    taken: takenOn(rows.filter((b) => b.status !== "held" && dayKey(b) === todayKey)),
    fees: rows.filter((b) => feeChargeable(b, nowMs)).sort((a, b) => b.start.localeCompare(a.start)),
  };
}

function takenOn(list: readonly Booking[]): ServicesDay["taken"] {
  return {
    keptMinor: list.reduce((n, b) => n + moneyKept(b), 0),
    tipsMinor: list.reduce((n, b) => n + tipTaken(b), 0),
    currency: list[0]?.currency || "",
  };
}

/** The last seven days' takings from appointments (kept after refunds, tips in), today last, and the seven before. */
export function servicesWeek(rows: readonly Booking[], nowMs: number, zone: string) {
  const todayKey = dayOf(nowMs, zone);
  const on = new Map<string, number>();
  for (const b of rows) if (b.status !== "held") { const d = dayOf(Date.parse(b.start), zone); on.set(d, (on.get(d) || 0) + moneyKept(b) + tipTaken(b)); }
  const days = (from: number) => Array.from({ length: 7 }, (_, i) => (on.get(addDays(todayKey, from + i)) || 0) / 100);
  const bars = days(-6);
  const sum = (list: number[]) => list.reduce((n, v) => n + v, 0);
  return { bars, week: sum(bars), lastWeek: sum(days(-13)), today: bars[6] };
}

/** "in 25 min", "in 1 hr 10 min", "now" (under way), for the Next client tile. */
export function startsIn(startIso: string, nowMs: number): string {
  const mins = Math.round((Date.parse(startIso) - nowMs) / 60_000);
  if (mins <= 0) return "now";
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return `in ${h} hr${m ? ` ${m} min` : ""}`;
}
