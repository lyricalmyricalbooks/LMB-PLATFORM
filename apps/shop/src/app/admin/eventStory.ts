// Events › how one event is doing (EventStory.tsx) and the starting texts for writing to its guests. Pure and tested.
import { addDays, dayOf } from "../../shared/bookingTimes";
import type { AdminEvent, TicketOrder } from "./eventsApi";
import { eventState, soldLine, whenParts } from "./eventsView";
import type { Bar } from "./riso/board";
import type { Idea } from "./writePeople";

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const dayWords = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const ticketsWord = (n: number) => `${n} ${n === 1 ? "ticket" : "tickets"}`;

/** Whole days until it starts, on the shop's calendar: 0 is today, less than 0 is over. */
export const daysToGo = (event: Pick<AdminEvent, "start">, zone: string, nowMs: number): number => daysBetween(dayOf(nowMs, zone), dayOf(Date.parse(event.start), zone));

/** What an order comes to on average, after refunds; null when nothing was paid for. */
export function averageMinor(orders: readonly TicketOrder[]): number | null {
  const paid = orders.filter((o) => o.status === "paid" && !o.test && o.chargedMinor > 0);
  return paid.length ? Math.round(paid.reduce((n, o) => n + Math.max(0, o.chargedMinor - (o.refundedMinor || 0)), 0) / paid.length) : null;
}

/** Tickets sold day by day, or week by week once sales run longer than two weeks. Empty until they sold on two days. */
export function salesBars(event: Pick<AdminEvent, "start">, orders: readonly TicketOrder[], zone: string, nowMs: number): { bars: Bar[]; by: "day" | "week" } {
  const sold = orders.filter((o) => o.status === "paid" && !o.test && o.paidAt).map((o) => ({ day: dayOf(Date.parse(o.paidAt), zone), n: o.tickets.length }));
  if (new Set(sold.map((s) => s.day)).size < 2) return { bars: [], by: "day" };
  const first = sold.map((s) => s.day).sort()[0];
  const today = dayOf(nowMs, zone), start = dayOf(Date.parse(event.start), zone);
  const last = [first, today < start ? today : start].sort()[1];
  const weekly = daysBetween(first, last) > 13;
  const step = weekly ? 7 : 1;
  // Twelve weeks at most, counted back from the last day so the newest bar is always a whole one.
  const count = Math.min(weekly ? 12 : 14, Math.floor(daysBetween(first, last) / step) + 1);
  const bars = Array.from({ length: count }, (_, i) => {
    const to = addDays(last, -step * (count - 1 - i)), from = addDays(to, 1 - step);
    const value = sold.reduce((n, s) => (s.day >= from && s.day <= to ? n + s.n : n), 0);
    return {
      key: to, value, strong: i === count - 1, tip: `${weekly ? `${dayWords(from)} to ${dayWords(to)}` : dayWords(to)}: ${ticketsWord(value)}`,
      axis: i === 0 ? dayWords(from) : i === count - 1 ? (last === today ? (weekly ? "This week" : "Today") : dayWords(to)) : undefined,
    };
  });
  return { bars, by: weekly ? "week" : "day" };
}

export type EventNudge = { title: string; note?: string; act: "edit" | "link" | "copy" | "thank" };
/** The one thing worth doing about it now, or null. */
export function eventNudge(event: AdminEvent, zone: string, nowMs: number): EventNudge | null {
  const state = eventState(event, nowMs);
  const left = event.placesTotal - event.soldTotal;
  if (state === "draft") return { title: "Not on sale yet", note: "Nobody can see it until you put it on sale.", act: "edit" };
  if (state === "soldOut") return { title: "Sold out", note: "Run it again for the people who missed it.", act: "copy" };
  if (state === "past") return event.soldTotal > 0 && daysToGo(event, zone, nowMs) >= -14 ? { title: "Thank them for coming", note: "A short note while they still remember it.", act: "thank" } : null;
  if (state !== "onSale") return null;
  const days = daysToGo(event, zone, nowMs);
  if (days > 14 || soldLine(event).percent >= 80) return null;
  return { title: `${left} ${left === 1 ? "place" : "places"} left${days <= 0 ? " for today" : days === 1 ? " for tomorrow" : ""}`, note: "Share the link to your events.", act: "link" };
}

/** Starting texts for writing to an event's guests. A "…" is a gap only the owner can fill. */
export function guestIdeas(event: AdminEvent, zone: string, nowMs: number): Idea[] {
  const { title } = event;
  const when = whenParts(event.start, zone);
  const at = [event.venue, event.address].filter(Boolean).join(", ");
  const line = `${title} is on ${when.date} at ${when.time}${at ? `, at ${at}` : event.onlineUrl ? ", online" : ""}.`;
  const change: Idea = { label: "Something changed", subject: `A change to ${title}`, body: `Hello,\n\nThere is a change to ${title}: …\n\nYour tickets stay the same. If you can't make it any more, reply to this email.` };
  if (event.status === "cancelled") return [];
  if (Date.parse(event.start) <= nowMs) return [
    { label: "Thank you", subject: `Thank you for coming to ${title}`, body: `Hello,\n\nThank you for coming to ${title}. It was good to have you there.\n\nIf you have a minute, reply and tell us what you liked and what we could do better.` },
    { label: "What's next", subject: `After ${title}`, body: `Hello,\n\nThank you for coming to ${title}. The next one is …\n\nWe hope to see you there.` },
  ];
  return [
    { label: "See you soon", subject: `See you at ${title}`, body: `Hello,\n\n${line}\n\nPlease have your ticket ready on your phone or on paper.\n\nSee you there.` },
    ...(event.venue || event.address ? [{ label: "How to get there", subject: `Getting to ${title}`, body: `Hello,\n\n${line}\n\nThe easiest way in is …\n\nSee you there.` }] : []),
    { label: "What to bring", subject: `What to bring to ${title}`, body: `Hello,\n\n${line}\n\nPlease bring …\n\nSee you there.` },
    change,
  ];
}
