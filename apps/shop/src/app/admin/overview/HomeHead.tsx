// Home's greeting (Home redesign, 22 December 2026): always first on the page, with one line that sums the day up, so the
// owner knows where things stand before reading a single tile.
import type { ReactNode } from "react";
import { SHOP_TZ } from "../../lib/shopDay";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { timeText } from "../bookingsView";
import { useRunLeft } from "./firstStep";
import { greeting } from "./HomeToday";
import { money, useTodoTotal } from "./OverviewParts";
import { startsIn, todayLine, type ServicesDay } from "./servicesHome";

/** "3 things need you. You've taken $84.00 today." (pure; `needs` null while counting). */
export function shopLine(needs: number | null, taken: number | null): string {
  if (needs === null) return "";
  const jobs = needs === 0 ? "Nothing needs you right now." : needs === 1 ? "1 thing needs you." : `${needs} things need you.`;
  return taken ? `${jobs} You've taken ${money(taken)} today.` : jobs;
}

/** "6 appointments today. Flo is next at 9:00, in 25 min." (pure). */
export function bookingsLine(day: ServicesDay | null, now = Date.now()): string {
  if (!day) return "";
  const { next } = day;
  const first = next?.customer.name.trim().split(/\s+/)[0];
  const line = `${todayLine(day.today.length)}.`;
  if (!next) return day.today.length ? `${line} All finished.` : line;
  return startsIn(next.start, now) === "now" ? `${line} ${first} is here now.` : `${line} ${first} is next at ${timeText(next.start, shopTimeZone())}, ${startsIn(next.start, now)}.`;
}

/** "3 steps left before Juniper Goods can open." (pure; `left` null once nothing is left or not known). */
export const setupLine = (left: number | null, shop: string) =>
  left ? `${left} ${left === 1 ? "step" : "steps"} left before ${shop || "your shop"} can open.` : `${shop || "Your shop"} stays private until you open it.`;

export function HomeHead({ ownerName, settingUp, waiting, shopName, taken, day, actions }: {
  /** The signed-in person's name. */
  ownerName: string;
  /** The shop isn't open yet: a welcome and the steps left. */
  settingUp: boolean;
  /** Home doesn't know yet which shop this is, so the line stays the date. */
  waiting: boolean;
  shopName: string;
  /** Today's takings, or null (loading, or a shop that leads with appointments). */
  taken: number | null;
  /** Today's appointments, for a shop that leads with them. */
  day: ServicesDay | null;
  /** The "+ New" button (HomeQuickActions). */
  actions?: ReactNode;
}) {
  const now = Date.now();
  const needs = useTodoTotal();
  const left = useRunLeft();
  const today = new Intl.DateTimeFormat(undefined, { timeZone: SHOP_TZ, weekday: "long", day: "numeric", month: "long" }).format(now);
  const line = waiting ? "" : settingUp ? setupLine(left, shopName) : day ? bookingsLine(day, now) : shopLine(needs, taken);
  const hello = greeting(ownerName, now);
  return (
    <header className="rp-home-head">
      <div>
        <h1 className="rp-home-title">{settingUp ? hello.replace(/^Good \w+/, "Welcome") : hello}</h1>
        <p className="rp-home-sub">{line || today}</p>
      </div>
      {actions}
    </header>
  );
}
