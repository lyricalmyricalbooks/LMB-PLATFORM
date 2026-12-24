// What Orders › Repeat deliveries shows, worked out from the list (pure, tested).
import { nextRepeatDay, plusDays } from "../../../shared/repeatDeliveries";
import type { RepeatList, RepeatRow } from "./repeatsApi";

export type RepeatTab = "all" | "on" | "paused" | "card" | "ended";
export const cardTrouble = (r: RepeatRow) => r.state !== "ended" && r.problem?.kind === "card";
export const tabOf = (r: RepeatRow): Exclude<RepeatTab, "all"> => r.state === "ended" ? "ended" : cardTrouble(r) ? "card" : r.state === "paused" ? "paused" : "on";

const at = (day: string) => new Date(`${day}T12:00:00Z`);
const say = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", ...o }).format(at(day));
/** "Today", "Tomorrow", "Monday, December 28", or "January 29" when it is over a week away. */
export function dayText(day: string, today: string): string {
  if (day <= today) return "Today";
  if (day === plusDays(today, 1)) return "Tomorrow";
  return say(day, { month: "long", day: "numeric", ...(day <= plusDays(today, 7) ? { weekday: "long" } : {}), ...(day.slice(0, 4) > today.slice(0, 4) && day > plusDays(today, 300) ? { year: "numeric" } : {}) });
}
export const weekday = (day: string) => say(day, { weekday: "long" });

/** The same day inside a sentence: "today", "tomorrow", "Sunday", "January 29". */
export const soonText = (day: string, today: string): string => day <= plusDays(today, 1) ? dayText(day, today).toLowerCase() : day <= plusDays(today, 6) ? weekday(day) : dayText(day, today);

/** Practice deliveries count only while there is nothing else, so they never swell a real shop's figures. */
export const counted = (rows: RepeatRow[]) => rows.some((r) => !r.test) ? rows.filter((r) => !r.test) : rows;

export type WeekThing = { key: string; id: string; title: string; photo: string; n: number };
export type WeekDay = { day: string; name: string; date: number; things: WeekThing[] };
/** The next seven days, each with what goes out: today's already made orders, then each delivery still to come. */
export function nextWeek(list: RepeatList): { days: WeekDay[]; total: number } {
  const days = Array.from({ length: 7 }, (_, i) => plusDays(list.today, i)).map((day, i): WeekDay => ({ day, name: i ? say(day, { weekday: "short" }).replace(".", "") : "Today", date: Number(day.slice(8)), things: [] }));
  let total = 0;
  const put = (index: number, r: RepeatRow) => {
    for (const l of r.lines) {
      const key = `${l.id}:${l.variantId || ""}`, found = days[index].things.find((t) => t.key === key);
      total += l.quantity;
      if (found) found.n += l.quantity; else days[index].things.push({ key, id: l.id, title: l.title, photo: l.photoUrl || "", n: l.quantity });
    }
  };
  for (const r of counted(list.deliveries)) {
    if (r.lastSentDay === list.today) put(0, r);
    if (r.state !== "active") continue;
    for (const day of new Set([r.nextDay, ...r.upcoming])) {
      if (!day || (day <= list.today && r.lastSentDay === list.today)) continue;
      const index = day <= list.today ? 0 : days.findIndex((d) => d.day === day);
      if (index >= 0) put(index, r);
    }
  }
  for (const d of days) d.things.sort((a, b) => b.n - a.n);
  return { days, total };
}

/** What comes in each month, in the shop's own money, and from whom. */
export function monthly(list: RepeatList): { minor: number; people: string[] } {
  const people = new Map<string, string>();
  let minor = 0;
  for (const r of counted(list.deliveries)) {
    if (r.state !== "active") continue;
    minor += r.monthlyMinor;
    people.set(r.email || r.id, r.name || r.email);
  }
  return { minor, people: [...people.values()] };
}

/** Why a change didn't go through, said to the owner (the server's own words are written for the shopper). */
export const refusedWords = (code: unknown): string => ({
  card: "Their card was refused. We've written to them for a new one.",
  stock: "It's out of stock, so nothing was charged. It goes out once it's back.",
  busy: "This one is being sent right now. Look again in a few minutes.",
  state: "This one has changed since you opened the page. Reload to see it.",
} as Record<string, string>)[String(code)] || "";

/** The refused cards: how many people, and what happens next in one line. */
export function cardLine(list: RepeatList): { people: number; line: string } {
  const rows = counted(list.deliveries).filter(cardTrouble);
  const next = rows.filter((r) => r.state === "active" && r.dueDay).map((r) => r.dueDay).sort()[0];
  const people = new Set(rows.map((r) => r.email || r.id)).size;
  const who = people === 1 ? "them" : "them all";
  return { people, line: next ? `We've written to ${who}. Next try is ${soonText(next, list.today)}.` : `We've written to ${who}. It waits for a new card.` };
}

/** One row's string of beads: how many went out, whether the last one was skipped, and the words beside it. */
export function beads(r: RepeatRow, today: string): { done: number; skip: boolean; text: string; warn: boolean; quiet: boolean } {
  const skip = r.state === "active" && !r.problem && !!r.lastSentDay && !!r.nextDay && r.nextDay === nextRepeatDay(nextRepeatDay(r.lastSentDay, r.every), r.every);
  const done = Math.min(4, Math.max(1, r.count)) + (skip ? 1 : 0);
  const quiet = r.state !== "active";
  const day = r.nextDay ? dayText(r.nextDay, today) : "";
  const retry = soonText(r.dueDay || r.nextDay || today, today);
  if (r.state === "ended") return { done, skip: false, text: "Stopped", warn: false, quiet };
  if (r.problem?.kind === "card") return { done, skip: false, warn: true, quiet, text: r.state === "paused" ? "Card refused, waiting for a new one" : `Card refused, next try ${retry}` };
  if (r.state === "paused") return { done, skip: false, text: "Paused", warn: false, quiet };
  if (r.problem?.kind === "stock") return { done, skip: false, warn: true, quiet, text: `Out of stock, next try ${retry}` };
  if (r.problem?.kind === "other") return { done, skip: false, warn: true, quiet, text: `Didn't go through, next try ${retry}` };
  if (r.sending || r.problem?.kind === "checking") return { done, skip: false, text: "Going out now", warn: false, quiet };
  return { done, skip, text: skip ? `Skipped one, then ${day}` : day, warn: false, quiet };
}

export const whatText = (r: RepeatRow) => r.lines.map((l) => [l.title, l.variantName].filter(Boolean).join(", ") + (l.quantity > 1 ? ` × ${l.quantity}` : "")).join(" + ");

/** The list, soonest first, stopped ones last. */
export function shownRows(list: RepeatList, tab: RepeatTab, search: string): RepeatRow[] {
  const q = search.trim().toLowerCase();
  const rank = (r: RepeatRow) => (r.state === "ended" ? "2" : r.state === "paused" ? "1" : "0") + (r.nextDay || "9");
  return list.deliveries.filter((r) => (tab === "all" || tabOf(r) === tab) && (!q || `${r.name} ${r.email} ${whatText(r)}`.toLowerCase().includes(q))).sort((a, b) => rank(a).localeCompare(rank(b)));
}
