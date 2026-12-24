import type { JoinWeek } from "./launchesApi";
import { shortDay } from "./launchDates";

/** The last four weeks of joining, this week last. */
export const joinBars = (weeks: JoinWeek[]) => weeks.map((week, i) => {
  const last = i === weeks.length - 1, name = last ? "This week" : shortDay(week.from);
  return { key: week.from, value: week.n, tip: `${last ? "This week" : `The week of ${name}`}: ${week.n} ${week.n === 1 ? "person" : "people"}`, axis: i === 0 || last ? name : "", strong: last };
});

/** The launch open when the owner went to change an email's words, so Back returns to it. */
let reopen = "";
export const reopenLaunch = (id: string) => { reopen = id; };
export function takeReopened() { const id = reopen; reopen = ""; return id; }
