// How long shops wait for a first answer, for the line at the top of the Inbox (control room, 26 December 2026).
// Only questions somebody else started count; the notes you write first are not questions.
const DAY = 86_400_000;
export const SPEED_DAYS = 30;

/** `{ minutes, answered }`: the middle wait of the questions first answered in the last 30 days, or null with none. */
export function answerSpeed(tickets, nowMs) {
  const waits = [];
  for (const ticket of tickets) {
    if (ticket.startedBy) continue;
    const first = (ticket.messages ?? []).find((m) => m.from === "support");
    const [asked, answered] = [Date.parse(ticket.openedAt ?? ""), Date.parse(first?.at ?? "")];
    if (answered >= asked && answered > nowMs - SPEED_DAYS * DAY) waits.push((answered - asked) / 60_000);
  }
  if (!waits.length) return null;
  waits.sort((a, b) => a - b);
  const middle = Math.floor(waits.length / 2);
  return { minutes: Math.round(waits.length % 2 ? waits[middle] : (waits[middle - 1] + waits[middle]) / 2), answered: waits.length };
}
