// Home's figures and words, as pure rules: the greeting, the week's takings and its bars, the best sellers and what an
// order holds. HomePage feeds them; the tiles (HomeTiles.tsx) draw them.
import { bestSellers, isRealPaidOrder, totals, type Order } from "./overviewInsights";
import { money } from "./OverviewParts";
import { SHOP_TZ, addDays, orderDay, shopDayKey } from "../../lib/shopDay";
import { fairWorthShowing } from "../FairToday";
import type { StockroomFair } from "../stockroomBridge";
import { SHOP_CURRENCY } from "../moneySign";

/** Bars on the takings tile: the last 12 days, today last. */
const BAR_DAYS = 12;

/** "Good morning, Julian" by the shop's clock; no name when the sign-in has none. */
export function greeting(name: string, now = Date.now()): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: SHOP_TZ, hour: "numeric", hourCycle: "h23" }).format(now));
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const first = name.trim().split(/\s+/)[0];
  return `Good ${part}${first && !first.includes("@") ? `, ${first}` : ""}`;
}

/** The fair's takings in the shop's own currency (the till can take others; those stay in its own tile). */
const fairCad = (fair: StockroomFair | null) => (fairWorthShowing(fair) ? fair.totals.filter((t) => t.cur === SHOP_CURRENCY).reduce((s, t) => s + t.amount, 0) : 0);

/** Today's website takings and sales, a bar per day for the last 12 days, and the till's part of today. Pure. */
export function todayFigures(orders: Order[], fair: StockroomFair | null, now = Date.now()) {
  const paid = orders.filter(isRealPaidOrder);
  const today = shopDayKey(now);
  const byDay = (key: string) => totals(paid.filter((o) => orderDay(o.createdAt) === key)).net;
  const site = paid.filter((o) => orderDay(o.createdAt) === today);
  const till = fairWorthShowing(fair) ? fair.sales : 0;
  const bars = Array.from({ length: BAR_DAYS }, (_, i) => addDays(today, i - BAR_DAYS + 1)).map((key) => byDay(key) + (key === today ? fairCad(fair) : 0));
  const days = (from: number, to: number) => { const a = addDays(today, from), z = addDays(today, to); return totals(paid.filter((o) => { const d = orderDay(o.createdAt); return d >= a && d <= z; })).net; };
  return {
    total: totals(site).net + fairCad(fair), siteSales: site.length, tillSales: till, bars,
    /** The same twelve bars a week each, the week ending today last: drawn when the last twelve days were quiet. */
    weeks: Array.from({ length: BAR_DAYS }, (_, i) => (BAR_DAYS - 1 - i) * 7).map((ago) => days(-ago - 6, -ago) + (ago ? 0 : fairCad(fair))),
    // The seven days ending today, and the seven before them.
    week: days(-6, 0) + fairCad(fair), lastWeek: days(-13, -7),
  };
}

/** The best sellers of the shortest stretch that has any, so a quiet week shows the month's instead of an empty tile. Pure. */
export function recentBest(orders: Order[], now = Date.now()) {
  const paid = orders.filter(isRealPaidOrder);
  const today = shopDayKey(now);
  for (const [days, title] of [[7, "Best sellers this week"], [30, "Best sellers, last 30 days"], [90, "Best sellers, last 90 days"]] as const) {
    const rows = bestSellers(paid.filter((o) => orderDay(o.createdAt) >= addDays(today, 1 - days)), 4);
    // One product is not a ranking: look further back for a second.
    if (rows.length > 1) return { title, rows };
  }
  return { title: "Best sellers", rows: bestSellers(paid, 4) };
}

/** "CA$226.00 of it today. CA$818.00 the week before." under the last seven days (pure). */
export function weekNote(today: number, lastWeek: number): string {
  return [today > 0 ? `${money(today)} of it today.` : "Nothing yet today.", lastWeek > 0 ? `${money(lastWeek)} the week before.` : ""].filter(Boolean).join(" ");
}

/** "Oak stool and 2 more": what an order holds, in one line (pure). */
export function itemsLine(items: Array<{ title?: string; name?: string }>): string {
  const first = items[0]?.title || items[0]?.name || "";
  return !first ? "" : items.length > 1 ? `${first} and ${items.length - 1} more` : first;
}

/** "20 minutes ago", "yesterday", "3 days ago" (pure). */
export function agoText(at: number, now = Date.now()): string {
  const mins = Math.round((now - at) / 60_000);
  const say = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  return mins < 1 ? "just now" : mins < 60 ? say.format(-mins, "minute") : mins < 24 * 60 ? say.format(-Math.round(mins / 60), "hour") : say.format(-Math.round(mins / 1440), "day");
}

/** "2 days late", "Due in 3 days", "No due date" for a YYYY-MM-DD day against today's (pure). */
export function dueText(due: string, today: string): string {
  if (!due) return "No due date";
  const days = Math.round((Date.parse(`${due}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 864e5);
  const n = `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"}`;
  return days < 0 ? `${n} late` : days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `Due in ${n}`;
}

/** A message in a few words, cut at a word (pure). */
export function quote(text: string, max = 110): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max).replace(/\s+\S*$/, "").replace(/[,.;:]$/, "")}…`;
}
