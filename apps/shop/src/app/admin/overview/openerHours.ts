// The opener's opening hours (setup pages redesign, 22 December 2026): the week in one sentence, and one pair of times
// put on the days picked. Calendar keeps the finer points (breaks, days off, each person's own hours).
export type DayWindows = { start: string; end: string }[];

/** Monday first, the way a shop says its week. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0];

export const dayName = (day: number, locale: string, form: "long" | "short" = "long") =>
  new Date(Date.UTC(2026, 10, 1 + day, 12)).toLocaleDateString(locale, { weekday: form, timeZone: "UTC" });

/** "10 am", "5:30 pm"; "10 h", "17 h 30" in French. */
export function clockWords(time: string, french: boolean): string {
  const [h, m] = time.split(":").map(Number);
  if (french) return `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}`;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

/** "Tuesday to Saturday, 10 am to 6 pm." */
export function hoursSentence(hours: DayWindows[], french: boolean): string {
  const open = WEEK.filter((d) => hours[d]?.length);
  const locale = french ? "fr-CA" : "en-CA";
  if (!open.length) return french ? "Aucune heure pour l’instant." : "No hours yet.";
  const same = open.every((d) => JSON.stringify(hours[d]) === JSON.stringify(hours[open[0]])) && hours[open[0]].length === 1;
  const names = open.map((d) => dayName(d, locale));
  const run = open.length > 2 && WEEK.indexOf(open[open.length - 1]) - WEEK.indexOf(open[0]) === open.length - 1;
  const and = french ? " et " : " and ", to = french ? " au " : " to ";
  const days = open.length === 7 ? (french ? "Tous les jours" : "Every day")
    : run ? `${french ? "Du " : ""}${names[0]}${to}${names[names.length - 1]}`
    : names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")}${and}${names[names.length - 1]}`;
  const said = days.charAt(0).toUpperCase() + days.slice(1);
  if (!same) return french ? `${said}, à des heures variables.` : `${said}, at different times.`;
  const { start, end } = hours[open[0]][0];
  return french ? `${said}, de ${clockWords(start, true)} à ${clockWords(end, true)}.` : `${said}, ${clockWords(start, false)} to ${clockWords(end, false)}.`;
}

/** The first pair of times the week uses, to start the two boxes from. */
export function firstWindow(hours: DayWindows[]): { start: string; end: string } {
  for (const d of WEEK) if (hours[d]?.length) return { start: hours[d][0].start, end: hours[d][hours[d].length - 1].end };
  return { start: "10:00", end: "17:00" };
}

export const weekOf = (days: number[], start: string, end: string): DayWindows[] =>
  Array.from({ length: 7 }, (_, d) => (days.includes(d) ? [{ start, end }] : []));
