// How a day reads everywhere in the control room: "Dec 4", with the year only once it isn't this one, in the reader's
// own time and never in their browser's own order. Nothing to say, or a day that can't be read, is said as nothing.
const read = (at) => { const day = at ? new Date(at) : null; return day && !Number.isNaN(day.getTime()) ? day : null; };
export function shortDay(at, now = new Date()) {
  const day = read(at);
  return day ? day.toLocaleDateString("en", { month: "short", day: "numeric", ...(day.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) }) : "";
}
/** The same day with its time: "Dec 4, 3:05 PM". */
export function dayTime(at, now = new Date()) {
  const day = read(at);
  return day ? `${shortDay(day, now)}, ${day.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}` : "";
}
