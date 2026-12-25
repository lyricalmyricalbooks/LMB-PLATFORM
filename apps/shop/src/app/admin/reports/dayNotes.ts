// Analytics › Notes: what happened on a day (a newsletter, an offer, a storm), pinned to the sales chart, with what the
// shop took from that day against the same number of days before. Pure.
import { addDays, isRealPaidOrder, orderDay, refundedAmount, type Order } from "../overview/overviewInsights";
import { daysBetween, isDayKey } from "../overview/overviewRange";
import { isOwnOrder } from "../../lib/ownerDevice";

export type NoteKind = "newsletter" | "offer" | "post" | "event" | "closed" | "other";
export interface DayNote { id: string; kind: NoteKind; title: string; day: string; /** The last day, for something that ran for a while. */ until?: string }

export const NOTE_KINDS: Array<{ id: NoteKind; label: string; /** Filled in for them, theirs to change. */ title: string }> = [
  { id: "newsletter", label: "Newsletter", title: "Newsletter went out" }, { id: "offer", label: "Offer", title: "" },
  { id: "post", label: "Post or ad", title: "" }, { id: "event", label: "Market or event", title: "" },
  { id: "closed", label: "Closed", title: "Closed" }, { id: "other", label: "Something else", title: "" },
];

/** What the shop took each day, as Home counts it: paid orders, less anything given back. */
export function dayTakings(orders: Order[]): Map<string, number> {
  const days = new Map<string, number>();
  for (const o of orders) {
    if (!isRealPaidOrder(o) || isOwnOrder(o as any)) continue;
    const day = orderDay(o.createdAt);
    if (day) days.set(day, (days.get(day) || 0) + Math.max(0, (Number(o.total) || 0) - refundedAmount(o)));
  }
  return days;
}

const sum = (takings: Map<string, number>, from: string, days: number) => {
  let total = 0;
  for (let i = 0; i < days; i++) total += takings.get(addDays(from, i)) || 0;
  return Math.round(total * 100) / 100;
};

const AFTER = 3;
export interface NoteEffect { /** Days counted, the first one included. */ days: number; took: number; before: number }
/** Null for a day that hasn't come yet. Something still running, or only just done, is compared over the days so far. */
export function noteEffect(note: DayNote, takings: Map<string, number>, today: string): NoteEffect | null {
  if (note.day > today) return null;
  const last = note.until || (note.kind === "closed" ? note.day : addDays(note.day, AFTER - 1));
  const days = daysBetween(note.day, last > today ? today : last) + 1;
  return { days, took: sum(takings, note.day, days), before: sum(takings, addDays(note.day, -days), days) };
}

const words = (key: string, today: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", ...(key.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }), timeZone: "UTC" });
export const noteDates = (note: DayNote, today: string) => !note.until ? words(note.day, today)
  : `${words(note.day, today)} to ${note.until === today ? "today" : words(note.until, today)}`;
/** Under the figure: "in the first 3 days. The 3 days before took $600." */
export const effectWords = (note: DayNote, e: NoteEffect, money: (n: number) => string) =>
  e.days === 1 ? `that day. The day before took ${money(e.before)}.`
    : `in ${note.until ? "" : "the first "}${e.days} days. The ${e.days} days before took ${money(e.before)}.`;

/** Notes inside the chart's days, with whether there is room to write the name (`from`..`to` = 0..1 along the chart). */
export function pinsFor(notes: DayNote[], days: string[]): Array<{ note: DayNote; at: number; /** Others already on that day. */ up: number; named: boolean }> {
  const place = new Map(days.map((d, i) => [d, i]));
  const seen = new Map<number, number>();
  let last = -1;
  return notes.filter((n) => place.has(n.day)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)).map((note) => {
    const at = place.get(note.day) as number, up = seen.get(at) || 0;
    seen.set(at, up + 1);
    // About a fifth of the chart keeps two names from sitting on each other.
    const named = up === 0 && (last < 0 || (at - last) / days.length >= .2);
    if (named) last = at;
    return { note, at, up, named };
  });
}

const MAX_NOTES = 400;
export function readNotes(raw: unknown): DayNote[] {
  try {
    const list = JSON.parse(String(raw ?? "[]"));
    if (!Array.isArray(list)) return [];
    return list.filter((n) => n && typeof n.id === "string" && typeof n.title === "string" && isDayKey(n.day) && NOTE_KINDS.some((k) => k.id === n.kind)).slice(0, MAX_NOTES)
      .map(({ id, kind, title, day, until }) => ({ id, kind, title: title.slice(0, 80), day, ...(isDayKey(until) && until > day ? { until } : {}) }));
  } catch { return []; }
}
